/**
 * Wormhole XR - Stage 1: The Distant Neon Cyan Wormhole
 * Multi-Platform XR Experience with Hardware Validation Telemetry,
 * Closeable Incompatibility Badge, Mode Switcher, Game Controller Support,
 * and Collapsible Left-Hand Objectives Drawer.
 * 
 * Calm Chess Games / Brian Berry (C) 2026
 * Calm Chess Computers 2026
 */

import * as THREE from 'three';
import { VRButton } from 'three/addons/webxr/VRButton.js';
import { XRControllerModelFactory } from 'three/addons/webxr/XRControllerModelFactory.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import {
  MeshPool,
  StageObjectPool,
  fitCockpitCracksToCamera,
  fitCockpitOverlayToCamera
} from './object_pool.js';
import {
  createSunGraphic,
  installStageSun,
  enhanceEnemySunlightReflectance
} from './sun_0.js';
import {
  createWormholeGraphic,
  installStageWormhole
} from './wormhole_graphic_0.js';
import {
  createDeepSpaceScenery
} from './deep_space_scenery_0.js';
import {
  getSharedProceduralPBRTextures
} from './procedural_pbr_textures_0.js';
import {
  createRelativisticWormholeTunnel
} from './warp_tunnel_0.js';
import {
  createControlsAndHapticsSuite
} from './controls_haptics_0.js';
import {
  createVRCockpitSuite
} from './vr_cockpit_suite_0.js';
import {
  createARCoreSpatialSuite
} from './arcore_spatial_0.js';
import {
  createDualPoolSystem,
  EnvironmentPool,
  CharacterPool,
  POOL_PARK_Y
} from './dual_object_pools_0.js';
import {
  createOverclockAndEndgameSuite
} from './overclock_endgame_0.js';
import {
  createWeek5CombatSynergy
} from './week5_combat_synergy_0.js';
import {
  createWeek5StagePacing
} from './week5_stage_pacing_0.js';
import {
  createWeek5FormationDirector
} from './week5_formation_director_0.js';
import {
  createWeek5EnemyKitbasher
} from './week5_enemy_kitbasher_0.js';
import {
  createWeek5StageBosses
} from './week5_stage_bosses_0.js';
import {
  createWeek5OverlordTitan
} from './week5_overlord_titan_0.js';
import {
  createWeek5HeroStarfighters
} from './week5_hero_starfighters_0.js';
import {
  createWeek5InstancedExplosions
} from './week5_instanced_explosions_0.js';
import {
  createWeek5MagneticMines
} from './week5_magnetic_mines_0.js';
import {
  ensureEnemyShieldDecals,
  syncEnemyShieldDecals,
  triggerEnemyShieldDecalHit,
  triggerEnemyShieldDecimation,
  updateEnemyShieldDecals,
  refitEnemyShieldDecals,
  SHIELD_DECAL_NAMES,
  SHIELD_DECIMATE_DECAL_NAME
} from './enemy_shield_decals_0.js';
import {
  DESTRUCT_DECAL_NAME,
  DECIMATE_DECAL_NAME,
  getOrCreateSceneDecalPoolsManager
} from './enemy_decal_pools_0.js';
import {
  enableEnemySmoothMotion,
  disableEnemySmoothMotion,
  isEnemySmoothMotionActive,
  dampValue,
  beginEnemySmoothFrame,
  dampEnemyScale,
  updateSmoothJukeVelocity,
  updateSmoothLaserDodge,
  applySmoothProximityAvoidance,
  enforceSmoothRadialBounds,
  finalizeSmoothEnemyOrientation
} from './enemy_smooth_motion_0.js';

let fallbackSceneDecalPoolsMgr = null;

function hasEnemyShieldDeployed(enemyOrMesh) {
  if (!enemyOrMesh) return false;
  if (typeof enemyOrMesh.currentShieldHits === 'number' && enemyOrMesh.currentShieldHits > 0) {
    return true;
  }
  const mesh = enemyOrMesh.mesh ? enemyOrMesh.mesh : enemyOrMesh;
  if (!mesh) return false;
  if (mesh.userData && typeof mesh.userData.currentShieldHits === 'number' && mesh.userData.currentShieldHits > 0) {
    return true;
  }
  const ctrl = mesh.userData && mesh.userData.shieldDecalsController;
  if (ctrl && ctrl.meshes) {
    if ((ctrl.meshes.barrier && ctrl.meshes.barrier.visible) || (ctrl.meshes.emitterRing && ctrl.meshes.emitterRing.visible)) {
      return true;
    }
  }
  return false;
}

function triggerEnemyShieldDecimationPooled(enemyOrMesh, impactDir = null, options = { loop: false }) {
  const mesh = enemyOrMesh && enemyOrMesh.mesh ? enemyOrMesh.mesh : enemyOrMesh;
  if (!mesh) return false;
  const stageMod = (typeof activeStageModule !== 'undefined' && activeStageModule) ? activeStageModule : null;
  if (stageMod && typeof stageMod.triggerStageEnemyShieldDecimateDecal === 'function') {
    const res = stageMod.triggerStageEnemyShieldDecimateDecal(enemyOrMesh, impactDir, options, currentStageObjectPool);
    if (res) return true;
  } else if (stageMod && stageMod.default && typeof stageMod.default.triggerStageEnemyShieldDecimateDecal === 'function') {
    const res = stageMod.default.triggerStageEnemyShieldDecimateDecal(enemyOrMesh, impactDir, options, currentStageObjectPool);
    if (res) return true;
  }
  if (currentStageObjectPool && typeof currentStageObjectPool.spawnDecimateDecal === 'function') {
    const spawned = currentStageObjectPool.spawnDecimateDecal(mesh, impactDir, options);
    if (spawned) return true;
  }
  if (scene) {
    fallbackSceneDecalPoolsMgr = getOrCreateSceneDecalPoolsManager(scene);
    if (fallbackSceneDecalPoolsMgr) {
      const spawned = fallbackSceneDecalPoolsMgr.spawnDecimate(mesh, impactDir, options);
      if (spawned) return true;
    }
  }
  return triggerEnemyShieldDecimation(mesh, impactDir, options);
}

function triggerEnemyDestructDecal(enemyOrMesh, config = {}, options = { loop: false }) {
  const mesh = enemyOrMesh && enemyOrMesh.mesh ? enemyOrMesh.mesh : enemyOrMesh;
  const cfg = config || (enemyOrMesh && enemyOrMesh.config) || (mesh && mesh.userData && mesh.userData.config) || {};
  let spawned = null;

  const stageMod = (typeof activeStageModule !== 'undefined' && activeStageModule) ? activeStageModule : null;
  if (stageMod && typeof stageMod.triggerStageEnemyDestructDecal === 'function') {
    spawned = stageMod.triggerStageEnemyDestructDecal(enemyOrMesh, cfg, currentStageObjectPool, options);
  } else if (stageMod && stageMod.default && typeof stageMod.default.triggerStageEnemyDestructDecal === 'function') {
    spawned = stageMod.default.triggerStageEnemyDestructDecal(enemyOrMesh, cfg, currentStageObjectPool, options);
  }

  if (!spawned && currentStageObjectPool && typeof currentStageObjectPool.spawnDestructDecal === 'function') {
    spawned = currentStageObjectPool.spawnDestructDecal(mesh, cfg, options);
  }
  if (!spawned && scene) {
    fallbackSceneDecalPoolsMgr = getOrCreateSceneDecalPoolsManager(scene);
    if (fallbackSceneDecalPoolsMgr) {
      spawned = fallbackSceneDecalPoolsMgr.spawnDestruct(mesh, cfg, options);
    }
  }

  if (audioMgr && typeof audioMgr.playExplosion === 'function' && !(options && options.silent)) {
    audioMgr.playExplosion();
  }
  return spawned;
}

// Delegate cockpit overlay decal on/off operations to the active stage .js module
function callStageDecalHelper(fnName, ...args) {
  if (typeof activeStageModule !== 'undefined' && activeStageModule) {
    if (typeof activeStageModule[fnName] === 'function') {
      return activeStageModule[fnName](...args);
    }
    if (activeStageModule.default && typeof activeStageModule.default[fnName] === 'function') {
      return activeStageModule.default[fnName](...args);
    }
  }
  if (typeof window !== 'undefined' && typeof window[fnName] === 'function' && !window[fnName]._isEngineStageForwarder) {
    return window[fnName](...args);
  }
  return undefined;
}

function setupCockpitCracksHierarchy(root, forceReset = false) {
  return callStageDecalHelper('setupCockpitCracksHierarchy', root, forceReset);
}
setupCockpitCracksHierarchy._isEngineStageForwarder = true;

function toggleRandomWeaponDecal(mesh, weaponType = 'laser') {
  return callStageDecalHelper('toggleRandomWeaponDecal', mesh, weaponType);
}
toggleRandomWeaponDecal._isEngineStageForwarder = true;

function toggleBrokenCoreDecal(mesh, visible = true) {
  return callStageDecalHelper('toggleBrokenCoreDecal', mesh, visible);
}
toggleBrokenCoreDecal._isEngineStageForwarder = true;

function toggleGameOverDecals(mesh, durationMs = 4000) {
  return callStageDecalHelper('toggleGameOverDecals', mesh, durationMs);
}
toggleGameOverDecals._isEngineStageForwarder = true;

function resetCockpitOverlayDecals(mesh) {
  return callStageDecalHelper('resetCockpitOverlayDecals', mesh);
}
resetCockpitOverlayDecals._isEngineStageForwarder = true;

function hasAnyCockpitDecalActive(mesh = null) {
  return Boolean(callStageDecalHelper('hasAnyCockpitDecalActive', mesh));
}
hasAnyCockpitDecalActive._isEngineStageForwarder = true;

function clearCockpitDecalsIfFullDefense(mesh = null, shieldPct = null, healthPct = null) {
  return Boolean(callStageDecalHelper('clearCockpitDecalsIfFullDefense', mesh, shieldPct, healthPct));
}
clearCockpitDecalsIfFullDefense._isEngineStageForwarder = true;

function getActiveCockpitDecalNames(mesh = null) {
  const fromStage = callStageDecalHelper('getActiveCockpitDecalNames', mesh);
  if (Array.isArray(fromStage)) return fromStage;
  const target = mesh || (typeof window !== 'undefined' && typeof window.getActiveCockpitCracksOverlay === 'function' ? window.getActiveCockpitCracksOverlay() : null);
  const activeNames = [];
  const seen = new Set();
  const pushIfActive = (d) => {
    if (!d || !d.name) return;
    const isOn = Boolean(d.visible) && (!d.material || d.material.opacity === undefined || d.material.opacity > 0.001);
    if (isOn && !seen.has(d.name)) {
      seen.add(d.name);
      activeNames.push(d.name);
    }
  };
  if (target) {
    const decals = target._cockpitDecals || (target.userData && target.userData.decals) || null;
    if (decals) {
      (Array.isArray(decals.laserBurns) ? decals.laserBurns : []).forEach(pushIfActive);
      (Array.isArray(decals.missileStrikes) ? decals.missileStrikes : []).forEach(pushIfActive);
      if (decals.brokenCore) pushIfActive(decals.brokenCore);
      if (decals.brokenScreen) pushIfActive(decals.brokenScreen);
    }
    if (typeof target.traverse === 'function') {
      target.traverse((child) => {
        if (child && child.isMesh && ((child.userData && child.userData.isDecal) || /decal/i.test(child.name || ''))) {
          pushIfActive(child);
        }
      });
    }
  }
  return activeNames;
}
getActiveCockpitDecalNames._isEngineStageForwarder = true;

function restoreCockpitOverlayDecals(mesh, activeDecalNames = [], thresholdState = null) {
  const fromStage = callStageDecalHelper('restoreCockpitOverlayDecals', mesh, activeDecalNames, thresholdState);
  if (Array.isArray(fromStage)) return fromStage;
  const target = mesh || (typeof window !== 'undefined' && typeof window.getActiveCockpitCracksOverlay === 'function' ? window.getActiveCockpitCracksOverlay() : null);
  if (!target) return [];
  target.visible = true;
  if (!target._cockpitDecals && (!target.userData || !target.userData.decals)) {
    setupCockpitCracksHierarchy(target, false);
  }
  const exactSet = new Set();
  const lowerSet = new Set();
  if (Array.isArray(activeDecalNames)) {
    activeDecalNames.forEach((n) => {
      if (typeof n !== 'string') return;
      const trimmed = n.trim();
      if (!trimmed) return;
      exactSet.add(trimmed);
      lowerSet.add(trimmed.toLowerCase());
    });
  }
  const restored = [];
  const applyMeshDecalState = (d) => {
    if (!d || !d.isMesh) return;
    const dName = d.name || '';
    const shouldBeOn = Boolean(dName) && (exactSet.has(dName) || lowerSet.has(dName.toLowerCase()));
    d.visible = shouldBeOn;
    if (shouldBeOn) {
      let p = d.parent;
      while (p && p !== target) {
        p.visible = true;
        p = p.parent;
      }
      target.visible = true;
      if (!restored.includes(dName)) restored.push(dName);
    }
    if (d.material) {
      d.material.opacity = shouldBeOn ? 1.0 : 0.0;
      d.material.transparent = true;
      d.material.depthTest = false;
      d.material.depthWrite = false;
      d.material.needsUpdate = true;
    }
  };
  const decals = target._cockpitDecals || (target.userData && target.userData.decals) || null;
  if (decals) {
    (Array.isArray(decals.laserBurns) ? decals.laserBurns : []).forEach(applyMeshDecalState);
    (Array.isArray(decals.missileStrikes) ? decals.missileStrikes : []).forEach(applyMeshDecalState);
    if (decals.brokenCore) applyMeshDecalState(decals.brokenCore);
    if (decals.brokenScreen) applyMeshDecalState(decals.brokenScreen);
  }
  if (typeof target.traverse === 'function') {
    target.traverse((child) => {
      if (child && child.isMesh && ((child.userData && child.userData.isDecal) || /decal/i.test(child.name || ''))) {
        applyMeshDecalState(child);
      }
    });
  }
  if (thresholdState && typeof thresholdState === 'object') {
    const nextTracker = {
      anchorShieldPct: Number.isFinite(Number(thresholdState.anchorShieldPct)) ? Math.max(0, Math.min(100, Number(thresholdState.anchorShieldPct))) : 100,
      anchorHealthPct: Number.isFinite(Number(thresholdState.anchorHealthPct)) ? Math.max(0, Math.min(100, Number(thresholdState.anchorHealthPct))) : 100,
      lastObservedShieldPct: Number.isFinite(Number(thresholdState.lastObservedShieldPct)) ? Math.max(0, Math.min(100, Number(thresholdState.lastObservedShieldPct))) : 100,
      lastObservedHealthPct: Number.isFinite(Number(thresholdState.lastObservedHealthPct)) ? Math.max(0, Math.min(100, Number(thresholdState.lastObservedHealthPct))) : 100
    };
    target._cockpitDecalThreshold = nextTracker;
    if (typeof window !== 'undefined') window.__cockpitDecalThreshold = nextTracker;
  }
  return restored;
}
restoreCockpitOverlayDecals._isEngineStageForwarder = true;

// =============================================================================
// SHORT-LIVED STAGE CARRYOVER SESSION STORAGE (ALL DEVICES & ALL STAGES)
// Stores player shield, health, turned-on cockpit decals, and decal threshold
// tracker in short-lived session variables (browser sessionStorage + PHP $_SESSION)
// with a 15-minute TTL so completing a stage carries them into the next stage.
// =============================================================================
const WORMHOLE_STAGE_CARRYOVER_STORAGE_KEY = 'wormhole0_stage_carryover_v1';
const WORMHOLE_STAGE_CARRYOVER_TTL_MS = 15 * 60 * 1000; // 15 minutes short-lived session TTL
const WORMHOLE_STAGE_CARRYOVER_API_URL = 'https://api.calmchessgames.com/admin/wormhole_device_api.php';
let pendingCarryoverSessionForNextOverlay = null;

function sanitizeCarryoverPayload(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const now = Date.now();
  const expiresAt = Number(raw.expiresAt);
  if (!Number.isFinite(expiresAt) || expiresAt <= now) {
    return null;
  }
  const maxShield = Number.isFinite(Number(raw.maxShield)) && Number(raw.maxShield) > 0 ? Math.min(1000, Number(raw.maxShield)) : 100;
  const maxHealth = Number.isFinite(Number(raw.maxHealth)) && Number(raw.maxHealth) > 0 ? Math.min(1000, Number(raw.maxHealth)) : 100;
  const playerShield = Number.isFinite(Number(raw.playerShield)) ? Math.max(0, Math.min(maxShield, Number(raw.playerShield))) : maxShield;
  const playerHealth = Number.isFinite(Number(raw.playerHealth)) ? Math.max(0, Math.min(maxHealth, Number(raw.playerHealth))) : maxHealth;
  const shieldPct = Math.max(0, Math.min(100, (playerShield / maxShield) * 100));
  const healthPct = Math.max(0, Math.min(100, (playerHealth / maxHealth) * 100));

  const activeDecals = [];
  const seen = new Set();
  if (Array.isArray(raw.activeDecals)) {
    for (let i = 0; i < raw.activeDecals.length; i++) {
      const n = raw.activeDecals[i];
      if (typeof n !== 'string') continue;
      const trimmed = n.trim();
      if (!trimmed || !/^[A-Za-z0-9_.\-]{1,80}$/.test(trimmed)) continue;
      if (!seen.has(trimmed)) {
        seen.add(trimmed);
        activeDecals.push(trimmed);
        if (activeDecals.length >= 64) break;
      }
    }
  }

  const rawT = (raw.decalThreshold && typeof raw.decalThreshold === 'object') ? raw.decalThreshold : {};
  const decalThreshold = {
    anchorShieldPct: Number.isFinite(Number(rawT.anchorShieldPct)) ? Math.max(0, Math.min(100, Number(rawT.anchorShieldPct))) : shieldPct,
    anchorHealthPct: Number.isFinite(Number(rawT.anchorHealthPct)) ? Math.max(0, Math.min(100, Number(rawT.anchorHealthPct))) : healthPct,
    lastObservedShieldPct: Number.isFinite(Number(rawT.lastObservedShieldPct)) ? Math.max(0, Math.min(100, Number(rawT.lastObservedShieldPct))) : shieldPct,
    lastObservedHealthPct: Number.isFinite(Number(rawT.lastObservedHealthPct)) ? Math.max(0, Math.min(100, Number(rawT.lastObservedHealthPct))) : healthPct
  };

  return {
    version: 1,
    playerShield: Number(playerShield.toFixed(4)),
    playerHealth: Number(playerHealth.toFixed(4)),
    maxShield: Number(maxShield.toFixed(4)),
    maxHealth: Number(maxHealth.toFixed(4)),
    activeDecals,
    decalThreshold,
    completedStage: parseInt(raw.completedStage, 10) || 0,
    nextStage: parseInt(raw.nextStage, 10) || 1,
    deviceType: typeof raw.deviceType === 'string' && raw.deviceType ? raw.deviceType : 'desktop',
    savedAt: Number.isFinite(Number(raw.savedAt)) ? Number(raw.savedAt) : now,
    expiresAt
  };
}

function syncCarryoverToServerSession(actionName, payload = null) {
  try {
    if (typeof fetch !== 'function' || typeof window === 'undefined') return;
    if (window.location.protocol !== 'https:' && window.location.protocol !== 'http:') return;
    const url = `${WORMHOLE_STAGE_CARRYOVER_API_URL}?action=${encodeURIComponent(actionName)}`;
    const opts = {
      method: 'POST',
      credentials: 'include',
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify(payload ? { action: actionName, ...payload } : { action: actionName })
    };
    fetch(url, opts).catch(() => {});
  } catch (e) {}
}

function collectCurrentActiveCockpitDecalNames(overlayMesh = null) {
  const target = overlayMesh
    || (typeof window !== 'undefined' && typeof window.getActiveCockpitCracksOverlay === 'function' ? window.getActiveCockpitCracksOverlay() : null)
    || (typeof activeCockpitOverlayRoot !== 'undefined' ? activeCockpitOverlayRoot : null)
    || (typeof currentStageObjectPool !== 'undefined' && currentStageObjectPool ? currentStageObjectPool.cockpitCracksMesh : null);
  const rawNames = getActiveCockpitDecalNames(target);
  const filtered = [];
  const seen = new Set();
  for (let i = 0; i < rawNames.length; i++) {
    const name = rawNames[i];
    if (!name || seen.has(name)) continue;
    // Exclude game-over shattered screen decal during active gameplay carryover
    if (typeof state !== 'undefined' && !state.isGameOver && /brokenspiderweb_screen/i.test(name)) continue;
    seen.add(name);
    filtered.push(name);
  }
  // Ensure BrokenSpiderWeb Core decal stays on when shield is depleted (<= 0%)
  if (typeof state !== 'undefined' && !state.isGameOver && (state.playerShield || 0) <= 0) {
    const hasCore = filtered.some(n => /brokenspiderweb_core/i.test(n));
    if (!hasCore) {
      const coreName = (target && target._cockpitDecals && target._cockpitDecals.brokenCore && target._cockpitDecals.brokenCore.name)
        ? target._cockpitDecals.brokenCore.name
        : 'Decal_BrokenSpiderWeb_Core';
      filtered.push(coreName);
    }
  }
  return filtered;
}

function saveWormholeStageCarryoverSession(meta = {}) {
  const now = Date.now();
  const ttlMs = (meta && Number.isFinite(Number(meta.ttlMs)) && Number(meta.ttlMs) > 0)
    ? Math.min(30 * 60 * 1000, Math.max(60 * 1000, Number(meta.ttlMs)))
    : WORMHOLE_STAGE_CARRYOVER_TTL_MS;
  const maxS = (typeof state !== 'undefined' && state.maxShield > 0) ? state.maxShield : 100;
  const maxH = (typeof state !== 'undefined' && state.maxHealth > 0) ? state.maxHealth : 100;
  const curShield = (typeof state !== 'undefined' && typeof state.playerShield === 'number')
    ? Math.max(0, Math.min(maxS, state.playerShield))
    : maxS;
  const curHealth = (typeof state !== 'undefined' && typeof state.playerHealth === 'number')
    ? Math.max(0, Math.min(maxH, state.playerHealth))
    : maxH;
  const shieldPct = Math.max(0, Math.min(100, (curShield / maxS) * 100));
  const healthPct = Math.max(0, Math.min(100, (curHealth / maxH) * 100));

  const overlay = (meta && meta.overlay)
    || (typeof window !== 'undefined' && typeof window.getActiveCockpitCracksOverlay === 'function' ? window.getActiveCockpitCracksOverlay() : null)
    || (typeof activeCockpitOverlayRoot !== 'undefined' ? activeCockpitOverlayRoot : null)
    || (typeof currentStageObjectPool !== 'undefined' && currentStageObjectPool ? currentStageObjectPool.cockpitCracksMesh : null);

  const activeDecals = Array.isArray(meta.activeDecals)
    ? meta.activeDecals.slice()
    : collectCurrentActiveCockpitDecalNames(overlay);

  const rawTracker = (overlay && overlay._cockpitDecalThreshold)
    || (typeof window !== 'undefined' && window.__cockpitDecalThreshold)
    || null;
  const decalThreshold = {
    anchorShieldPct: (rawTracker && Number.isFinite(Number(rawTracker.anchorShieldPct))) ? Number(rawTracker.anchorShieldPct) : shieldPct,
    anchorHealthPct: (rawTracker && Number.isFinite(Number(rawTracker.anchorHealthPct))) ? Number(rawTracker.anchorHealthPct) : healthPct,
    lastObservedShieldPct: shieldPct,
    lastObservedHealthPct: healthPct
  };

  const payload = sanitizeCarryoverPayload({
    version: 1,
    playerShield: curShield,
    playerHealth: curHealth,
    maxShield: maxS,
    maxHealth: maxH,
    activeDecals,
    decalThreshold,
    completedStage: (meta && meta.completedStage !== undefined) ? meta.completedStage : (typeof currentActiveStage !== 'undefined' ? currentActiveStage : 0),
    nextStage: (meta && meta.nextStage !== undefined) ? meta.nextStage : (typeof currentActiveStage !== 'undefined' ? currentActiveStage : 1),
    deviceType: (meta && meta.deviceType) ? meta.deviceType : (typeof currentActiveDeviceType !== 'undefined' ? currentActiveDeviceType : 'desktop'),
    savedAt: now,
    expiresAt: now + ttlMs
  });

  if (!payload) return null;

  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.setItem(WORMHOLE_STAGE_CARRYOVER_STORAGE_KEY, JSON.stringify(payload));
    }
  } catch (e) {}
  if (typeof window !== 'undefined') {
    window.__WORMHOLE_STAGE_CARRYOVER__ = payload;
  }
  pendingCarryoverSessionForNextOverlay = payload;

  if (!meta || meta.syncServer !== false) {
    syncCarryoverToServerSession('save_stage_carryover', {
      ...payload,
      ttlSeconds: Math.round(ttlMs / 1000)
    });
  }
  return payload;
}

function loadWormholeStageCarryoverSession() {
  let raw = null;
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      const str = window.sessionStorage.getItem(WORMHOLE_STAGE_CARRYOVER_STORAGE_KEY);
      if (str) {
        raw = JSON.parse(str);
      }
    }
  } catch (e) {}
  if (!raw && typeof window !== 'undefined' && window.__WORMHOLE_STAGE_CARRYOVER__) {
    raw = window.__WORMHOLE_STAGE_CARRYOVER__;
  }
  const clean = sanitizeCarryoverPayload(raw);
  if (!clean) {
    if (raw) {
      // Expired or invalid session payload — purge immediately
      clearWormholeStageCarryoverSession({ localOnly: false });
    }
    return null;
  }
  return clean;
}

function clearWormholeStageCarryoverSession(options = {}) {
  pendingCarryoverSessionForNextOverlay = null;
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.removeItem(WORMHOLE_STAGE_CARRYOVER_STORAGE_KEY);
    }
  } catch (e) {}
  if (typeof window !== 'undefined') {
    delete window.__WORMHOLE_STAGE_CARRYOVER__;
  }
  if (!options || options.localOnly !== true) {
    syncCarryoverToServerSession('clear_stage_carryover');
  }
}

function applyWormholeStageCarryoverToOverlay(overlayMesh = null, carryover = null) {
  const session = carryover || pendingCarryoverSessionForNextOverlay || loadWormholeStageCarryoverSession();
  if (!session) return false;
  const target = overlayMesh
    || (typeof window !== 'undefined' && typeof window.getActiveCockpitCracksOverlay === 'function' ? window.getActiveCockpitCracksOverlay() : null)
    || (typeof activeCockpitOverlayRoot !== 'undefined' ? activeCockpitOverlayRoot : null)
    || (typeof currentStageObjectPool !== 'undefined' && currentStageObjectPool ? currentStageObjectPool.cockpitCracksMesh : null);
  if (!target) return false;

  const decalsToRestore = Array.isArray(session.activeDecals) ? session.activeDecals.slice() : [];
  if (typeof state !== 'undefined' && !state.isGameOver && (state.playerShield || 0) <= 0) {
    if (!decalsToRestore.some(n => /brokenspiderweb_core/i.test(n))) {
      const coreName = (target._cockpitDecals && target._cockpitDecals.brokenCore && target._cockpitDecals.brokenCore.name)
        ? target._cockpitDecals.brokenCore.name
        : 'Decal_BrokenSpiderWeb_Core';
      decalsToRestore.push(coreName);
    }
  }

  restoreCockpitOverlayDecals(target, decalsToRestore, session.decalThreshold);
  if (typeof toggleBrokenCoreDecal === 'function' && typeof state !== 'undefined') {
    if (!state.isGameOver && (state.playerShield || 0) <= 0) {
      toggleBrokenCoreDecal(target, true);
    } else if (!state.isGameOver && (state.playerShield || 0) > 0) {
      toggleBrokenCoreDecal(target, false);
    }
  }
  return true;
}

function applyPendingWormholeCarryoverDecals(overlayMesh = null) {
  if (!pendingCarryoverSessionForNextOverlay) return false;
  const valid = sanitizeCarryoverPayload(pendingCarryoverSessionForNextOverlay);
  if (!valid) {
    pendingCarryoverSessionForNextOverlay = null;
    return false;
  }
  return applyWormholeStageCarryoverToOverlay(overlayMesh, valid);
}

async function fetchWormholeStageCarryoverFromServer() {
  try {
    if (typeof fetch !== 'function' || typeof window === 'undefined') return null;
    if (window.location.protocol !== 'https:' && window.location.protocol !== 'http:') return null;
    const url = `${WORMHOLE_STAGE_CARRYOVER_API_URL}?action=get_stage_carryover&_t=${Date.now()}`;
    const res = await fetch(url, {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
      headers: { 'Accept': 'application/json' }
    });
    if (!res || !res.ok) return null;
    const data = await res.json();
    if (!data || !data.success || !data.carryover) return null;
    const clean = sanitizeCarryoverPayload(data.carryover);
    if (!clean) return null;
    try {
      if (window.sessionStorage) {
        window.sessionStorage.setItem(WORMHOLE_STAGE_CARRYOVER_STORAGE_KEY, JSON.stringify(clean));
      }
    } catch (e) {}
    window.__WORMHOLE_STAGE_CARRYOVER__ = clean;
    return clean;
  } catch (e) {
    return null;
  }
}

// Immediately purge any expired carryover session left over from a previous run
loadWormholeStageCarryoverSession();

// Expose THREE and ObjectPool globally on window for dynamic stage modules and decoupled enemy systems
if (typeof window !== 'undefined') {
  if (!window.THREE) window.THREE = THREE;
  window.MeshPool = MeshPool;
  window.StageObjectPool = StageObjectPool;
  window.fitCockpitCracksToCamera = fitCockpitCracksToCamera;
  window.fitCockpitOverlayToCamera = fitCockpitOverlayToCamera;
  window.getActiveCockpitCracksOverlay = function() {
    if (typeof cockpitOverlayCamera !== 'undefined' && cockpitOverlayCamera) {
      const ovObj = cockpitOverlayCamera.getObjectByName('cockpit_overlay_object') || cockpitOverlayCamera.getObjectByName('cockpit_cracks_overlay');
      if (ovObj) return ovObj;
    }
    if (typeof camera !== 'undefined' && camera) {
      const obj = camera.getObjectByName('cockpit_overlay_object') || camera.getObjectByName('cockpit_cracks_overlay');
      if (obj) return obj;
    }
    if (typeof currentStageObjectPool !== 'undefined' && currentStageObjectPool && currentStageObjectPool.cockpitCracksMesh) {
      return currentStageObjectPool.cockpitCracksMesh;
    }
    if (typeof activeCockpitOverlayRoot !== 'undefined' && activeCockpitOverlayRoot) {
      return activeCockpitOverlayRoot;
    }
    return null;
  };
}

const gltfLoader = new GLTFLoader();
const objLoader = new OBJLoader();

// Global cache for 3D asset models (.glb, .gltf, .obj) to prevent duplicate downloads
const cached3DAssetModels = new Map();
const inFlight3DAssetLoads = new Map();
const failed3DAssetUrls = new Set();
const sessionAssetVersion = '20261121_weapon_range_10k_v13';

function normalizeAssetUrl(url) {
  if (!url) return '';
  url = url.trim().replace(/\\/g, '/');

  // If already absolute protocol (http:, https:, //, data:), keep as-is
  if (/^(https?:|\/\/|data:)/i.test(url)) {
    return url;
  }

  // Strip leading ./
  if (url.startsWith('./')) {
    url = url.substring(2);
  }

  // Strip leading /wormhole0/ or wormhole0/ so relative paths resolve to a single canonical cache key
  if (url.startsWith('/wormhole0/')) {
    url = url.substring(11);
  } else if (url.startsWith('wormhole0/')) {
    url = url.substring(10);
  }

  // Handle known shared GLB models and route to canonical single copy in scene_images/
  const sharedSceneGlbs = [
    'recon_drone_2.8m.glb',
    'drone_phase_interceptor_3.glb',
    'screen_decals_spider_web_overlay_4.glb',
    'screen_decals_spider_web_overlay_44.glb',
    'screen_decals_spider_web_overlay.glb',
    'cockpit_cracks.glb',
    'relativistic_reinforced_hull.glb',
    'reinforced_particle_shield.glb',
    'tachyon_lance_pierced_shield.glb',
    'tachyon_lance.glb',
    'horizon_tachyon_cruiser.glb',
    'cyan_laser_rod.glb',
    'cyan_laser_rod_1.glb',
    'cyan_laser_rod_2.glb',
    'cyan_laser_rod_3.glb',
    'cyan_laser_rod_4.glb',
    'cyan_laser_rod_5.glb'
  ];
  const cleanUrlNoQuery = url.split('?')[0].split('#')[0];
  for (const glbName of sharedSceneGlbs) {
    if (cleanUrlNoQuery === glbName || cleanUrlNoQuery.endsWith('/' + glbName)) {
      return `scene_images/${glbName}`;
    }
  }

  // If path starts with meshy_test_0/ without leading slash, add leading slash so it resolves from domain root
  if (url.startsWith('meshy_test_0/')) {
    return '/' + url;
  }
  if (url.startsWith('/meshy_test_0/')) {
    return url;
  }

  // If path starts with / (other root path), return as-is
  if (url.startsWith('/')) {
    return url;
  }

  // Fix casing and missing _images suffix for stage folders across desktop, mobile, vr, arcore
  const stageFolderMap = {
    'event_horizon': 'event_horizon_images',
    'warp_origin': 'warp_origin_images',
    'singularity_core': 'singularity_core_images',
    'quantum_realm': 'quantum_realm_images',
    'final_boss_stage': 'final_boss_stage_images',
    'nebula_outpost': 'nebula_outpost_images'
  };

  let workingPath = url;
  let isMobilePrefix = false;
  if (/^mobile\//i.test(workingPath)) {
    isMobilePrefix = true;
    workingPath = workingPath.substring(7);
  }

  for (const [folderKey, folderTarget] of Object.entries(stageFolderMap)) {
    const reg = new RegExp(`^${folderKey}(_images)?(\\/.*)?$`, 'i');
    if (reg.test(workingPath)) {
      const rest = workingPath.replace(reg, '$2');
      const dev = (typeof currentActiveDeviceType !== 'undefined' && currentActiveDeviceType) ? currentActiveDeviceType : (isMobilePrefix ? 'mobile' : 'desktop');
      return `${dev}/${folderTarget}${rest}`;
    }
  }

  // Bare filenames without directory (e.g. "red_recon_drone.glb" or "recon_drone.glb")
  if (/^[a-zA-Z0-9_\-\.]+\.(glb|gltf|obj|png|jpg|jpeg|webp|svg)$/i.test(workingPath)) {
    const dev = (typeof currentActiveDeviceType !== 'undefined' && currentActiveDeviceType) ? currentActiveDeviceType : 'desktop';
    return `${dev}/warp_origin_images/${workingPath}`;
  }

  if (isMobilePrefix) {
    return `mobile/${workingPath}`;
  }

  // Otherwise it's a relative path (e.g. "mobile/event_horizon_images/red_recon_drone.glb")
  return url;
}

function getCustomModelRotationY(urlOrId) {
  // All custom 3D GLB models natively have +Z forward with 0 rad rotation (un-rotated) to point directly at player
  return 0;
}
if (typeof window !== 'undefined') {
  window.getCustomModelRotationY = getCustomModelRotationY;
}

function cloneAssetModel(source) {
  const cloned = source.clone(true);
  if (source.userData) {
    cloned.userData = cloned.userData || {};
    if (source.userData.boundingBoxCenter) {
      cloned.userData.boundingBoxCenter = source.userData.boundingBoxCenter.clone();
    }
    if (source.userData.boundingMaxDim) {
      cloned.userData.boundingMaxDim = source.userData.boundingMaxDim;
    }
  }
  return cloned;
}

function setupLoadedModelHierarchy(scene) {
  scene.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = false;
      child.receiveShadow = false;
      if (child.geometry) {
        child.geometry.userData = child.geometry.userData || {};
        child.geometry.userData._isSharedAsset = true;
      }
      if (child.material) {
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach(m => {
          if (m) {
            m.wireframe = false;
            m.userData = m.userData || {};
            m.userData._isSharedAsset = true;
            // Enhance PBR materials so .glb models render as crisp textured ships, never dark shadows
            if (m.isMeshStandardMaterial || m.isMeshPhysicalMaterial) {
              if (m.metalness > 0.45) m.metalness = 0.25;
              if (m.roughness > 0.8) m.roughness = 0.55;
              if (m.map) {
                m.map.colorSpace = THREE.SRGBColorSpace;
              }
              if (m.map && (!m.emissive || (m.emissive.r === 0 && m.emissive.g === 0 && m.emissive.b === 0))) {
                m.emissive = new THREE.Color(0x334455);
                m.emissiveMap = m.map;
                m.emissiveIntensity = 0.38;
              }
            }
            ['map', 'emissiveMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'alphaMap'].forEach(texKey => {
              if (m[texKey]) {
                m[texKey].userData = m[texKey].userData || {};
                m[texKey].userData._isSharedAsset = true;
              }
            });
          }
        });
      }
    } else if (child.isLine || child.isLineSegments) {
      child.visible = false;
    }
  });
  try {
    const box = new THREE.Box3().setFromObject(scene);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z, 0.001);
    scene.userData = scene.userData || {};
    scene.userData.boundingBoxCenter = center.clone();
    scene.userData.boundingMaxDim = maxDim;
  } catch (_) {}
}

function load3DAssetModel(rawUrl, onLoaded, onError) {
  const url = normalizeAssetUrl(rawUrl);
  if (!url) {
    if (onError) onError(new Error('Empty asset URL'));
    return;
  }

  if (failed3DAssetUrls.has(url)) {
    if (onError) onError(new Error(`Cached failed 3D asset URL: ${url}`));
    return;
  }

  // 1. Fast memory clone if already loaded
  if (cached3DAssetModels.has(url)) {
    const cachedObj = cached3DAssetModels.get(url);
    if (onLoaded) {
      try {
        onLoaded(cloneAssetModel(cachedObj));
      } catch (cloneErr) {
        onLoaded(cachedObj.clone(true));
      }
    }
    return;
  }

  // 2. If load is already in-flight, await existing load to prevent duplicate network calls
  if (inFlight3DAssetLoads.has(url)) {
    inFlight3DAssetLoads.get(url)
      .then((scene) => {
        if (onLoaded) onLoaded(cloneAssetModel(scene));
      })
      .catch((err) => {
        if (onError) onError(err);
      });
    return;
  }

  // 3. Initiate single network request with stable session version tag (NOT Date.now() per request!)
  const fetchUrl = url.includes('?') ? `${url}&_v=${sessionAssetVersion}` : `${url}?_v=${sessionAssetVersion}`;
  const cleanUrl = url.split('?')[0].split('#')[0].toLowerCase();
  const isObj = cleanUrl.endsWith('.obj');

  const loadPromise = new Promise((resolve, reject) => {
    if (isObj) {
      objLoader.load(
        fetchUrl,
        (obj) => {
          setupLoadedModelHierarchy(obj);
          cached3DAssetModels.set(url, obj);
          resolve(obj);
        },
        undefined,
        (err) => {
          inFlight3DAssetLoads.delete(url);
          failed3DAssetUrls.add(url);
          console.warn(`[3DAsset] Failed to load .OBJ model from '${url}' (fetch: ${fetchUrl}):`, err);
          reject(err);
        }
      );
    } else {
      gltfLoader.load(
        fetchUrl,
        (gltf) => {
          const scene = gltf.scene || gltf.scenes[0] || gltf;
          setupLoadedModelHierarchy(scene);
          cached3DAssetModels.set(url, scene);
          resolve(scene);
        },
        undefined,
        (err) => {
          inFlight3DAssetLoads.delete(url);
          failed3DAssetUrls.add(url);
          console.warn(`[3DAsset] Failed to load GLTF/GLB model from '${url}' (fetch: ${fetchUrl}):`, err);
          reject(err);
        }
      );
    }
  });

  inFlight3DAssetLoads.set(url, loadPromise);

  loadPromise
    .then((scene) => {
      if (onLoaded) onLoaded(cloneAssetModel(scene));
    })
    .catch((err) => {
      if (onError) onError(err);
    });
}

function preload3DAssetModel(rawUrl) {
  return new Promise((resolve) => {
    let settled = false;
    const tid = setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(null);
      }
    }, 2500);
    load3DAssetModel(
      rawUrl,
      (model) => {
        if (!settled) {
          settled = true;
          clearTimeout(tid);
          resolve(model);
        }
      },
      () => {
        if (!settled) {
          settled = true;
          clearTimeout(tid);
          resolve(null);
        }
      }
    );
  });
}

if (typeof window !== 'undefined') {
  window.load3DAssetModel = load3DAssetModel;
  window.preload3DAssetModel = preload3DAssetModel;
  window.cached3DAssetModels = cached3DAssetModels;
}

// =============================================================================
// STATE & CONFIGURATION
// =============================================================================
const CONFIG = {
  wormholeDistance: 220,
  wormholeRadius: 18.0,
  eventHorizonRadius: 7.2,
  accretionDiskRadius: 36.0,
  rotationSpeed: 0.85,
  particleCount: 5500,
  starCount: 3000,
  dustCount: 800,
  bloomStrength: 1.35,
  bloomThreshold: 0.62,
  bloomRadius: 1.15,
  lensingStrength: 0.0,
  chromaticAberration: 0.0035,
  audioMuted: false,
  flightSpeed: 45.0,
  boostMultiplier: 2.2,
  pitchSpeed: 0.0022,
  yawSpeed: 0.0022,
  gamepadDeadzone: 0.14
};

// =============================================================================
// WEAPON ENGAGEMENT RANGE CONSTANTS & ENFORCEMENT (10,000 KM MAX RANGE)
// =============================================================================
// Both enemy weapons and player weapons have a 10,000 KM maximum effective range.
// Enemies may fire while approaching (> 10,000 KM), but cannot hit/damage the
// player until the enemy reaches 10,000 KM or less of the player.
// The player likewise cannot hit/destroy an enemy until it reaches 10,000 KM or less.
const WEAPON_MAX_RANGE_KM = 10000;
const KM_PER_WORLD_UNIT = 420;
const WEAPON_MAX_RANGE_UNITS = WEAPON_MAX_RANGE_KM / KM_PER_WORLD_UNIT; // ~23.8095238 units
const WEAPON_RANGE_EPSILON_UNITS = 0.35; // Float/shell tolerance so enemies at exact 10,000 KM are always in range
const ENEMY_FORWARD_TILT_10DEG_RAD = 10 * (Math.PI / 180); // Exact 10-degree forward dive tilt
const ENEMY_HOLD_5K_DURATION_MS = 1000; // 1 second hold after leveling off at 5,000 KM

function getActivePlayerPosition() {
  if (typeof state !== 'undefined' && state && state.isXR && typeof cameraRig !== 'undefined' && cameraRig) {
    return cameraRig.position;
  }
  if (typeof state !== 'undefined' && state && state.position) {
    return state.position;
  }
  if (typeof camera !== 'undefined' && camera && camera.position) {
    return camera.position;
  }
  return new THREE.Vector3(0, 0, CONFIG.wormholeDistance);
}

function isEnemyWithinWeaponRange(enemyOrPos, playerPos = null) {
  const pPos = playerPos || getActivePlayerPosition();
  if (!enemyOrPos || !pPos) return false;
  const pos = enemyOrPos.mesh ? enemyOrPos.mesh.position : (enemyOrPos.position || enemyOrPos);
  if (!pos || typeof pos.distanceTo !== 'function') return false;
  return pos.distanceTo(pPos) <= (WEAPON_MAX_RANGE_UNITS + WEAPON_RANGE_EPSILON_UNITS);
}

function canEnemyHitPlayer(enemyOrBolt, playerPos = null) {
  if (!enemyOrBolt) return false;
  if (enemyOrBolt.canHitPlayer === false || enemyOrBolt.firedWithinRange === false) return false;
  const maxRange = (typeof enemyOrBolt.maxRangeUnits === 'number' && enemyOrBolt.maxRangeUnits > 0)
    ? enemyOrBolt.maxRangeUnits
    : WEAPON_MAX_RANGE_UNITS;
  if (typeof enemyOrBolt.distanceTraveled === 'number' && enemyOrBolt.distanceTraveled > maxRange + 1e-4) {
    return false;
  }
  if (enemyOrBolt.firedWithinRange === true) return true;
  return isEnemyWithinWeaponRange(enemyOrBolt.sourceEnemy || enemyOrBolt, playerPos || getActivePlayerPosition());
}

function canPlayerDestroyEnemy(enemyObj, playerPos = null) {
  return isEnemyWithinWeaponRange(enemyObj, playerPos || getActivePlayerPosition());
}

const STAGE_TOTAL_WAVES = 10;
const WAVE_ENEMY_COUNT_MIN = 1;
const WAVE_ENEMY_COUNT_MAX = 5;
const FINAL_WAVE_ENEMY_COUNT = 10;
const WAVE_INTERVAL_MIN_SEC = 2;
const WAVE_INTERVAL_MAX_SEC = 6;
const STAGE6_REAR_AMBUSH_INTERVAL_SEC = 2;
let stageWavePlanCounter = 0;

function rollRandomIntInclusive(minVal, maxVal) {
  const lo = Math.ceil(minVal);
  const hi = Math.floor(maxVal);
  return lo + Math.floor(Math.random() * (hi - lo + 1));
}

function getPlayerHorizontalForwardVector() {
  const fwd = new THREE.Vector3(0, 0, -1);
  try {
    const activeCam = (typeof renderer !== 'undefined' && renderer && renderer.xr && renderer.xr.isPresenting && typeof renderer.xr.getCamera === 'function')
      ? renderer.xr.getCamera()
      : (typeof camera !== 'undefined' ? camera : null);
    if (activeCam) {
      activeCam.updateMatrixWorld(true);
      const q = new THREE.Quaternion();
      activeCam.getWorldQuaternion(q);
      fwd.set(0, 0, -1).applyQuaternion(q);
    } else if (typeof state !== 'undefined' && Number.isFinite(state.yaw)) {
      fwd.set(-Math.sin(state.yaw), 0, -Math.cos(state.yaw));
    }
  } catch (_) {
    if (typeof state !== 'undefined' && Number.isFinite(state.yaw)) {
      fwd.set(-Math.sin(state.yaw), 0, -Math.cos(state.yaw));
    }
  }
  fwd.y = 0;
  if (fwd.lengthSq() < 1e-4) {
    fwd.set(0, 0, -1);
  } else {
    fwd.normalize();
  }
  return fwd;
}

const MOBILE_ENEMY_DAMAGE_MULTIPLIER = 0.98;

function isMobileBalanceProfile(deviceType = null) {
  const dev = String(deviceType || (typeof currentActiveDeviceType !== 'undefined' ? currentActiveDeviceType : '') || '').toLowerCase();
  if (dev === 'mobile') return true;
  if (dev === 'desktop' || dev === 'vr') return false;
  if (dev === 'arcore') {
    const hwType = (typeof detectedHardware !== 'undefined' && detectedHardware && (detectedHardware.activeDeviceType || detectedHardware.type)) || '';
    return hwType === 'mobile' || hwType === 'tablet';
  }
  if (typeof state !== 'undefined' && state && state.xrMode === 'mobile-xr') return true;
  const hwType = (typeof detectedHardware !== 'undefined' && detectedHardware && (detectedHardware.activeDeviceType || detectedHardware.type)) || '';
  return hwType === 'mobile' || hwType === 'tablet';
}

function getWaveDefenseDefaultsForStage(stageLevel, waveNum) {
  const lvl = Number(stageLevel) || 1;
  if (isMobileBalanceProfile()) {
    if (lvl === 1 || lvl === 2 || lvl === 6) {
      return { enemy_shield_hits: 0, enemy_hits_to_destroy: 1 };
    }
    return { enemy_shield_hits: 1, enemy_hits_to_destroy: 1 };
  }
  if (lvl === 1) {
    return { enemy_shield_hits: 0, enemy_hits_to_destroy: waveNum >= 8 ? 2 : 1 };
  }
  if (lvl === 2) {
    return { enemy_shield_hits: 0, enemy_hits_to_destroy: 2 };
  }
  if (lvl === 3) {
    return { enemy_shield_hits: waveNum >= 6 ? 2 : 1, enemy_hits_to_destroy: 2 };
  }
  if (lvl === 4 || lvl === 5) {
    return { enemy_shield_hits: 2, enemy_hits_to_destroy: waveNum >= 7 ? 3 : 2 };
  }
  // Stage 6 uses per-enemy template durability (Recon Drone = 2 hits, Strike Interceptor = 4 hits, Shield 0)
  return null;
}

function generateRandomStageWaves(stageLevel = 1) {
  const lvl = Number(stageLevel) || 1;
  const waves = [];
  let cumulativeMs = 0;

  for (let w = 1; w <= STAGE_TOTAL_WAVES; w++) {
    const enemyCount = (w === STAGE_TOTAL_WAVES)
      ? FINAL_WAVE_ENEMY_COUNT
      : rollRandomIntInclusive(WAVE_ENEMY_COUNT_MIN, WAVE_ENEMY_COUNT_MAX);
    const isStage6Wave4 = (lvl === 6 && w === 4);
    const isStage6Wave5 = (lvl === 6 && w === 5);
    const intervalSec = (w === 1)
      ? 0
      : (isStage6Wave5
          ? STAGE6_REAR_AMBUSH_INTERVAL_SEC
          : rollRandomIntInclusive(WAVE_INTERVAL_MIN_SEC, WAVE_INTERVAL_MAX_SEC));
    cumulativeMs += intervalSec * 1000;

    const spawnSide = isStage6Wave5 ? 'behind' : 'front';
    const spawnBehindPlayer = isStage6Wave5;
    const defense = getWaveDefenseDefaultsForStage(lvl, w);
    const sideLabel = isStage6Wave5
      ? ' | BEHIND PLAYER (ROTATE 180°)'
      : (isStage6Wave4 ? ' | IN FRONT OF PLAYER' : '');
    const defenseLabel = defense
      ? ` | Shield ${defense.enemy_shield_hits} | ${defense.enemy_hits_to_destroy} Hit${defense.enemy_hits_to_destroy === 1 ? '' : 's'}`
      : '';

    const waveEntry = {
      wave_number: w,
      enemy_count: enemyCount,
      interval_seconds: intervalSec,
      delay_ms: cumulativeMs,
      spawn_side: spawnSide,
      spawnSide,
      spawnBehindPlayer,
      description: `Wave ${w}/${STAGE_TOTAL_WAVES}: ${enemyCount} Enem${enemyCount === 1 ? 'y' : 'ies'}${w > 1 ? ` (${intervalSec}s)` : ''}${sideLabel}${defenseLabel}`
    };
    if (defense) {
      waveEntry.enemy_shield_hits = defense.enemy_shield_hits;
      waveEntry.enemy_hits_to_destroy = defense.enemy_hits_to_destroy;
    }
    waves.push(waveEntry);
  }
  return waves;
}

function regenerateStageWavesForPlay(stageLevel = null) {
  const lvl = Number(stageLevel || currentActiveStage) || 1;
  const freshWaves = generateRandomStageWaves(lvl);
  stageWavePlanCounter += 1;
  const planId = `s${lvl}_run${stageWavePlanCounter}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

  state.stageWaves = freshWaves;
  state.totalWaves = freshWaves.length;
  state.waveIntervalSeconds = freshWaves[1] ? freshWaves[1].interval_seconds : 4;
  state.stageWavePlanId = planId;
  state.wavePlanConsumed = false;
  state.stage6Wave4Forward = null;
  state.stage6Wave4SpawnTime = 0;

  if (STAGE_REGISTRY[lvl]) {
    STAGE_REGISTRY[lvl].waves = freshWaves;
    STAGE_REGISTRY[lvl].totalWaves = freshWaves.length;
    STAGE_REGISTRY[lvl].waveIntervalSeconds = state.waveIntervalSeconds;
  }
  if (window.activeStageConfig && Number(window.activeStageConfig.stage_level || (window.activeStageConfig.meta && window.activeStageConfig.meta.level) || lvl) === lvl) {
    window.activeStageConfig.waves = freshWaves;
    window.activeStageConfig.total_waves = freshWaves.length;
    window.activeStageConfig.wave_interval_seconds = state.waveIntervalSeconds;
    if (window.activeStageConfig.meta) {
      window.activeStageConfig.meta.totalWaves = freshWaves.length;
      window.activeStageConfig.meta.waveIntervalSeconds = state.waveIntervalSeconds;
    }
  }
  if (activeStageModule && activeStageModule.stageConfig && Number(activeStageModule.stageConfig.stage_level || (activeStageModule.stageConfig.meta && activeStageModule.stageConfig.meta.level) || lvl) === lvl) {
    activeStageModule.stageConfig.waves = freshWaves;
    activeStageModule.stageConfig.total_waves = freshWaves.length;
    activeStageModule.stageConfig.wave_interval_seconds = state.waveIntervalSeconds;
    if (activeStageModule.stageConfig.meta) {
      activeStageModule.stageConfig.meta.totalWaves = freshWaves.length;
      activeStageModule.stageConfig.meta.waveIntervalSeconds = state.waveIntervalSeconds;
    }
  }

  console.log(
    `[Wormhole XR Engine] Generated fresh 10-wave plan (${planId}) for Stage ${lvl}:`,
    freshWaves.map(w => `W${w.wave_number}:${w.enemy_count}e@${w.interval_seconds}s(${w.spawnSide})`).join(', ')
  );
  return freshWaves;
}

// Dynamic Multi-Stage Device System Configuration
const STAGE_REGISTRY = {
  1: { level: 1, name: 'Warp Origin', slug: 'warp_origin' },
  2: { level: 2, name: 'Event Horizon', slug: 'event_horizon' },
  3: { level: 3, name: 'Singularity Core', slug: 'singularity_core' },
  4: { level: 4, name: 'Quantum Realm', slug: 'quantum_realm' },
  5: { level: 5, name: 'Final Boss Stage', slug: 'final_boss_stage' },
  6: { level: 6, name: 'Nebula Outpost', slug: 'nebula_outpost' }
};

let currentActiveStage = 1;
let currentActiveDeviceType = 'desktop';
let activeStageModule = null;
let currentStageObjectPool = null;
let activeGameOverTimeout = null;
let activeGameOverRedEdgesTimeout = null;
let isRestartingMission = false;
let activeStageTransitionSeq = 0;
let isStageTransitionInProgress = false;

// Application & Flight state
const state = {
  time: 0,
  lastFrameTime: performance.now(),
  fps: 60,
  frameCount: 0,
  lastFpsUpdate: performance.now(),
  isXR: false,
  xrMode: 'desktop-xr', // 'desktop-xr', 'desktop-vr', 'mobile-xr', 'mobile-ar'
  hudVisible: true,
  postProcessingEnabled: true,
  hasStarted: false,
  isPaused: false,
  isCountdownActive: false,
  
  // Panel state
  autoClose: true,
  
  // Player Position & Dynamics
  position: new THREE.Vector3(0, 0, CONFIG.wormholeDistance),
  velocity: new THREE.Vector3(0, 0, 0),
  pitch: 0,
  yaw: 0,
  isPointerLocked: false,
  desktopPointerLockEnabled: true,
  awaitingDesktopPointerCapture: false,
  crosshairReleased: false,
  lastPointerLockEnterTime: 0,
  lastCrosshairUiClickAt: 0,
  crosshairHoverEl: null,
  isMouseDown: false,
  isLeftMouseDown: false,
  isRightMouseDown: false,
  lastRightMouseDownTime: 0,
  desktopRapidFireBurstRemaining: 0,
  lastOverheatAlertTime: 0,
  lastPointerLockExitTime: 0,
  lastMouseX: 0,
  lastMouseY: 0,
  
  // Virtual Touch Joystick input (Left Thumb Flight)
  touchMove: { x: 0, y: 0 },
  touchActive: false,
  
  // Virtual Aim Joystick input & Crosshair Reticle (Right Thumb Aim)
  aimMove: { x: 0, y: 0 },
  aimActive: false,
  crosshair: {
    x: typeof window !== 'undefined' ? window.innerWidth / 2 : 400,
    y: typeof window !== 'undefined' ? window.innerHeight / 2 : 300
  },
  lastLaserShotTime: 0,

  // Right Joystick Flight Lockout Timer (2s on touch before navigating, 2s resetting on fire tap)
  flightLockoutUntil: 0,

  // Crosshair Aim speed multiplier (default 4.00, max 10.00)
  crosshairSpeedMultiplier: 4.00,

  // Mobile Crosshair Movement Controls Auto-Hiding State
  mobileControlsHidden: false,
  // Mobile Lower-Left Thumb Pad Lift-to-Center Aim Grid & Edge-Tapered Speed State
  mobileLeftPadTapCenterSnapEnabled: null,
  mobileAimGridSpeedCurve: { centerMultiplier: 4.0, midMultiplier: 2.0, edgeMultiplier: 1.0 },
  lastCenterSnapTime: 0,

  // Mobile Auto-Fullscreen State (Splash & Gameplay Fullscreen; Swipe Left Toggles; X Undoes Fullscreen & Returns Home)
  mobileAutoFullscreenEnabled: null,
  mobileAutoFullscreenOnSplash: true,
  mobileExitFullscreenOnX: true,
  mobileXButtonReturnsHome: true,
  mobileExitFullscreenOnSwipeLeft: true,
  mobileSwipeLeftTogglesFullscreen: true,
  mobileFullscreenActive: false,
  mobileImmersiveFallbackActive: false,
  mobileFullscreenUserExited: false,
  lastSwipeLeftFullscreenToggleAt: 0,
  lastSwipeLeftFullscreenExitAt: 0,

  // Wormhole Nav Lock State
  isAligningToWormhole: false,
  targetYaw: 0,
  targetPitch: 0,

  // Custom Cruise Throttle Slider State (-1.0 reverse to +1.0 forward, default 0 in center)
  throttleValue: 0,
  throttleLocked: false,
  throttleLockoutUntil: 0,

  // Automated Thruster Rotation State (180° and 360°)
  isExecuting360Turn: false,
  isExecuting180Turn: false,
  activeTurnType: null, // '180' or '360'
  turn360Accumulated: 0,
  turn360Target: Math.PI * 2,
  turnRotationAccumulated: 0,
  turnRotationTarget: Math.PI * 2,

  // Laser Engine Halt Notification State
  laserEngineHaltNotified: false,

  // Left-Handed Touch Control Layout
  leftHandedMode: false,

  // Mobile Invisible Full-Screen Targeting Snap Grid
  showTargetGrid: false,
  
  // Gamepad State
  gamepadIndex: null,
  gamepadMode: 'auto', // 'auto', 'enabled', 'disabled'
  lastPadButtons: {},
  
  // Mission Objectives & Combat Defense State
  playerShield: 100,
  playerHealth: 100,
  maxShield: 100,
  maxHealth: 100,
  isGameOver: false,
  stagePowerups: [],
  score: 0,
  stageKills: 0,
  stageRequiredKills: 20,
  stageTargetDistance: 65000,
  stageRequiredWaves: 10,
  stageMissionBriefing: 'Easy Entry Mission: Survive all 10 enemy waves, destroy 20 hostile drones/interceptors, and fly within < 65,000 KM of the cyan singularity core to unlock the warp jump gate.',
  activeStageObjectives: [],
  objectiveActionStates: {},
  lockedTargetEnemy: null,
  vectorLockEngaged: false,
  scanProgress: 0.0,
  isScanning: false,
  coils: [false, false, false],
  isVectorAligned: false,
  isInRange: false,
  isWarpReady: false,
  isHyperWarping: false,
  warpJumpTimer: 0.0,

  // Stage Wave Progression State (10 randomized waves per stage play: 1-5 enemies W1-W9, 10 enemies W10, 2-6s intervals)
  currentWave: 0,
  totalWaves: STAGE_TOTAL_WAVES,
  waveIntervalSeconds: 4,
  waveStartTime: 0,
  waveEnemiesSpawned: 0,
  waveEnemiesRemaining: 0,
  waveCompleted: false,
  stageWavePlanId: '',
  wavePlanConsumed: false,
  stage6Wave4Forward: null,
  stage6Wave4SpawnTime: 0,
  stageWaves: generateRandomStageWaves(1),

  // Hardware Diagnostics & Mode Recommendation
  pendingRecommendedMode: 'desktop-xr'
};

const keys = {};

// Hardware Diagnostics Cache
const detectedHardware = {
  name: 'Desktop PC / Mac',
  type: 'desktop',
  os: 'Windows 11',
  browser: 'Google Chrome',
  gpu: 'Generic Hardware Accelerator',
  vrSupported: false,
  arSupported: false
};

// WebGL Capability Probe
function checkWebGLSupport() {
  try {
    if (!window.WebGLRenderingContext) {
      return { supported: false, reason: 'WebGL is not supported by this browser.' };
    }
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    if (!gl) {
      return { supported: false, reason: 'Unable to initialize WebGL graphics context. Hardware acceleration may be disabled.' };
    }
    const vs = gl.createShader(gl.VERTEX_SHADER);
    gl.shaderSource(vs, 'void main(){gl_Position=vec4(0.0,0.0,0.0,1.0);}');
    gl.compileShader(vs);
    if (!gl.getShaderParameter(vs, gl.COMPILE_STATUS)) {
      return { supported: false, reason: 'GPU shader compilation failed.' };
    }
    return { supported: true, gl };
  } catch (err) {
    return { supported: false, reason: 'WebGL error: ' + (err.message || 'unknown error') };
  }
}

// =============================================================================
// THREE.JS CORE SCENE INITIALIZATION
// =============================================================================
let container = document.getElementById('webgl-container');
if (container && !container.hasAttribute('tabindex')) {
  container.setAttribute('tabindex', '0');
}
let scene = null;
let camera = null;
let renderer = null;
let cockpitOverlayScene = null;
let cockpitOverlayCamera = null;
let cockpitOverlayRenderer = null;
let activeCockpitOverlayRoot = null;
let vrBtn = null;
let webglInitError = null;
let cameraRig = null;
let activeVrFrameHook = null;
let xrBasePoseCaptured = false;
const xrBaseHmdPos = new THREE.Vector3();

function getCockpitOverlayHostCamera(fallbackCamera = null) {
  const inXrPresent = !!(state && state.isXR && renderer && renderer.xr && renderer.xr.isPresenting);
  if (!inXrPresent && cockpitOverlayCamera && cockpitOverlayRenderer) {
    return cockpitOverlayCamera;
  }
  return fallbackCamera || camera || null;
}

if (typeof window !== 'undefined') {
  window.getCockpitOverlayHostCamera = getCockpitOverlayHostCamera;
}

const controllers = [];
const controllerGrips = [];
const controllerLasers = [];

try {
  const probe = checkWebGLSupport();
  if (!probe.supported) {
    webglInitError = new Error(probe.reason);
  } else {
    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x01050a, 0.0006);

    cameraRig = new THREE.Group();
    cameraRig.name = 'vr-camera-rig';
    scene.add(cameraRig);

    camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 8000);
    camera.position.copy(state.position);
    cameraRig.add(camera);
    window.camera = camera;
    window.cameraRig = cameraRig;
    window.scene = scene;

    renderer = new THREE.WebGLRenderer({
      powerPreference: 'high-performance',
      antialias: false,
      alpha: true,
      stencil: false,
      depth: true
    });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    renderer.xr.enabled = true;
    if (typeof renderer.xr.setReferenceSpaceType === 'function') {
      renderer.xr.setReferenceSpaceType('local');
    }
    if (container) container.appendChild(renderer.domElement);
    window.renderer = renderer;

    // Dedicated Transparent 3D Cockpit Overlay Renderer (Higher Z-Index than UI Controls, Pass-Through Pointer Events)
    try {
      cockpitOverlayScene = new THREE.Scene();
      cockpitOverlayCamera = new THREE.PerspectiveCamera(
        camera.fov || 65,
        window.innerWidth / Math.max(1, window.innerHeight),
        0.05,
        50
      );
      cockpitOverlayCamera.position.set(0, 0, 0);
      cockpitOverlayCamera.rotation.set(0, 0, 0);
      cockpitOverlayScene.add(cockpitOverlayCamera);

      cockpitOverlayRenderer = new THREE.WebGLRenderer({
        powerPreference: 'high-performance',
        antialias: true,
        alpha: true,
        premultipliedAlpha: true,
        stencil: false,
        depth: true
      });
      cockpitOverlayRenderer.setClearColor(0x000000, 0);
      cockpitOverlayRenderer.setSize(window.innerWidth, window.innerHeight);
      cockpitOverlayRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      cockpitOverlayRenderer.outputColorSpace = THREE.SRGBColorSpace;
      cockpitOverlayRenderer.toneMapping = THREE.NoToneMapping;

      const ovCanvas = cockpitOverlayRenderer.domElement;
      ovCanvas.id = 'cockpit-overlay-3d-canvas';
      ovCanvas.setAttribute('aria-hidden', 'true');
      ovCanvas.style.cssText = 'position:fixed; inset:0; top:0; left:0; width:100vw; height:100vh; pointer-events:none; touch-action:none; background:transparent; z-index:150;';

      let ovContainer = document.getElementById('cockpit-overlay-3d-container');
      if (!ovContainer && document.body) {
        ovContainer = document.createElement('div');
        ovContainer.id = 'cockpit-overlay-3d-container';
        ovContainer.setAttribute('aria-hidden', 'true');
        ovContainer.style.cssText = 'position:fixed; inset:0; width:100vw; height:100vh; pointer-events:none; touch-action:none; z-index:150; background:transparent; overflow:hidden;';
        if (container && container.parentNode) {
          container.parentNode.insertBefore(ovContainer, container.nextSibling);
        } else {
          document.body.appendChild(ovContainer);
        }
      }
      if (ovContainer) {
        ovContainer.innerHTML = '';
        ovContainer.appendChild(ovCanvas);
      }
      window.cockpitOverlayScene = cockpitOverlayScene;
      window.cockpitOverlayCamera = cockpitOverlayCamera;
      window.cockpitOverlayRenderer = cockpitOverlayRenderer;
    } catch (ovErr) {
      console.warn('[Wormhole XR] Dedicated cockpit overlay renderer unavailable, using main scene camera:', ovErr);
      cockpitOverlayScene = null;
      cockpitOverlayCamera = null;
      cockpitOverlayRenderer = null;
    }

    // WebXR Button - Configure sessionInit for XRWebGLLayer (no 'layers' projection override) + DOM Overlay
    try {
      if (navigator.xr) {
        const normalizeXrSessionInit = (mode, init) => {
          const base = init ? Object.assign({}, init) : {};
          const opt = Array.isArray(base.optionalFeatures)
            ? base.optionalFeatures.filter(f => f !== 'layers')
            : ['local-floor', 'bounded-floor', 'hand-tracking'];
          if (!opt.includes('dom-overlay')) opt.push('dom-overlay');
          base.optionalFeatures = opt;
          if (!base.domOverlay && typeof document !== 'undefined' && document.body) {
            base.domOverlay = { root: document.body };
          }
          return base;
        };
        if (typeof navigator.xr.requestSession === 'function' && !navigator.xr.__wormholePatched) {
          const origReq = navigator.xr.requestSession.bind(navigator.xr);
          navigator.xr.requestSession = async function (mode, init) {
            const patchedInit = normalizeXrSessionInit(mode, init);
            try {
              return await origReq(mode, patchedInit);
            } catch (err) {
              const fallbackInit = init ? Object.assign({}, init) : {};
              if (Array.isArray(fallbackInit.optionalFeatures)) {
                fallbackInit.optionalFeatures = fallbackInit.optionalFeatures.filter(f => f !== 'layers' && f !== 'dom-overlay');
              }
              delete fallbackInit.domOverlay;
              return await origReq(mode, fallbackInit);
            }
          };
          if (typeof navigator.xr.offerSession === 'function') {
            const origOffer = navigator.xr.offerSession.bind(navigator.xr);
            navigator.xr.offerSession = async function (mode, init) {
              const patchedInit = normalizeXrSessionInit(mode, init);
              try {
                return await origOffer(mode, patchedInit);
              } catch (err) {
                const fallbackInit = init ? Object.assign({}, init) : {};
                if (Array.isArray(fallbackInit.optionalFeatures)) {
                  fallbackInit.optionalFeatures = fallbackInit.optionalFeatures.filter(f => f !== 'layers' && f !== 'dom-overlay');
                }
                delete fallbackInit.domOverlay;
                return await origOffer(mode, fallbackInit);
              }
            };
          }
          navigator.xr.__wormholePatched = true;
        }
      }
      vrBtn = VRButton.createButton(renderer);
      vrBtn.id = 'xr-enter-btn';
      vrBtn.style.display = 'none';
      if (vrBtn && (!vrBtn.textContent || !vrBtn.textContent.includes('NOT SUPPORTED'))) {
        document.body.appendChild(vrBtn);
      }
    } catch (e) {}

    renderer.xr.addEventListener('sessionstart', () => {
      state.isXR = true;
      state.hasStarted = true;
      state.hudVisible = true;
      xrBasePoseCaptured = false;
      xrBaseHmdPos.set(0, 0, 0);
      document.body.classList.add('in-xr-session');

      if (typeof releaseCrosshairCapture === 'function') {
        releaseCrosshairCapture('xr-session-start');
      } else {
        if (document.pointerLockElement) {
          try { document.exitPointerLock(); } catch (e) {}
        }
        state.isPointerLocked = false;
        document.body.classList.remove('crosshair-captured');
      }

      const splashEl = document.getElementById('wormhole-splash-screen');
      if (splashEl) {
        splashEl.classList.add('splash-fade-out');
        splashEl.style.display = 'none';
      }

      if (state.position.length() < 15.0) {
        state.position.set(0, 0, CONFIG.wormholeDistance);
      }
      camera.position.set(0, 0, 0);
      camera.rotation.set(0, 0, 0);
      camera.quaternion.identity();

      if (cameraRig) {
        cameraRig.position.copy(state.position);
        cameraRig.rotation.order = 'YXZ';
        cameraRig.rotation.y = state.yaw;
        cameraRig.rotation.x = state.pitch;
        cameraRig.updateMatrixWorld(true);
      }

      if (typeof centerWormholeOnScreen === 'function') {
        centerWormholeOnScreen(true);
      }
      if (typeof weaponsSystem !== 'undefined' && weaponsSystem && typeof weaponsSystem.updateCrosshairWeaponRing === 'function') {
        weaponsSystem.updateCrosshairWeaponRing();
      }

      state.xrMode = 'desktop-vr';
      currentActiveDeviceType = 'vr';
      const selMode = document.getElementById('select-mode');
      if (selMode) selMode.value = 'desktop-vr';
      activateModeParameters('desktop-vr');
      loadStageDeviceModule(currentActiveStage, 'vr', ++activeStageTransitionSeq);

      if (cockpitOverlayRenderer && cockpitOverlayRenderer.domElement) {
        cockpitOverlayRenderer.domElement.style.display = 'none';
      }
      const xrOverlay = (typeof window !== 'undefined' && typeof window.getActiveCockpitCracksOverlay === 'function')
        ? window.getActiveCockpitCracksOverlay()
        : null;
      if (xrOverlay && camera) {
        if (xrOverlay.parent && xrOverlay.parent !== camera) {
          xrOverlay.parent.remove(xrOverlay);
        }
        if (xrOverlay.parent !== camera) {
          camera.add(xrOverlay);
        }
        if (typeof fitCockpitCracksToCamera === 'function') {
          fitCockpitCracksToCamera(xrOverlay, camera);
        }
      }

      console.log('[Wormhole XR] WebXR session started. CameraRig locked at:', state.position.toArray());
    });
    renderer.xr.addEventListener('sessionend', () => {
      state.isXR = false;
      xrBasePoseCaptured = false;
      document.body.classList.remove('in-xr-session');

      if (cameraRig) {
        cameraRig.position.set(0, 0, 0);
        cameraRig.rotation.set(0, 0, 0);
        cameraRig.quaternion.identity();
        cameraRig.updateMatrixWorld(true);
      }

      camera.fov = 65;
      camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
      camera.position.copy(state.position);
      camera.rotation.order = 'YXZ';
      camera.rotation.y = state.yaw;
      camera.rotation.x = state.pitch;
      camera.updateProjectionMatrix();

      if (cockpitOverlayRenderer && cockpitOverlayRenderer.domElement) {
        cockpitOverlayRenderer.domElement.style.display = 'block';
      }
      if (cockpitOverlayCamera) {
        cockpitOverlayCamera.fov = camera.fov;
        cockpitOverlayCamera.aspect = camera.aspect;
        cockpitOverlayCamera.updateProjectionMatrix();
        const retOverlay = (typeof window !== 'undefined' && typeof window.getActiveCockpitCracksOverlay === 'function')
          ? window.getActiveCockpitCracksOverlay()
          : null;
        if (retOverlay) {
          if (retOverlay.parent && retOverlay.parent !== cockpitOverlayCamera) {
            retOverlay.parent.remove(retOverlay);
          }
          if (retOverlay.parent !== cockpitOverlayCamera) {
            cockpitOverlayCamera.add(retOverlay);
          }
          if (typeof fitCockpitCracksToCamera === 'function') {
            fitCockpitCracksToCamera(retOverlay, camera);
          }
        }
      }

      if (sceneRenderTarget) {
        const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        sceneRenderTarget.setSize(window.innerWidth * dpr, window.innerHeight * dpr);
      }

      console.log('[Wormhole XR] WebXR session exited.');
    });

    // XR Hand Controllers (parented to cameraRig; hidden by default in cockpit view unless enabled by VR stage config)
    try {
      const controllerModelFactory = new XRControllerModelFactory();
      for (let i = 0; i < 2; i++) {
        const controller = renderer.xr.getController(i);
        controller.visible = false;
        cameraRig.add(controller);
        
        const grip = renderer.xr.getControllerGrip(i);
        grip.visible = false;
        if (controllerModelFactory) {
          try {
            grip.add(controllerModelFactory.createControllerModel(grip));
          } catch (e) {}
        }
        cameraRig.add(grip);

        const laserGeom = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(0, 0, -5)
        ]);
        const laserMat = new THREE.LineBasicMaterial({
          color: 0x00f0ff,
          transparent: true,
          opacity: 0.8,
          blending: THREE.AdditiveBlending
        });
        const laser = new THREE.Line(laserGeom, laserMat);
        laser.visible = false;
        controller.add(laser);
        controllers.push(controller);
        controllerGrips.push(grip);
        controllerLasers.push(laser);
      }
    } catch (e) {}
  }
} catch (err) {
  console.warn('[Wormhole XR] WebGL renderer creation caught error:', err);
  webglInitError = err;
}

// Fallback dummy scene & camera so shaders and materials instantiate safely without throwing
if (!scene) scene = new THREE.Scene();
if (!cameraRig) {
  cameraRig = new THREE.Group();
  cameraRig.name = 'vr-camera-rig';
  scene.add(cameraRig);
}
if (!camera) {
  camera = new THREE.PerspectiveCamera(65, 1.0, 0.1, 8000);
  cameraRig.add(camera);
}

// Lighting - Enhanced high-fidelity illumination for crisp 3D models and space atmosphere
const ambientLight = new THREE.AmbientLight(0xa0c8e0, 1.35);
scene.add(ambientLight);

const wormholeCoreLight = new THREE.PointLight(0x00f0ff, 4.5, 500, 1.2);
wormholeCoreLight.position.set(0, 0, 0);
scene.add(wormholeCoreLight);

const secondaryLight = new THREE.PointLight(0x0066aa, 2.5, 300, 1.5);
secondaryLight.position.set(0, 0, -20);
scene.add(secondaryLight);

// Key directional sunlight for crisp highlights and hull textures
const keySunLight = new THREE.DirectionalLight(0xffffff, 2.0);
keySunLight.position.set(30, 50, 60);
keySunLight.name = 'stage1_sunlight';
scene.add(keySunLight);

// Hemisphere fill light for deep space ambient reflections
const hemiSpaceLight = new THREE.HemisphereLight(0xaad8ff, 0x112233, 1.25);
hemiSpaceLight.name = 'stage1_hemilight';
scene.add(hemiSpaceLight);

// Front cockpit fill headlight so oncoming ships are brightly illuminated facing the player
const cockpitHeadlight = new THREE.DirectionalLight(0xe0f8ff, 1.8);
cockpitHeadlight.position.set(0, 1.5, 4);
cockpitHeadlight.name = 'stage1_headlight';
camera.add(cockpitHeadlight);

// =============================================================================
// PROCEDURAL WORMHOLE GRAPHIC (wormhole_graphic_0.js) & SOLAR RIG (sun_0.js)
// =============================================================================

let activeWormholeGraphic = createWormholeGraphic({
  eventHorizonRadius: CONFIG.eventHorizonRadius,
  accretionDiskRadius: CONFIG.accretionDiskRadius,
  rotationSpeed: CONFIG.rotationSpeed,
  particleCount: CONFIG.particleCount,
  device: currentActiveDeviceType
});
scene.add(activeWormholeGraphic.rootGroup);
scene.userData = scene.userData || {};
scene.userData.activeWormholeGraphic = activeWormholeGraphic;
if (typeof window !== 'undefined') {
  window.activeWormholeGraphic = activeWormholeGraphic;
}

const accretionUniforms = activeWormholeGraphic.accretionUniforms;
const accretionDiskMaterial = activeWormholeGraphic.accretionDiskMaterial;
const accretionDiskMesh = activeWormholeGraphic.accretionDiskMesh;
const secondaryDiskMaterial = activeWormholeGraphic.secondaryDiskMaterial;
const accretionDiskMesh2 = activeWormholeGraphic.accretionDiskMesh2;
const horizonMesh = activeWormholeGraphic.horizonMesh;
const photonRingUniforms = activeWormholeGraphic.photonRingUniforms;
const photonRingMaterial = activeWormholeGraphic.photonRingMaterial;
const photonSphere = activeWormholeGraphic.photonSphere;
const shockwaves = activeWormholeGraphic.shockwaves;
const particleMaterial = activeWormholeGraphic.particleMaterial;
const particleSystem = activeWormholeGraphic.particleSystem;
const wormholeCorona = activeWormholeGraphic.wormholeCorona;

// Procedural Sun behind the player reflecting sunlight onto enemies (even black enemies)
// without washing out the unlit wormhole graphic
let activeSunGraphic = null;
activeSunGraphic = installStageSun(
  {
    scene,
    renderer,
    camera,
    state,
    keySunLight,
    hemiSpaceLight,
    cockpitHeadlight,
    ambientLight,
    device: currentActiveDeviceType,
    setSunGraphic: (sg) => { activeSunGraphic = sg; }
  },
  null,
  { device: currentActiveDeviceType }
);

// Full-Screen Starfield & Celestial Singularity Glow
function createStarTexture() {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 14);
  g.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  g.addColorStop(0.2, 'rgba(230, 248, 255, 0.95)');
  g.addColorStop(0.45, 'rgba(100, 215, 255, 0.50)');
  g.addColorStop(0.8, 'rgba(0, 160, 255, 0.12)');
  g.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 32);
  const tex = new THREE.CanvasTexture(c);
  return tex;
}

function createStarfield() {
  const starGeom = new THREE.BufferGeometry();
  const starCount = 12000;
  const starPositions = new Float32Array(starCount * 3);
  const starColors = new Float32Array(starCount * 3);

  const starPalette = [
    new THREE.Color(0xffffff), // Pure white
    new THREE.Color(0xaae7ff), // Cyan shimmer
    new THREE.Color(0x76b6ff), // Deep celestial blue
    new THREE.Color(0xd0eaff), // Soft blue-white
    new THREE.Color(0xffe2a0), // Warm amber star
    new THREE.Color(0x00f0ff)  // Neon cyan
  ];

  for (let i = 0; i < starCount; i++) {
    const u = Math.random();
    const v = Math.random();
    const theta = u * 2.0 * Math.PI;
    const phi = Math.acos(2.0 * v - 1.0);
    
    // Distribute on deep celestial sphere far away from the ship's flight path (r = 1200 to 2400)
    // Clearing near flight volume so stars never crowd the ship or blow up in foreground
    const r = 1200 + Math.random() * 1200;

    starPositions[i * 3 + 0] = r * Math.sin(phi) * Math.cos(theta);
    starPositions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
    starPositions[i * 3 + 2] = r * Math.cos(phi);

    const baseColor = starPalette[Math.floor(Math.random() * starPalette.length)];
    const lum = 0.5 + Math.random() * 0.5;
    starColors[i * 3 + 0] = Math.min(1.0, baseColor.r * lum);
    starColors[i * 3 + 1] = Math.min(1.0, baseColor.g * lum);
    starColors[i * 3 + 2] = Math.min(1.0, baseColor.b * lum);
  }

  starGeom.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  starGeom.setAttribute('color', new THREE.BufferAttribute(starColors, 3));

  const starMat = new THREE.PointsMaterial({
    size: 2.0,
    map: createStarTexture(),
    vertexColors: true,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: false, // Ensures stars remain crisp, tiny pinpoints at all distances without blowing up into large blurry blobs
    fog: false // Crucial: ensures stars fill the entire screen brilliantly without fog dimming
  });

  return new THREE.Points(starGeom, starMat);
}
const starfield = createStarfield();
starfield.name = 'wormhole_starfield';
starfield.userData.isPermanentEnvironment = true;
scene.add(starfield);

// Distant Wormhole Singularity Corona is managed by wormhole_graphic_0.js (wormholeCorona)

function createFloatingDust() {
  const dustGeom = new THREE.BufferGeometry();
  const dustPositions = new Float32Array(CONFIG.dustCount * 3);

  for (let i = 0; i < CONFIG.dustCount; i++) {
    dustPositions[i * 3 + 0] = (Math.random() - 0.5) * 160;
    dustPositions[i * 3 + 1] = (Math.random() - 0.5) * 80;
    dustPositions[i * 3 + 2] = (Math.random() - 0.5) * 300;
  }

  dustGeom.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0x00f0ff,
    size: 1.0,
    map: createStarTexture(),
    transparent: true,
    opacity: 0.35,
    sizeAttenuation: false,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  return new THREE.Points(dustGeom, dustMat);
}
const floatingDust = createFloatingDust();
scene.add(floatingDust);

// 3-Layer Procedural Deep-Space Background & Orbital Megastructures (Prompt a)
// + Startup 512x512 Canvas PBR Textures & 3D Relativistic Wormhole Ring / Curving Warp Tunnel (Prompt b)
let sharedProceduralPBR = null;
try {
  sharedProceduralPBR = getSharedProceduralPBRTextures();
} catch (pbrErr) {
  console.warn('[Wormhole XR] Shared PBR texture init warning:', pbrErr);
}

let deepSpaceScenery = null;
let wormholeControls = null;
let vrCockpitSuite = null;
let arcoreSpatialSuite = null;
let dualPoolSystem = null;
let overclockEndgame = null;
try {
  deepSpaceScenery = createDeepSpaceScenery({
    scene,
    camera,
    device: currentActiveDeviceType
  });
  if (sharedProceduralPBR && typeof deepSpaceScenery.applySharedPBRTextures === 'function') {
    deepSpaceScenery.applySharedPBRTextures(sharedProceduralPBR);
  }
  if (typeof window !== 'undefined') {
    window.deepSpaceScenery = deepSpaceScenery;
  }
} catch (sceneryErr) {
  console.warn('[Wormhole XR] Deep-space scenery init warning:', sceneryErr);
}

let relativisticWormholeTunnel = null;
try {
  relativisticWormholeTunnel = createRelativisticWormholeTunnel({
    scene,
    pbrSuite: sharedProceduralPBR,
    torusRadius: 16.5,
    torusTube: 4.1
  });
  if (typeof window !== 'undefined') {
    window.relativisticWormholeTunnel = relativisticWormholeTunnel;
    window.enterCurvingWarpTunnel = (opts = {}) => {
      if (!relativisticWormholeTunnel) return false;
      const availableLevels = Object.keys(STAGE_REGISTRY)
        .map(k => parseInt(k, 10))
        .filter(n => !isNaN(n) && n > 0)
        .sort((a, b) => a - b);
      const curIdx = availableLevels.indexOf(currentActiveStage);
      const computedNext = (opts && opts.targetStage)
        ? parseInt(opts.targetStage, 10)
        : (curIdx !== -1 && curIdx < availableLevels.length - 1 ? availableLevels[curIdx + 1] : availableLevels[0] || 1);
      if (audioMgr && typeof audioMgr.playWarp === 'function') {
        try { audioMgr.playWarp(); } catch (_) {}
      }
      return relativisticWormholeTunnel.startTunnelTransit({
        durationSec: (opts && opts.durationSec) || 7.5,
        targetStage: computedNext,
        vrComfortMode: true,
        force: !!(opts && opts.force),
        onComplete: (nextStg) => {
          state.position.set(0, 0, CONFIG.wormholeDistance);
          state.velocity.set(0, 0, 0);
          state.yaw = 0;
          state.pitch = 0;
          if (!state.isXR && camera) {
            camera.fov = 65;
            camera.updateProjectionMatrix();
          }
          if (typeof abortCurrentStageAndStartFresh === 'function') {
            abortCurrentStageAndStartFresh(nextStg || computedNext, {
              launchImmediately: true,
              preserveCampaignScore: true,
              carryOverSessionState: false
            });
          }
        }
      });
    };
  }
} catch (tunnelErr) {
  console.warn('[Wormhole XR] Relativistic 3D wormhole tunnel init warning:', tunnelErr);
}

// =============================================================================
// CUSTOM POST-PROCESSING PIPELINE: BLOOM & REAL-TIME GRAVITATIONAL LENSING
// =============================================================================
let renderTargetA, renderTargetB, sceneRenderTarget;

function initPostProcessing() {
  try {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    let rtType = THREE.UnsignedByteType;
    try {
      const gl = renderer.getContext();
      if (renderer.capabilities.isWebGL2 || gl.getExtension('OES_texture_half_float')) {
        rtType = THREE.HalfFloatType;
      }
    } catch (e) {
      rtType = THREE.UnsignedByteType;
    }

    const rtOptions = {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: rtType
    };

    sceneRenderTarget = new THREE.WebGLRenderTarget(w * dpr, h * dpr, rtOptions);
    renderTargetA = new THREE.WebGLRenderTarget(Math.max(128, w * 0.5), Math.max(128, h * 0.5), rtOptions);
    renderTargetB = new THREE.WebGLRenderTarget(Math.max(128, w * 0.5), Math.max(128, h * 0.5), rtOptions);
  } catch (err) {
    console.warn('[Wormhole XR] Post-processing initialization failed, falling back to direct render:', err);
    state.postProcessingEnabled = false;
  }
}
initPostProcessing();

const postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const quadGeom = new THREE.PlaneGeometry(2, 2);

// 1. High-Pass Luminance Extraction Shader
const highPassShader = {
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uThreshold;
    varying vec2 vUv;

    void main() {
      vec4 texel = texture2D(tDiffuse, vUv);
      float luma = dot(texel.rgb, vec3(0.2126, 0.7152, 0.0722));
      float factor = clamp((luma - uThreshold) / (1.0 - uThreshold), 0.0, 1.0);
      gl_FragColor = vec4(texel.rgb * factor, 1.0);
    }
  `,
  uniforms: {
    tDiffuse: { value: null },
    uThreshold: { value: CONFIG.bloomThreshold }
  }
};
const highPassMaterial = new THREE.ShaderMaterial(highPassShader);
const highPassQuad = new THREE.Mesh(quadGeom, highPassMaterial);

// 2. Separable Blur Shader
const blurShader = {
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform vec2 uDirection;
    uniform vec2 uResolution;
    uniform float uRadius;
    varying vec2 vUv;

    void main() {
      vec2 off = (uDirection * uRadius) / uResolution;
      vec4 sum = vec4(0.0);

      sum += texture2D(tDiffuse, vUv - 4.0 * off) * 0.051;
      sum += texture2D(tDiffuse, vUv - 3.0 * off) * 0.0918;
      sum += texture2D(tDiffuse, vUv - 2.0 * off) * 0.12245;
      sum += texture2D(tDiffuse, vUv - 1.0 * off) * 0.1531;
      sum += texture2D(tDiffuse, vUv)             * 0.1633;
      sum += texture2D(tDiffuse, vUv + 1.0 * off) * 0.1531;
      sum += texture2D(tDiffuse, vUv + 2.0 * off) * 0.12245;
      sum += texture2D(tDiffuse, vUv + 3.0 * off) * 0.0918;
      sum += texture2D(tDiffuse, vUv + 4.0 * off) * 0.051;

      gl_FragColor = sum;
    }
  `,
  uniforms: {
    tDiffuse: { value: null },
    uDirection: { value: new THREE.Vector2(1.0, 0.0) },
    uResolution: { value: new THREE.Vector2(window.innerWidth * 0.5, window.innerHeight * 0.5) },
    uRadius: { value: CONFIG.bloomRadius }
  }
};
const blurMaterial = new THREE.ShaderMaterial(blurShader);
const blurQuad = new THREE.Mesh(quadGeom, blurMaterial);

// 3. Composite Shader: Real-Time Gravitational Lensing + Bloom + Chromatic Aberration
const compositeShader = {
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tScene;
    uniform sampler2D tBloom;
    uniform float uBloomStrength;
    uniform float uChromaticAberration;
    uniform vec2 uWormholeScreenPos;
    uniform float uLensingStrength;
    uniform float uAspect;
    uniform float uIsBehind;

    varying vec2 vUv;

    void main() {
      vec2 uv = vUv;

      // Screen-space UV lensing warp disabled so the wormhole graphic can NEVER deform
      // VR/AR controls, Overclock Cards, HUD elements, or ships (3D Einstein ring lives in wormhole_graphic_0.js).
      vec2 lensedUv = uv;

      vec2 center = vec2(0.5);
      vec2 dir = lensedUv - center;
      float dist = length(dir);

      vec2 redUv   = lensedUv + dir * (uChromaticAberration * dist);
      vec2 greenUv = lensedUv;
      vec2 blueUv  = lensedUv - dir * (uChromaticAberration * dist);

      vec3 sceneColor;
      sceneColor.r = texture2D(tScene, redUv).r;
      sceneColor.g = texture2D(tScene, greenUv).g;
      sceneColor.b = texture2D(tScene, blueUv).b;

      vec3 bloomColor = texture2D(tBloom, lensedUv).rgb * uBloomStrength;
      vec3 finalColor = sceneColor + bloomColor;

      float vignette = smoothstep(1.3, 0.4, dist);
      finalColor *= vignette;

      float scanline = sin(uv.y * 900.0) * 0.018;
      finalColor -= scanline;

      gl_FragColor = vec4(finalColor, 1.0);
    }
  `,
  uniforms: {
    tScene: { value: null },
    tBloom: { value: null },
    uBloomStrength: { value: CONFIG.bloomStrength },
    uChromaticAberration: { value: CONFIG.chromaticAberration },
    uWormholeScreenPos: { value: new THREE.Vector2(0.5, 0.5) },
    uLensingStrength: { value: CONFIG.lensingStrength },
    uAspect: { value: window.innerWidth / window.innerHeight },
    uIsBehind: { value: 0.0 }
  }
};
const compositeMaterial = new THREE.ShaderMaterial(compositeShader);
const compositeQuad = new THREE.Mesh(quadGeom, compositeMaterial);
const postScene = new THREE.Scene();

// =============================================================================
// AUDIO ENGINE (.WAV FILES + WEB AUDIO API SYNTHESIZER FALLBACK)
// =============================================================================
class AudioManager {
  constructor() {
    this.ctx = null;
    this.droneAudio = null;
    this.warpAudio = null;
    this.scanAudio = null;
    this.coilAudio = null;
    this.isInitialized = false;
    this.synthOsc = null;
    this.synthGain = null;
    this.spinAudioEnabled = true;
  }

  init() {
    if (this.isInitialized) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();

      this.droneAudio = new Audio('audio/wormhole_drone.wav');
      this.droneAudio.loop = true;
      this.droneAudio.volume = 0.55;

      this.warpAudio = new Audio('audio/warp_engage.wav');
      this.warpAudio.volume = 0.85;

      this.scanAudio = new Audio('audio/scanner_ping.wav');
      this.scanAudio.volume = 0.7;

      this.coilAudio = new Audio('audio/coil_calibrate.wav');
      this.coilAudio.volume = 0.75;

      this.synthOsc = this.ctx.createOscillator();
      this.synthGain = this.ctx.createGain();
      this.synthOsc.type = 'sine';
      this.synthOsc.frequency.setValueAtTime(55, this.ctx.currentTime);
      this.synthGain.gain.setValueAtTime(0.0, this.ctx.currentTime);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(110, this.ctx.currentTime);

      this.synthOsc.connect(filter);
      filter.connect(this.synthGain);
      this.synthGain.connect(this.ctx.destination);
      this.synthOsc.start();

      this.isInitialized = true;
      if (!CONFIG.audioMuted) {
        this.playDrone();
      }
    } catch (e) {
      console.warn('[Audio] Audio initialization error:', e);
    }
  }

  playDrone() {
    if (this.droneAudio && !CONFIG.audioMuted) {
      this.droneAudio.play().catch(() => {
        if (this.synthGain) this.synthGain.gain.setValueAtTime(0.15, this.ctx.currentTime);
      });
    }
  }

  stopDrone() {
    if (this.droneAudio) this.droneAudio.pause();
    if (this.synthGain && this.ctx) this.synthGain.gain.setValueAtTime(0.0, this.ctx.currentTime);
  }

  setStageDeviceAudio(stageSlug, deviceType) {
    try {
      const droneSrc = `${deviceType}/audio/${stageSlug}/wormhole_drone.wav`;
      const warpSrc = `${deviceType}/audio/${stageSlug}/warp_engage.wav`;
      const scanSrc = `${deviceType}/audio/${stageSlug}/scanner_ping.wav`;
      const coilSrc = `${deviceType}/audio/${stageSlug}/coil_calibrate.wav`;

      const wasPlaying = this.droneAudio && !this.droneAudio.paused;
      if (this.droneAudio) {
        this.droneAudio.src = droneSrc;
        this.droneAudio.load();
        if (wasPlaying && !CONFIG.audioMuted) {
          this.droneAudio.play().catch(() => {});
        }
      }
      if (this.warpAudio) {
        this.warpAudio.src = warpSrc;
        this.warpAudio.load();
      }
      if (this.scanAudio) {
        this.scanAudio.src = scanSrc;
        this.scanAudio.load();
      }
      if (this.spinAudioEnabled) {
        if (this.coilAudio) {
          this.coilAudio.src = coilSrc;
          this.coilAudio.load();
        } else {
          this.coilAudio = new Audio(coilSrc);
          this.coilAudio.volume = 0.75;
        }
      }
    } catch (e) {
      console.warn('[Audio] setStageDeviceAudio error:', e);
    }
  }

  setSpinAudioEnabled(enabled) {
    this.spinAudioEnabled = !!enabled;
    if (!enabled) {
      if (this.coilAudio) {
        try {
          this.coilAudio.pause();
          this.coilAudio.currentTime = 0;
        } catch (e) {}
      }
    } else {
      const devType = currentActiveDeviceType || 'desktop';
      const stageSlug = (STAGE_REGISTRY[currentActiveStage] && STAGE_REGISTRY[currentActiveStage].slug) || 'warp_origin';
      const coilSrc = `${devType}/audio/${stageSlug}/coil_calibrate.wav`;
      if (!this.coilAudio) {
        this.coilAudio = new Audio(coilSrc);
        this.coilAudio.volume = 0.75;
      } else {
        this.coilAudio.src = coilSrc;
        this.coilAudio.load();
      }
    }
  }

  playWarp() {
    if (CONFIG.audioMuted) return;
    if (this.warpAudio) {
      this.warpAudio.currentTime = 0;
      this.warpAudio.play().catch(e => console.warn(e));
    }
  }

  playScan() {
    if (CONFIG.audioMuted) return;
    if (this.scanAudio) {
      this.scanAudio.currentTime = 0;
      this.scanAudio.play().catch(e => console.warn(e));
    }
  }

  playCoil() {
    if (CONFIG.audioMuted || !this.spinAudioEnabled) return;
    if (!this.coilAudio) {
      const devType = currentActiveDeviceType || 'desktop';
      const stageSlug = (STAGE_REGISTRY[currentActiveStage] && STAGE_REGISTRY[currentActiveStage].slug) || 'warp_origin';
      this.coilAudio = new Audio(`${devType}/audio/${stageSlug}/coil_calibrate.wav`);
      this.coilAudio.volume = 0.75;
    }
    if (this.coilAudio) {
      this.coilAudio.currentTime = 0;
      this.coilAudio.play().catch(e => console.warn(e));
    }
  }

  playLaser(weaponType = 'red_laser') {
    if (CONFIG.audioMuted) return;
    if (!this.ctx) {
      this.init();
    }
    if (!this.ctx) return;
    try {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      const now = this.ctx.currentTime;
      if (weaponType === 'tachyon_lance') {
        // Piercing tachyon singularity lance: high resonant sweep
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(1650, now);
        osc.frequency.exponentialRampToValueAtTime(240, now + 0.25);
        gain.gain.setValueAtTime(0.45, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.27);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.27);
      } else if (weaponType === 'blue_laser') {
        // High-energy quantum blue laser: dual resonant sweep with heavy snap
        const osc1 = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc1.type = 'sawtooth';
        osc1.frequency.setValueAtTime(1380, now);
        osc1.frequency.exponentialRampToValueAtTime(130, now + 0.22);
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(690, now);
        osc2.frequency.exponentialRampToValueAtTime(65, now + 0.22);
        gain.gain.setValueAtTime(0.42, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
        osc1.connect(gain);
        osc2.connect(gain);
        gain.connect(this.ctx.destination);
        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + 0.24);
        osc2.stop(now + 0.24);
      } else {
        // Neon Red Laser: punchy sci-fi laser blast frequency drop
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(980, now);
        osc.frequency.exponentialRampToValueAtTime(110, now + 0.16);
        gain.gain.setValueAtTime(0.38, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.18);
      }
    } catch (e) {
      console.warn('[Audio] Laser sound error:', e);
    }
  }

  playOverheatAlert() {
    if (CONFIG.audioMuted) return;
    if (!this.ctx) this.init();
    if (!this.ctx) return;
    try {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(360, now);
      osc.frequency.setValueAtTime(240, now + 0.08);
      gain.gain.setValueAtTime(0.25, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.2);
    } catch (e) {}
  }

  playWeaponSwitch() {
    if (CONFIG.audioMuted) return;
    if (!this.ctx) this.init();
    if (!this.ctx) return;
    try {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(750, now);
      osc.frequency.exponentialRampToValueAtTime(1300, now + 0.09);
      gain.gain.setValueAtTime(0.25, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.1);
    } catch (e) {}
  }

  playHit() {
    if (!state.hasStarted || CONFIG.audioMuted) return;
    if (!this.ctx) this.init();
    if (!this.ctx) return;
    try {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(35, now + 0.22);
      gain.gain.setValueAtTime(0.48, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.24);
    } catch (e) {}
  }

  playExplosion() {
    if (!state.hasStarted || CONFIG.audioMuted) return;
    if (!this.ctx) this.init();
    if (!this.ctx) return;
    try {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(120, now);
      osc.frequency.exponentialRampToValueAtTime(20, now + 0.45);
      gain.gain.setValueAtTime(0.55, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.5);
    } catch (e) {}
  }

  playEnemyLaser() {
    if (!state.hasStarted || CONFIG.audioMuted) return;
    if (!this.ctx) this.init();
    if (!this.ctx) return;
    try {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(700, now);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.14);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.16);
    } catch (e) {}
  }

  playEnemyMissile() {
    if (!state.hasStarted || CONFIG.audioMuted) return;
    if (!this.ctx) this.init();
    if (!this.ctx) return;
    try {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(75, now + 0.38);
      gain.gain.setValueAtTime(0.36, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.4);
    } catch (e) {}
  }

  playObjectiveTone(type = 'click') {
    if (CONFIG.audioMuted) return;
    if (!this.ctx) this.init();
    if (!this.ctx) return;
    try {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      const now = this.ctx.currentTime;
      if (type === 'target_lock') {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, now);
        osc.frequency.setValueAtTime(1760, now + 0.06);
        gain.gain.setValueAtTime(0.3, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.14);
      } else if (type === 'vector_lock') {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(260, now);
        osc.frequency.exponentialRampToValueAtTime(650, now + 0.22);
        gain.gain.setValueAtTime(0.35, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.25);
      } else if (type === 'action_start') {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(380, now);
        osc.frequency.exponentialRampToValueAtTime(760, now + 0.18);
        gain.gain.setValueAtTime(0.28, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.2);
      } else if (type === 'action_complete') {
        [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, now + idx * 0.05);
          gain.gain.setValueAtTime(0.25, now + idx * 0.05);
          gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.05 + 0.28);
          osc.connect(gain);
          gain.connect(this.ctx.destination);
          osc.start(now + idx * 0.05);
          osc.stop(now + idx * 0.05 + 0.28);
        });
      } else {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1100, now);
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.04);
      }
    } catch (e) {}
  }

  updateProximity(distKm) {
    if (!this.droneAudio || CONFIG.audioMuted) return;
    const norm = Math.max(0.0, Math.min(1.0, 1.0 - (distKm / 90000)));
    this.droneAudio.volume = 0.35 + norm * 0.45;
  }
}

const audioMgr = new AudioManager();

// =============================================================================
// WEAPONS ARSENAL & OVERHEAT SYSTEM (STAGE 1 & FUTURE STAGE / MISSION EXTENSIBLE)
// =============================================================================
class WeaponsSystem {
  constructor() {
    this.weapons = {};
    this.activeWeaponId = 'red_laser';
    this.listeners = [];

    // Stage 1 Initial Weapon: Neon Red Laser (Default fallback before database sync)
    this.registerWeapon({
      id: 'red_laser',
      name: 'Neon Red Laser',
      shortName: 'RED LASER',
      icon: '🔴',
      colorHex: 0xff0033,
      cssColor: '#ff0033',
      glowColor: 'rgba(255, 0, 51, 0.55)',
      energyCost: 10,         // Drain % / shot
      canOverheat: true,      // Can overheat
      cooldownDurationSec: 5, // Cool off time
      damagePerHit: 2,        // Damage hits
      bulletSpeed: 550,
      boltLength: 7.5,
      boltRadius: 0.14,
      bulletLifetime: 2.2,
      bulletLightIntensity: 3.5,
      description: 'Directed neon plasma pulse. Standard Stage 1 initial weapon.',
      stageUnlocked: 1,
      isInitialWeapon: true,
      isAcquirable: true,
      acquireEvent: 'default_start',
      acquired: true,
      isAvailable: true
    });

    this.registerWeapon({
      id: 'blue_laser',
      name: 'Cobalt Blue Laser',
      shortName: 'BLUE LASER',
      icon: '🔵',
      colorHex: 0x00d4ff,
      cssColor: '#00d4ff',
      glowColor: 'rgba(0, 212, 255, 0.65)',
      energyCost: 30,
      canOverheat: true,
      cooldownDurationSec: 10,
      damagePerHit: 1,
      bulletSpeed: 700,
      boltLength: 9.0,
      boltRadius: 0.18,
      bulletLifetime: 2.5,
      bulletLightIntensity: 4.5,
      description: 'High-density quantum particle beam.',
      stageUnlocked: 1,
      isInitialWeapon: false,
      isAcquirable: true,
      acquireEvent: 'default_start',
      acquired: true,
      isAvailable: true
    });

    // Universal Shield-Breaker Weapon: Tachyon Lance (available from Stage 1 onward to break enemy shields)
    this.registerWeapon({
      id: 'tachyon_lance',
      name: 'Tachyon Lance',
      shortName: 'TACHYON LANCE',
      icon: '⚡',
      colorHex: 0xffd166,
      cssColor: '#ffd166',
      glowColor: 'rgba(255, 209, 102, 0.65)',
      energyCost: 8,
      canOverheat: true,
      cooldownDurationSec: 3,
      damagePerHit: 3,
      bulletSpeed: 850,
      boltLength: 12.0,
      boltRadius: 0.20,
      bulletLifetime: 2.8,
      bulletLightIntensity: 5.0,
      description: 'Shield-breaker tachyon lance. Only weapon that destroys enemy shields — available across all stages.',
      stageUnlocked: 1,
      isInitialWeapon: false,
      isAcquirable: true,
      acquireEvent: 'default_start',
      acquired: true,
      isAvailable: true
    });

    // Stage 3 Weapon: Quantum Plasma Torpedo
    this.registerWeapon({
      id: 'plasma_torpedo',
      name: 'Quantum Plasma Torpedo',
      shortName: 'PLASMA TORPEDO',
      icon: '💣',
      colorHex: 0xf59e0b,
      cssColor: '#f59e0b',
      glowColor: 'rgba(245, 158, 11, 0.65)',
      energyCost: 6,
      canOverheat: false, // NON-OVERHEATING
      cooldownDurationSec: 0,
      damagePerHit: 5,
      bulletSpeed: 680,
      boltLength: 14.0,
      boltRadius: 0.28,
      bulletLifetime: 3.0,
      bulletLightIntensity: 6.0,
      description: 'Heavy matter/antimatter explosive ordinance. Non-overheating heavy weapon.',
      stageUnlocked: 3,
      isInitialWeapon: false,
      isAcquirable: true,
      acquireEvent: 'singularity_core_probe',
      acquired: false,
      isAvailable: false
    });

    // Stage 4 Initial Weapon: Quantum Phaser Cannon
    this.registerWeapon({
      id: 'quantum_phaser',
      name: 'Quantum Phaser Cannon',
      shortName: 'QUANTUM PHASER',
      icon: '✨',
      colorHex: 0x10b981,
      cssColor: '#10b981',
      glowColor: 'rgba(16, 185, 129, 0.65)',
      energyCost: 4.9,
      canOverheat: true,
      cooldownDurationSec: 2.94,
      damagePerHit: 4,
      bulletSpeed: 950,
      boltLength: 10.0,
      boltRadius: 0.20,
      bulletLifetime: 2.6,
      bulletLightIntensity: 5.0,
      description: 'Multi-phase singularity beam emitter. Initial weapon for Stage 4 deep core.',
      stageUnlocked: 4,
      isInitialWeapon: true,
      isAcquirable: true,
      acquireEvent: 'deep_core_breakthrough',
      acquired: false,
      isAvailable: false
    });

    // Stage 5 Initial Weapon: Quantum Disruptor
    this.registerWeapon({
      id: 'quantum_disruptor',
      name: 'Quantum Disruptor',
      shortName: 'QUANTUM DISRUPTOR',
      icon: '⚡',
      colorHex: 0xff00aa,
      cssColor: '#ff00aa',
      glowColor: 'rgba(255, 0, 170, 0.65)',
      energyCost: 5,
      canOverheat: true,
      cooldownDurationSec: 3,
      damagePerHit: 5,
      bulletSpeed: 1050,
      boltLength: 11.0,
      boltRadius: 0.22,
      bulletLifetime: 2.8,
      bulletLightIntensity: 5.5,
      description: 'Heavy antimatter pulse array for Stage 5 hull destruction after Tachyon Lance breaks shields.',
      stageUnlocked: 5,
      isInitialWeapon: true,
      isAcquirable: true,
      acquireEvent: 'default_start',
      acquired: false,
      isAvailable: false
    });
  }

  registerWeapon(config) {
    const id = config.id;
    this.weapons[id] = {
      id: id,
      name: config.name || id,
      shortName: config.shortName || config.name || id,
      icon: config.icon || '🔫',
      colorHex: config.colorHex !== undefined ? config.colorHex : 0x00f0ff,
      cssColor: config.cssColor || '#00f0ff',
      glowColor: config.glowColor || 'rgba(0, 240, 255, 0.4)',
      energyCost: config.energyCost !== undefined ? parseFloat(config.energyCost) : 10,
      canOverheat: config.canOverheat !== undefined ? Boolean(config.canOverheat) : true,
      cooldownDurationSec: config.cooldownDurationSec !== undefined ? parseFloat(config.cooldownDurationSec) : 5,
      damagePerHit: config.damagePerHit !== undefined ? parseInt(config.damagePerHit) : (config.damage || 1),
      bulletSpeed: config.bulletSpeed || 600,
      boltLength: config.boltLength || 8,
      boltRadius: config.boltRadius || 0.15,
      bulletLifetime: config.bulletLifetime || 2.2,
      bulletLightIntensity: config.bulletLightIntensity || 3.5,
      description: config.description || '',
      stageUnlocked: config.stageUnlocked || 1,
      isInitialWeapon: Boolean(config.isInitialWeapon),
      isAcquirable: config.isAcquirable !== undefined ? Boolean(config.isAcquirable) : true,
      acquireEvent: config.acquireEvent || 'default_start',
      acquired: config.acquired !== undefined ? Boolean(config.acquired) : true,
      isAvailable: config.isAvailable !== undefined ? Boolean(config.isAvailable) : true,
      rechargeRate: config.rechargeRate || 35,

      // Live runtime state
      energy: 100, // 100%
      isOverheated: false,
      overheatRemainingMs: 0
    };
    this.notify();
    return this.weapons[id];
  }

  unlockWeapon(id) {
    if (this.weapons[id]) {
      this.weapons[id].isAvailable = true;
      this.weapons[id].acquired = true;
      this.notify();
    }
  }

  acquireWeapon(id) {
    this.unlockWeapon(id);
  }

  resetForMission(targetStage = 1) {
    const lvl = parseInt(targetStage) || 1;
    let initialId = null;
    for (const id in this.weapons) {
      const w = this.weapons[id];
      if (!w) continue;
      w.energy = 100;
      w.isOverheated = false;
      w.overheatRemainingMs = 0;

      const wStage = parseInt(w.stageUnlocked) || 1;
      const isTachyonShieldBreaker = (id === 'tachyon_lance');
      const unlockedAtStage = isTachyonShieldBreaker || (wStage < lvl) || (wStage === lvl && (w.isInitialWeapon || w.acquireEvent === 'default_start'));
      w.acquired = unlockedAtStage;
      w.isAvailable = unlockedAtStage;

      if (wStage === lvl && w.isInitialWeapon && unlockedAtStage) {
        initialId = w.id;
      }
      if (lvl === 2 && isTachyonShieldBreaker && !initialId) {
        initialId = w.id;
      }
    }
    this.activeWeaponId = initialId || (this.weapons['red_laser'] ? 'red_laser' : Object.keys(this.weapons)[0]);
    this.updateCrosshairWeaponRing();
    this.notify();
    if (typeof renderWeaponWheel === 'function') {
      renderWeaponWheel();
    }
  }

  equipWeapon(id) {
    if (this.weapons[id]) {
      this.weapons[id].acquired = true;
      this.weapons[id].isAvailable = true;
    }
    return this.selectWeapon(id);
  }

  selectWeapon(id) {
    if (state.isPaused && typeof isWeaponWheelOpen === 'function' && !isWeaponWheelOpen()) {
      return false;
    }
    const target = this.weapons[id];
    if (!target) {
      console.warn(`[WeaponsSystem] Weapon ${id} not found.`);
      return false;
    }
    if (!target.isAvailable || !target.acquired) {
      showToast(`🔒 ${target.name.toUpperCase()} LOCKED: COMPLETE EVENT [${target.acquireEvent || 'STAGE'}] TO UNLOCK`);
      return false;
    }
    this.activeWeaponId = id;
    if (audioMgr && audioMgr.playWeaponSwitch) {
      audioMgr.playWeaponSwitch();
    }
    this.updateCrosshairWeaponRing();
    this.notify();
    return true;
  }

  cycleWeapon() {
    if (state.isPaused && typeof isWeaponWheelOpen === 'function' && !isWeaponWheelOpen()) {
      return false;
    }
    const available = Object.values(this.weapons).filter(w => w.isAvailable && w.acquired);
    if (available.length <= 1) return false;
    const idx = available.findIndex(w => w.id === this.activeWeaponId);
    const nextIdx = (idx + 1) % available.length;
    return this.selectWeapon(available[nextIdx].id);
  }

  getActiveWeapon() {
    return this.weapons[this.activeWeaponId] || this.weapons['red_laser'] || Object.values(this.weapons)[0];
  }

  canFire() {
    if (state.isPaused) return false;
    const w = this.getActiveWeapon();
    if (!w) return false;
    if (w.isOverheated) {
      return false;
    }
    if (!w.canOverheat && w.energy < w.energyCost) {
      return false; // Non-overheating weapon requires enough charge for shot drain
    }
    return true;
  }

  consumeEnergyOnFire() {
    const w = this.getActiveWeapon();
    if (!w) return false;

    // Deduct percentage (drain % per shot from database)
    w.energy = Math.max(0, w.energy - w.energyCost);

    // If reaches 0% and weapon CAN overheat, overheat and disable until cool off
    if (w.canOverheat) {
      if (w.energy <= 0) {
        w.energy = 0;
        w.isOverheated = true;
        w.overheatRemainingMs = w.cooldownDurationSec * 1000;
        if (audioMgr && audioMgr.playOverheatAlert) {
          audioMgr.playOverheatAlert();
        }
      }
    } else {
      // Weapon CANNOT overheat (e.g. Plasma Torpedo)
      w.isOverheated = false;
      w.overheatRemainingMs = 0;
    }
    this.notify();
    return true;
  }

  update(delta) {
    if (state.isPaused) return; // Simulation paused: cooldown timers hold
    let changed = false;
    for (const id in this.weapons) {
      const w = this.weapons[id];
      if (w.isOverheated) {
        w.overheatRemainingMs -= delta * 1000;
        if (w.overheatRemainingMs <= 0) {
          w.overheatRemainingMs = 0;
          w.isOverheated = false;
          w.energy = 100; // Cooled off and restored to 100%
          changed = true;
        } else {
          changed = true;
        }
      } else if (!w.canOverheat && w.energy < 100) {
        // Continuous energy regeneration for non-overheating weapons
        w.energy = Math.min(100, w.energy + (delta * (w.rechargeRate || 35)));
        changed = true;
      }
    }
    if (changed) {
      this.notify();
    }
  }

  notify() {
    this.updateHUD();
    this.updateWeaponsTabUI();
    for (const cb of this.listeners) {
      try { cb(this); } catch(e) { console.error(e); }
    }
  }

  updateHUD() {
    const active = this.getActiveWeapon();
    if (!active) return;

    // 1. Update Joystick Knob Icon & Glow
    const knob = document.getElementById('touch-stick-knob');
    if (knob) {
      if (active.isOverheated) {
        knob.textContent = '🔥';
        knob.style.boxShadow = '0 0 18px #ef476f';
      } else {
        knob.textContent = active.icon;
        knob.style.boxShadow = `0 0 14px ${active.cssColor}`;
      }
    }

    // 2. Update HUD Weapon Pill
    const pill = document.getElementById('hud-weapon-indicator');
    const iconEl = document.getElementById('hud-wpn-icon');
    const nameEl = document.getElementById('hud-wpn-name');
    const energyEl = document.getElementById('hud-wpn-energy-text');
    const meterFillEl = document.getElementById('hud-wpn-meter-fill');

    if (pill) {
      pill.classList.toggle('is-overheated', active.isOverheated);
      if (iconEl) iconEl.textContent = active.isOverheated ? '🔥' : active.icon;
      if (nameEl) nameEl.textContent = active.shortName;
      if (energyEl) {
        if (active.isOverheated) {
          const remSec = (active.overheatRemainingMs / 1000).toFixed(1);
          energyEl.textContent = `${remSec}s`;
          energyEl.style.color = '#ff85a1';
        } else {
          energyEl.textContent = `${Math.round(active.energy)}%`;
          energyEl.style.color = 'var(--cyan-neon)';
        }
      }
      if (meterFillEl) {
        meterFillEl.className = 'hud-wpn-meter-fill';
        if (active.isOverheated) {
          meterFillEl.classList.add('overheated');
          const coolFraction = 1.0 - (active.overheatRemainingMs / (active.cooldownDurationSec * 1000));
          meterFillEl.style.width = `${Math.round(Math.max(0, Math.min(100, coolFraction * 100)))}%`;
        } else {
          meterFillEl.classList.add(active.id === 'blue_laser' ? 'blue' : (active.id === 'tachyon_lance' ? 'tachyon' : 'red'));
          meterFillEl.style.width = `${Math.round(Math.max(0, Math.min(100, active.energy)))}%`;
        }
      }
    }

    // 3. Update Outside Ring of Crosshair to Selected Weapon Color
    this.updateCrosshairWeaponRing();
  }

  updateCrosshairWeaponRing() {
    const active = this.getActiveWeapon();
    const vectorRing = document.getElementById('vector-alignment-ring');
    if (!vectorRing || !active) return;

    const ringColor = active.cssColor || '#00f0ff';
    const glowColor = active.glowColor || ringColor;

    vectorRing.style.setProperty('--weapon-ring-color', ringColor);
    vectorRing.style.setProperty('--weapon-ring-glow', glowColor);

    // Update weapon-specific CSS class on outside crosshair ring
    vectorRing.classList.remove('wpn-ring-red_laser', 'wpn-ring-blue_laser', 'wpn-ring-tachyon_lance');
    vectorRing.classList.add(`wpn-ring-${active.id}`);

    // If not actively locked to wormhole vector, apply weapon color & glow directly
    if (!vectorRing.classList.contains('locked')) {
      vectorRing.style.borderColor = ringColor;
      vectorRing.style.boxShadow = `0 0 12px ${glowColor}, inset 0 0 6px ${glowColor}`;
    }
  }

  updateWeaponsTabUI() {
    const active = this.getActiveWeapon();
    if (!active) return;
    const curStage = (typeof currentActiveStage !== 'undefined') ? currentActiveStage : 1;

    // Active weapon telemetry box
    const activeTitle = document.getElementById('wpn-active-title');
    const activeBadgeStatus = document.getElementById('wpn-active-badge-status');
    const activeEnergyVal = document.getElementById('wpn-active-energy-val');
    const activeEnergyBar = document.getElementById('wpn-active-energy-bar');
    const activeCooldownText = document.getElementById('wpn-active-cooldown-text');
    const activeCooldownTimer = document.getElementById('wpn-active-cooldown-timer');
    const activeDesc = document.getElementById('wpn-active-desc');

    if (activeTitle) activeTitle.textContent = `${active.icon} ${active.name.toUpperCase()}`;
    if (activeDesc) activeDesc.textContent = active.description;

    if (active.isOverheated) {
      const remSec = (active.overheatRemainingMs / 1000).toFixed(1);
      if (activeBadgeStatus) {
        activeBadgeStatus.textContent = 'OVERHEATED';
        activeBadgeStatus.style.color = '#ff85a1';
      }
      if (activeEnergyVal) {
        activeEnergyVal.textContent = `0% [COOLING: ${remSec}s]`;
        activeEnergyVal.style.color = '#ff85a1';
      }
      if (activeEnergyBar) {
        activeEnergyBar.className = 'wpn-energy-bar-fill overheated';
        const coolFraction = 1.0 - (active.overheatRemainingMs / (active.cooldownDurationSec * 1000));
        activeEnergyBar.style.width = `${Math.round(Math.max(0, Math.min(100, coolFraction * 100)))}%`;
      }
      if (activeCooldownText) activeCooldownText.style.display = 'flex';
      if (activeCooldownTimer) activeCooldownTimer.textContent = `COOLING OFF: ${remSec}s`;
    } else {
      if (activeBadgeStatus) {
        activeBadgeStatus.textContent = active.energy === 100 ? 'READY' : 'CHARGING';
        activeBadgeStatus.style.color = 'var(--accent-green)';
      }
      if (activeEnergyVal) {
        activeEnergyVal.textContent = `${Math.round(active.energy)}%`;
        activeEnergyVal.style.color = 'var(--cyan-neon)';
      }
      if (activeEnergyBar) {
        activeEnergyBar.className = `wpn-energy-bar-fill ${active.id === 'blue_laser' ? 'blue-laser' : (active.id === 'tachyon_lance' ? 'tachyon-lance' : 'red-laser')}`;
        activeEnergyBar.style.width = `${Math.round(Math.max(0, Math.min(100, active.energy)))}%`;
      }
      if (activeCooldownText) activeCooldownText.style.display = 'none';
    }

    // Per-weapon card updates
    const arsenalBox = document.querySelector('#tab-pane-weapons .drawer-controls-box:nth-of-type(2)');

    for (const id in this.weapons) {
      const w = this.weapons[id];
      let card = document.getElementById(`card-wpn-${id}`);
      const isEquipped = (this.activeWeaponId === id);

      if (!card && arsenalBox) {
        card = document.createElement('div');
        card.className = `weapon-card ${isEquipped ? 'active-equipped' : ''}`;
        card.id = `card-wpn-${id}`;
        card.dataset.weaponId = id;
        card.innerHTML = `
          <div class="wpn-header-row">
            <span class="wpn-title">${w.icon} ${w.name.toUpperCase()}</span>
            <span class="wpn-badge" id="badge-wpn-${id}">STANDBY</span>
          </div>
          <div class="wpn-specs-grid">
            <div class="wpn-spec-item">
              <span>Drain / Shot:</span>
              <span class="wpn-spec-val" style="color:${w.cssColor};">-${w.energyCost}%</span>
            </div>
            <div class="wpn-spec-item">
              <span>Overheat Cool-off:</span>
              <span class="wpn-spec-val">${w.canOverheat ? `${w.cooldownDurationSec.toFixed(1)}s` : 'NONE'}</span>
            </div>
            <div class="wpn-spec-item">
              <span>Damage Hits:</span>
              <span class="wpn-spec-val" style="color:#06d6a0;">${w.damagePerHit || 1} HITS</span>
            </div>
            <div class="wpn-spec-item">
              <span>Beam Speed:</span>
              <span class="wpn-spec-val">${w.bulletSpeed} KM/S</span>
            </div>
          </div>
          <div class="wpn-energy-bar-wrap">
            <div class="wpn-energy-bar-fill" id="bar-wpn-${id}" style="width: ${w.energy}%; background-color: ${w.cssColor};"></div>
          </div>
          <div class="wpn-cooldown-text" id="cd-text-${id}" style="display:none;">
            <span>OVERHEATED (0%)</span>
            <span id="cd-val-${id}">${w.cooldownDurationSec.toFixed(1)}s</span>
          </div>
          <div style="display:flex; justify-content:space-between; align-items:center; margin-top:5px;">
            <span id="status-wpn-${id}" class="obj-status" style="color:${isEquipped ? 'var(--accent-green)' : 'var(--cyan-neon)'}; font-size:0.64rem;">READY (${w.energy}%)</span>
            <button type="button" class="btn-action wpn-select-btn" id="btn-select-${id}">EQUIP ${w.shortName}</button>
          </div>
        `;
        arsenalBox.appendChild(card);
        const newBtn = card.querySelector(`#btn-select-${id}`);
        if (newBtn) {
          newBtn.addEventListener('click', () => {
            weaponsSystem.selectWeapon(id);
          });
        }
      }

      if (card) {
        card.classList.toggle('active-equipped', isEquipped);
        card.classList.toggle('is-overheated', w.isOverheated);
        card.classList.toggle('weapon-locked', !w.isAvailable || !w.acquired);

        // Update specs grid with live values
        const specsGrid = card.querySelector('.wpn-specs-grid');
        if (specsGrid) {
          specsGrid.innerHTML = `
            <div class="wpn-spec-item">
              <span>Drain / Shot:</span>
              <span class="wpn-spec-val" style="color:${w.cssColor};">-${w.energyCost}%</span>
            </div>
            <div class="wpn-spec-item">
              <span>Overheat Cool-off:</span>
              <span class="wpn-spec-val">${w.canOverheat ? `${w.cooldownDurationSec.toFixed(1)}s` : 'NONE (NO OVERHEAT)'}</span>
            </div>
            <div class="wpn-spec-item">
              <span>Damage Hits:</span>
              <span class="wpn-spec-val" style="color:#06d6a0;">${w.damagePerHit || 1} HITS</span>
            </div>
            <div class="wpn-spec-item">
              <span>Beam Speed:</span>
              <span class="wpn-spec-val">${w.bulletSpeed} KM/S</span>
            </div>
          `;
        }

        const titleEl = card.querySelector('.wpn-title');
        if (titleEl) {
          const initTag = (w.isInitialWeapon && w.stageUnlocked === curStage) ? ' <small style="color:var(--accent-gold); font-size:0.65rem;">[INITIAL]</small>' : '';
          titleEl.innerHTML = `${w.icon} ${w.name.toUpperCase()}${initTag}`;
        }
      }

      const badge = document.getElementById(`badge-wpn-${id}`);
      const bar = document.getElementById(`bar-wpn-${id}`);
      const cdText = document.getElementById(`cd-text-${id}`);
      const cdVal = document.getElementById(`cd-val-${id}`);
      const status = document.getElementById(`status-wpn-${id}`);
      const btn = document.getElementById(`btn-select-${id}`);

      if (badge) {
        if (!w.isAvailable || !w.acquired) {
          badge.className = 'wpn-badge';
          badge.style.color = '#888';
          badge.style.borderColor = '#555';
          badge.textContent = w.acquireEvent && w.acquireEvent !== 'default_start' ? `EVENT: ${w.acquireEvent.toUpperCase()}` : 'LOCKED';
        } else if (w.isOverheated) {
          badge.className = 'wpn-badge overheated';
          badge.textContent = 'OVERHEATED';
          badge.style.color = '';
          badge.style.borderColor = '';
        } else if (isEquipped) {
          badge.className = 'wpn-badge equipped';
          badge.textContent = (w.isInitialWeapon && w.stageUnlocked === curStage) ? 'INITIAL &bull; EQUIPPED' : 'EQUIPPED';
          badge.style.color = '';
          badge.style.borderColor = '';
        } else if (w.isInitialWeapon && w.stageUnlocked === curStage) {
          badge.className = 'wpn-badge';
          badge.style.color = 'var(--accent-gold)';
          badge.style.borderColor = 'var(--accent-gold)';
          badge.textContent = 'INITIAL WEAPON';
        } else {
          badge.className = 'wpn-badge';
          badge.textContent = 'STANDBY';
          badge.style.color = '';
          badge.style.borderColor = '';
        }
      }
      if (bar) {
        if (w.isOverheated) {
          bar.className = 'wpn-energy-bar-fill overheated';
          const coolFraction = 1.0 - (w.overheatRemainingMs / (w.cooldownDurationSec * 1000));
          bar.style.width = `${Math.round(Math.max(0, Math.min(100, coolFraction * 100)))}%`;
        } else {
          bar.className = 'wpn-energy-bar-fill';
          bar.style.backgroundColor = w.cssColor;
          bar.style.boxShadow = `0 0 8px ${w.glowColor}`;
          bar.style.width = `${w.energy}%`;
        }
      }
      if (cdText && cdVal) {
        if (w.isOverheated) {
          cdText.style.display = 'flex';
          cdVal.textContent = `${(w.overheatRemainingMs / 1000).toFixed(1)}s`;
        } else {
          cdText.style.display = 'none';
        }
      }
      if (status) {
        if (!w.isAvailable || !w.acquired) {
          status.textContent = `LOCKED (${w.acquireEvent || 'STAGE EVENT'})`;
          status.style.color = '#888';
        } else if (w.isOverheated) {
          status.textContent = `OVERHEATED (COOLING: ${(w.overheatRemainingMs / 1000).toFixed(1)}s)`;
          status.style.color = '#ff85a1';
        } else {
          status.textContent = `READY (${Math.round(w.energy)}%) &bull; DMG: ${w.damagePerHit || 1}`;
          status.style.color = isEquipped ? 'var(--accent-green)' : 'var(--cyan-neon)';
        }
      }
      if (btn) {
        if (!w.isAvailable || !w.acquired) {
          btn.textContent = 'LOCKED';
          btn.disabled = true;
          btn.style.opacity = '0.5';
        } else if (isEquipped) {
          btn.textContent = 'EQUIPPED';
          btn.disabled = true;
          btn.style.opacity = '0.85';
        } else {
          btn.textContent = `EQUIP ${w.shortName}`;
          btn.disabled = false;
          btn.style.opacity = '1.0';
        }
      }
    }
  }
}

const weaponsSystem = new WeaponsSystem();
weaponsSystem.updateCrosshairWeaponRing();

function updateWeaponsTabUI() {
  if (weaponsSystem && typeof weaponsSystem.updateWeaponsTabUI === 'function') {
    weaponsSystem.updateWeaponsTabUI();
  }
}

// =============================================================================
// GAME MANAGER DATABASE LIVE SYNCHRONIZATION SYSTEM
// Checks and integrates all Admin Console Game Manager values:
// - Weapons (Initial weapon, acquirable & events, drain %/shot, can overheat, cool-off time, damage hits, bullet speed)
// - Stages (Level, name, theme, events within level, end level event, description, par score)
// - Enemies (Hits to destroy, piercing weapon needed, armor strength, force fields, speed, damage, score, threat level)
// =============================================================================
let lastGameManagerData = null;
let isGameManagerSyncing = false;

function hexToRgbaString(hex, alpha = 0.65) {
  if (!hex) return `rgba(0, 240, 255, ${alpha})`;
  let clean = hex.replace('#', '');
  if (clean.length === 3) {
    clean = clean.split('').map(c => c + c).join('');
  }
  const r = parseInt(clean.substring(0, 2), 16) || 0;
  const g = parseInt(clean.substring(2, 4), 16) || 240;
  const b = parseInt(clean.substring(4, 6), 16) || 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

const DEFAULT_STAGE_POWERUPS = [
  { id: 1, powerup_id: 'health_pack_s1', powerup_name: 'Sub-Space Nanite Repair Kit', powerup_type: 'health', icon: '💖', model_3d_type: 'capsule', model_3d_url: '', color_hex: '#00ff88', scale: 1.0, length: 2.5, height: 2.5, depth: 2.5, circumference: 6.0, stage_level: 1, device_type: 'all', trigger_events: 'Asteroid Debris Belt, Anomaly Alpha Spike', drop_on_enemy_kill: 1, drop_chance_pct: 10, enemy_id: 'void_recon_drone', boost_percentage: 25, is_enabled: 1 },
  { id: 2, powerup_id: 'shield_cell_s1', powerup_name: 'Deflector Shield Overcharger', powerup_type: 'shield', icon: '🛡️', model_3d_type: 'octahedron', model_3d_url: '', color_hex: '#00f0ff', scale: 1.0, length: 2.5, height: 2.5, depth: 2.5, circumference: 6.0, stage_level: 1, device_type: 'all', trigger_events: 'Nav-Beacon Calibration, Plasma Surge Alert', drop_on_enemy_kill: 1, drop_chance_pct: 10, enemy_id: 'all', boost_percentage: 30, is_enabled: 1 },
  { id: 3, powerup_id: 'health_pack_s2', powerup_name: 'Tachyon Infused Hull Matrix', powerup_type: 'health', icon: '💚', model_3d_type: 'dodecahedron', model_3d_url: '', color_hex: '#10b981', scale: 1.0, length: 2.5, height: 2.5, depth: 2.5, circumference: 6.0, stage_level: 2, device_type: 'all', trigger_events: 'Tachyon Flux Distortions, Interceptor Ambush Wave', drop_on_enemy_kill: 1, drop_chance_pct: 10, enemy_id: 'all', boost_percentage: 35, is_enabled: 1 },
  { id: 4, powerup_id: 'shield_cell_s2', powerup_name: 'Ion Shield Harmonizer', powerup_type: 'shield', icon: '🔰', model_3d_type: 'torus', model_3d_url: '', color_hex: '#38bdf8', scale: 1.0, length: 2.8, height: 2.8, depth: 2.8, circumference: 7.0, stage_level: 2, device_type: 'all', trigger_events: 'Ion Cloud Interference, Wormhole Coil Resonance Alert', drop_on_enemy_kill: 1, drop_chance_pct: 10, enemy_id: 'all', boost_percentage: 40, is_enabled: 1 },
  { id: 5, powerup_id: 'health_pack_s3', powerup_name: 'Graviton Integrity Restorer', powerup_type: 'health', icon: '🧪', model_3d_type: 'icosahedron', model_3d_url: '', color_hex: '#a855f7', scale: 1.0, length: 2.5, height: 2.5, depth: 2.5, circumference: 6.0, stage_level: 3, device_type: 'all', trigger_events: 'Gravitational Tidal Waves, Core Guardian Awakening', drop_on_enemy_kill: 1, drop_chance_pct: 10, enemy_id: 'all', boost_percentage: 45, is_enabled: 1 },
  { id: 6, powerup_id: 'shield_cell_s3', powerup_name: 'Singularity Void Barrier', powerup_type: 'shield', icon: '🔷', model_3d_type: 'sphere', model_3d_url: '', color_hex: '#6366f1', scale: 1.0, length: 3.0, height: 3.0, depth: 3.0, circumference: 7.5, stage_level: 3, device_type: 'all', trigger_events: 'Singularity Probe Deployment, Heavy Antimatter Eruptions', drop_on_enemy_kill: 1, drop_chance_pct: 10, enemy_id: 'all', boost_percentage: 50, is_enabled: 1 },
  { id: 7, powerup_id: 'health_pack_s4', powerup_name: 'Quantum Regenerative Core', powerup_type: 'health', icon: '💖', model_3d_type: 'icosahedron', model_3d_url: '', color_hex: '#ec4899', scale: 1.1, length: 2.8, height: 2.8, depth: 2.8, circumference: 7.0, stage_level: 4, device_type: 'all', trigger_events: 'Phase-Shift Anomalies, Quantum Dreadnought Confrontation', drop_on_enemy_kill: 1, drop_chance_pct: 10, enemy_id: 'all', boost_percentage: 50, is_enabled: 1 },
  { id: 8, powerup_id: 'shield_cell_s4', powerup_name: 'Omni-Phase Deflector Matrix', powerup_type: 'shield', icon: '🛡️', model_3d_type: 'octahedron', model_3d_url: '', color_hex: '#00f0ff', scale: 1.2, length: 3.2, height: 3.2, depth: 3.2, circumference: 8.0, stage_level: 4, device_type: 'all', trigger_events: 'Multi-Dimensional Phasing, Antimatter Vortex', drop_on_enemy_kill: 1, drop_chance_pct: 10, enemy_id: 'all', boost_percentage: 60, is_enabled: 1 },
  { id: 9, powerup_id: 'health_pack_s5', powerup_name: 'Overlord Singularity Repair Core', powerup_type: 'health', icon: '💖', model_3d_type: 'icosahedron', model_3d_url: '', color_hex: '#10b981', scale: 1.2, length: 3.0, height: 3.0, depth: 3.0, circumference: 7.5, stage_level: 5, device_type: 'all', trigger_events: 'Final Boss Appears, Titan Core Overcharge', drop_on_enemy_kill: 1, drop_chance_pct: 10, enemy_id: 'all', boost_percentage: 55, is_enabled: 1 },
  { id: 10, powerup_id: 'shield_cell_s5', powerup_name: 'Overlord Aegis Shield Matrix', powerup_type: 'shield', icon: '🛡️', model_3d_type: 'octahedron', model_3d_url: '', color_hex: '#00f0ff', scale: 1.2, length: 3.2, height: 3.2, depth: 3.2, circumference: 8.0, stage_level: 5, device_type: 'all', trigger_events: 'Final Boss Appears, Dreadnought Gravitational Wave', drop_on_enemy_kill: 1, drop_chance_pct: 10, enemy_id: 'all', boost_percentage: 65, is_enabled: 1 },
  { id: 11, powerup_id: 'health_pack_s6', powerup_name: 'Nebula Nanite Hull Cell', powerup_type: 'health', icon: '💚', model_3d_type: 'icosahedron', model_3d_url: '', color_hex: '#10b981', scale: 1.1, length: 2.8, height: 2.8, depth: 2.8, circumference: 7.0, stage_level: 6, device_type: 'all', trigger_events: 'Plasma Storm Discharge', drop_on_enemy_kill: 1, drop_chance_pct: 10, enemy_id: 'all', boost_percentage: 50, is_enabled: 1 },
  { id: 12, powerup_id: 'shield_cell_s6', powerup_name: 'Nebula Ion Shield Cell', powerup_type: 'shield', icon: '🛡️', model_3d_type: 'octahedron', model_3d_url: '', color_hex: '#00f0ff', scale: 1.2, length: 3.0, height: 3.0, depth: 3.0, circumference: 7.5, stage_level: 6, device_type: 'all', trigger_events: 'Ion Cloud Density Spike', drop_on_enemy_kill: 1, drop_chance_pct: 10, enemy_id: 'all', boost_percentage: 55, is_enabled: 1 }
];

async function fetchGameManagerDatabaseValues(stageLevel = null, deviceType = null) {
  const dev = deviceType || currentActiveDeviceType || 'desktop';
  const timestamp = Date.now();
  const queryParam = (stageLevel ? `&stage_level=${stageLevel}` : '') + (dev ? `&device_type=${dev}` : '') + `&_t=${timestamp}`;

  // 1. First attempt: Query primary individual endpoints in parallel (guaranteed on live server)
  try {
    const ctrl = new AbortController();
    const tid = setTimeout(() => ctrl.abort(), 2800);
    const baseW = `https://api.calmchessgames.com/admin/wormhole_device_api.php?action=get_game_weapons&_t=${timestamp}`;
    const baseS = `https://api.calmchessgames.com/admin/wormhole_device_api.php?action=get_game_stages&_t=${timestamp}`;
    const baseE = `https://api.calmchessgames.com/admin/wormhole_device_api.php?action=get_game_enemies${queryParam}`;
    const baseP = `https://api.calmchessgames.com/admin/wormhole_device_api.php?action=get_game_powerups${queryParam}`;
    const baseEnv = `https://api.calmchessgames.com/admin/wormhole_device_api.php?action=get_game_environments${queryParam}`;

    const [rW, rS, rE, rP, rEnv] = await Promise.all([
      fetch(baseW, { cache: 'no-cache', signal: ctrl.signal }).then(r => r.json()).catch(() => null),
      fetch(baseS, { cache: 'no-cache', signal: ctrl.signal }).then(r => r.json()).catch(() => null),
      fetch(baseE, { cache: 'no-cache', signal: ctrl.signal }).then(r => r.json()).catch(() => null),
      fetch(baseP, { cache: 'no-cache', signal: ctrl.signal }).then(r => r.json()).catch(() => null),
      fetch(baseEnv, { cache: 'no-cache', signal: ctrl.signal }).then(r => r.json()).catch(() => null)
    ]);
    clearTimeout(tid);

    if (
      (rW && Array.isArray(rW.weapons)) ||
      (rS && Array.isArray(rS.stages)) ||
      (rE && Array.isArray(rE.enemies)) ||
      (rP && Array.isArray(rP.powerups)) ||
      (rEnv && (Array.isArray(rEnv.environments) || Array.isArray(rEnv.data)))
    ) {
      const wList = (rW && Array.isArray(rW.weapons)) ? rW.weapons : [];
      const sList = (rS && Array.isArray(rS.stages)) ? rS.stages : [];
      const eList = (rE && Array.isArray(rE.enemies)) ? rE.enemies : [];
      const pList = (rP && Array.isArray(rP.powerups)) ? rP.powerups : [];
      const envList = (rEnv && Array.isArray(rEnv.environments)) ? rEnv.environments : ((rEnv && Array.isArray(rEnv.data)) ? rEnv.data : []);
      console.log(`[GameManagerSync] Fetched ${wList.length} weapons, ${sList.length} stages, ${eList.length} threats, ${pList.length} powerups, ${envList.length} environments for [${dev.toUpperCase()}]`);
      return {
        success: true,
        weapons: wList,
        stages: sList,
        enemies: eList,
        powerups: pList,
        environments: envList
      };
    }
  } catch (errIndiv) {
    console.warn('[GameManagerSync] Parallel individual query failed:', errIndiv);
  }

  // 2. Secondary attempt: Unified get_game_manager endpoint
  try {
    const ctrl = new AbortController();
    const tid = setTimeout(() => ctrl.abort(), 2000);
    const res = await fetch(`https://api.calmchessgames.com/admin/wormhole_device_api.php?action=get_game_manager${queryParam}`, {
      headers: { 'Accept': 'application/json' },
      cache: 'no-cache',
      signal: ctrl.signal
    });
    clearTimeout(tid);
    if (res && res.ok) {
      const json = await res.json().catch(() => null);
      if (json && json.success && (json.weapons || json.stages || json.enemies || json.powerups)) {
        console.log(`[GameManagerSync] Fetched Game Manager database records via unified endpoint for [${dev.toUpperCase()}]`);
        return json;
      }
    }
  } catch (e) {}

  return null;
}

function applyGameManagerValues(data, stageLevel = 1, deviceType = null) {
  if (!data) return false;
  lastGameManagerData = data;
  const currentStage = parseInt(stageLevel || currentActiveStage) || 1;
  if (currentStage !== currentActiveStage) return false;
  const currentDev = (deviceType || currentActiveDeviceType || 'desktop').toLowerCase();

  console.log(`[GameManagerSync] 🔄 Analyzing & integrating Game Manager database values for Stage ${currentStage} on [${currentDev.toUpperCase()}]...`);

  // ---------------------------------------------------------------------------
  // 1. INTEGRATE WEAPONS (INITIAL WEAPON, ACQUIRABLE & EVENT, DRAIN %/SHOT, CAN OVERHEAT, COOL OFF TIME, DAMAGE HITS)
  // ---------------------------------------------------------------------------
  let initialWeaponForStage = null;
  const dbWeapons = Array.isArray(data.weapons) ? data.weapons : [];
  const modInitWpnId =
    (activeStageModule && activeStageModule.stageConfig && activeStageModule.stageConfig.weapons && activeStageModule.stageConfig.weapons.initial && activeStageModule.stageConfig.weapons.initial.id) ||
    (activeStageModule && activeStageModule.default && activeStageModule.default.stageConfig && activeStageModule.default.stageConfig.weapons && activeStageModule.default.stageConfig.weapons.initial && activeStageModule.default.stageConfig.weapons.initial.id) ||
    null;

  if (dbWeapons.length > 0 && weaponsSystem) {
    const seenWeaponIds = new Set();
    for (const rawW of dbWeapons) {
      const wid = rawW.weapon_id;
      if (!wid) continue;
      seenWeaponIds.add(wid);

      const weaponEnabled = (rawW.is_enabled === undefined || rawW.is_enabled === null || parseInt(rawW.is_enabled) !== 0);
      if (!weaponEnabled) {
        if (weaponsSystem.weapons[wid]) {
          weaponsSystem.weapons[wid].isEnabled = false;
          weaponsSystem.weapons[wid].isAvailable = false;
          weaponsSystem.weapons[wid].acquired = false;
        }
        continue;
      }

      const rawStageParsed = parseInt(rawW.stage_level);
      const wStage = (!isNaN(rawStageParsed) && rawW.stage_level !== undefined && rawW.stage_level !== null && rawW.stage_level !== '') ? rawStageParsed : 1;
      const isInit = (rawW.is_initial_weapon == 1 || rawW.is_initial_weapon === true || rawW.is_initial_weapon === '1') || (wid === modInitWpnId && (wStage === currentStage || wStage === 0));
      const isAcq = (rawW.is_acquirable == 1 || rawW.is_acquirable === true || rawW.is_acquirable === '1' || rawW.is_acquirable === undefined);
      const acqEvent = rawW.acquire_event || 'default_start';
      const drainPct = (rawW.energy_drain_pct !== undefined && rawW.energy_drain_pct !== null && rawW.energy_drain_pct !== '' && !isNaN(parseFloat(rawW.energy_drain_pct))) ? parseFloat(rawW.energy_drain_pct) : 10.0;
      const canHeat = (rawW.can_overheat == 1 || rawW.can_overheat === true || rawW.can_overheat === '1' || rawW.can_overheat === undefined);
      const coolSec = (rawW.cooldown_seconds !== undefined && rawW.cooldown_seconds !== null && rawW.cooldown_seconds !== '' && !isNaN(parseFloat(rawW.cooldown_seconds))) ? parseFloat(rawW.cooldown_seconds) : 5.0;
      const dmgHits = parseInt(rawW.damage_per_hit) || 1;
      const bSpeed = parseInt(rawW.bullet_speed) || 600;
      const rawSfx = (rawW.special_fx !== undefined && rawW.special_fx !== null) ? String(rawW.special_fx).trim() : '';
      const wSpecialFx = rawSfx || 'none';
      const wSpecialFxFile = (wSpecialFx === 'none') ? '' : ((rawW.special_fx_file !== undefined && rawW.special_fx_file !== null) ? String(rawW.special_fx_file).trim() : '');
      const wSpecialFxType = (wSpecialFx === 'none') ? 'none' : ((rawW.special_fx_type !== undefined && rawW.special_fx_type !== null && String(rawW.special_fx_type).trim() !== '') ? String(rawW.special_fx_type).trim() : 'overlay');

      // Color computation
      const rawHex = rawW.color_hex || '#00f0ff';
      const parsedHex = parseInt(rawHex.replace('#', '0x'), 16) || 0x00f0ff;
      const glowRgba = hexToRgbaString(rawHex, 0.65);

      // Determine acquisition & availability for current stage level
      let isAcquired = false;
      let isAvailable = false;

      if (isInit && (wStage === currentStage || wStage === 0)) {
        // Initial weapon for current (or universal Stage 0) is immediately acquired and available
        isAcquired = true;
        isAvailable = true;
        initialWeaponForStage = wid;
      } else if (wStage === 0 || wStage < currentStage) {
        // Universal (Stage 0) or earlier-stage weapons remain available
        isAcquired = true;
        isAvailable = true;
      } else if (wStage === currentStage && acqEvent === 'default_start' && isAcq) {
        // Default start weapons for current stage are available
        isAcquired = true;
        isAvailable = true;
      } else if (state.unlockedEvents && state.unlockedEvents[acqEvent]) {
        // Event already triggered in gameplay
        isAcquired = true;
        isAvailable = true;
      } else {
        // Future/extensible or event-locked weapon
        isAcquired = false;
        isAvailable = false;
      }

      // Track acquirable event trigger
      if (acqEvent && acqEvent !== 'default_start') {
        if (!state.acquirableEvents) state.acquirableEvents = {};
        state.acquirableEvents[acqEvent] = wid;
      }

      if (weaponsSystem.weapons[wid]) {
        // Update existing weapon with live database values
        const existing = weaponsSystem.weapons[wid];
        existing.name = rawW.weapon_name || existing.name;
        existing.shortName = (rawW.weapon_name || existing.shortName || wid).toUpperCase();
        existing.icon = rawW.icon || existing.icon;
        existing.colorHex = parsedHex;
        existing.cssColor = rawHex;
        existing.glowColor = glowRgba;
        existing.energyCost = drainPct;                   // DRAIN % / SHOT
        existing.canOverheat = canHeat;                   // CAN OVERHEAT
        existing.cooldownDurationSec = coolSec;           // COOL OFF TIME
        existing.damagePerHit = dmgHits;                  // DAMAGE HITS FOR WEAPONS
        existing.bulletSpeed = bSpeed;
        existing.stageUnlocked = wStage;
        existing.isInitialWeapon = isInit;                // INITIAL WEAPON
        existing.isAcquirable = isAcq;                    // ACQUIRABLE
        existing.acquireEvent = acqEvent;                 // EVENT
        existing.specialFx = wSpecialFx;
        existing.specialFxFile = wSpecialFxFile;
        existing.specialFxType = wSpecialFxType;
        existing.isEnabled = true;
        existing.description = rawW.description || existing.description;
        if (wid === 'tachyon_lance') {
          existing.isAvailable = true;
          existing.acquired = true;
          if (existing.energyCost > 12) existing.energyCost = 8;
          if (existing.cooldownDurationSec > 5) existing.cooldownDurationSec = 3;
        } else {
          existing.isAvailable = isAvailable;
          existing.acquired = isAcquired;
          if (wid === 'quantum_phaser') {
            if (existing.energyCost > 4.9) existing.energyCost = 4.9;
            if (existing.cooldownDurationSec > 2.94) existing.cooldownDurationSec = 2.94;
          }
          if (wid === 'quantum_disruptor') {
            if (existing.energyCost > 5) existing.energyCost = 5;
            if (existing.cooldownDurationSec > 3) existing.cooldownDurationSec = 3;
          }
        }
      } else {
        // Register new weapon from database
        weaponsSystem.registerWeapon({
          id: wid,
          name: rawW.weapon_name || wid,
          shortName: (rawW.weapon_name || wid).toUpperCase(),
          icon: rawW.icon || '⚡',
          colorHex: parsedHex,
          cssColor: rawHex,
          glowColor: glowRgba,
          energyCost: drainPct,                           // DRAIN % / SHOT
          canOverheat: canHeat,                           // CAN OVERHEAT
          cooldownDurationSec: coolSec,                   // COOL OFF TIME
          damagePerHit: dmgHits,                          // DAMAGE HITS FOR WEAPONS
          bulletSpeed: bSpeed,
          stageUnlocked: wStage,
          isInitialWeapon: isInit,                        // INITIAL WEAPON
          isAcquirable: isAcq,                            // ACQUIRABLE
          acquireEvent: acqEvent,                         // EVENT
          specialFx: wSpecialFx,
          specialFxFile: wSpecialFxFile,
          specialFxType: wSpecialFxType,
          isEnabled: true,
          description: rawW.description || '',
          acquired: isAcquired,
          isAvailable: isAvailable
        });
      }
    }

    // Ensure higher-stage weapons not present in DB rows are also re-locked on earlier stages,
    // while keeping Tachyon Lance unlocked across all stages (required to destroy enemy shields).
    for (const w of Object.values(weaponsSystem.weapons)) {
      if (!w) continue;
      if (w.id === 'tachyon_lance') {
        w.acquired = true;
        w.isAvailable = true;
        continue;
      }
      if (seenWeaponIds.has(w.id)) continue;
      const wStage = parseInt(w.stageUnlocked) || 1;
      if (wStage > currentStage) {
        w.acquired = false;
        w.isAvailable = false;
      }
    }

    // Auto-equip the initial weapon for this stage!
    if (initialWeaponForStage && weaponsSystem.weapons[initialWeaponForStage]) {
      console.log(`[GameManagerSync] 🎯 Equipped Stage ${currentStage} initial weapon from database: ${initialWeaponForStage}`);
      weaponsSystem.equipWeapon(initialWeaponForStage);
    } else if (modInitWpnId && weaponsSystem.weapons[modInitWpnId]) {
      weaponsSystem.equipWeapon(modInitWpnId);
    } else {
      // Fallback: equip first available weapon for this stage
      const stageWpns = Object.values(weaponsSystem.weapons).filter(w => w.stageUnlocked === currentStage && w.isAvailable && w.acquired);
      if (stageWpns.length > 0) {
        weaponsSystem.equipWeapon(stageWpns[0].id);
      }
    }

    // Refresh UI
    weaponsSystem.updateCrosshairWeaponRing();
    weaponsSystem.notify();
    if (typeof renderWeaponWheel === 'function') {
      renderWeaponWheel();
    }
  }

  // ---------------------------------------------------------------------------
  // 2. INTEGRATE STAGES (STAGE LEVEL, NAME, THEME, EVENTS WITHIN LEVEL, END LEVEL EVENT, PAR SCORE, DESCRIPTION)
  // ---------------------------------------------------------------------------
  const dbStages = Array.isArray(data.stages) ? data.stages : [];
  if (dbStages.length > 0) {
    for (const s of dbStages) {
      const lvl = parseInt(s.stage_level) || 1;
      if (!STAGE_REGISTRY[lvl]) {
        STAGE_REGISTRY[lvl] = {
          level: lvl,
          name: s.stage_name,
          slug: s.stage_name.toLowerCase().replace(/[^a-z0-9_]/g, '_')
        };
      }
      STAGE_REGISTRY[lvl].name = s.stage_name;
      STAGE_REGISTRY[lvl].theme = s.environment_theme;
      STAGE_REGISTRY[lvl].eventsWithin = s.events_within_level;
      STAGE_REGISTRY[lvl].endLevelEvent = s.end_level_event;
      STAGE_REGISTRY[lvl].description = s.description;
      STAGE_REGISTRY[lvl].parScore = parseInt(s.par_score) || 5000;
      STAGE_REGISTRY[lvl].cockpit_overlay_asset = s.cockpit_overlay_asset || STAGE_REGISTRY[lvl].cockpit_overlay_asset || '';
      const sKillsParsed = parseInt(s.required_enemy_kills);
      if (!isNaN(sKillsParsed)) STAGE_REGISTRY[lvl].requiredEnemyKills = Math.max(0, sKillsParsed);
      const sDistParsed = parseInt(s.warp_target_distance);
      if (!isNaN(sDistParsed)) {
        const minDistForStage = (lvl === 5) ? 10000 : 1000;
        STAGE_REGISTRY[lvl].warpTargetDistance = Math.max(minDistForStage, sDistParsed);
      }
      // Always enforce the dynamic 10-wave randomized schedule across all stages (1-5 enemies W1-W9, 10 enemies W10, 2-6s intervals; Stage 6 W4 front / W5 behind 2s apart).
      // Preserve live randomized waves rather than overwriting them with stale static DB wave rows.
      STAGE_REGISTRY[lvl].totalWaves = STAGE_TOTAL_WAVES;
      if (!Array.isArray(STAGE_REGISTRY[lvl].waves) || STAGE_REGISTRY[lvl].waves.length !== STAGE_TOTAL_WAVES) {
        STAGE_REGISTRY[lvl].waves = generateRandomStageWaves(lvl);
      }
      if (s.required_waves !== undefined && s.required_waves !== null && s.required_waves !== '') {
        const rwParsed = parseInt(s.required_waves, 10);
        if (!isNaN(rwParsed)) STAGE_REGISTRY[lvl].requiredWaves = Math.min(STAGE_TOTAL_WAVES, Math.max(0, rwParsed));
      }
    }

    const currentStageRecord = dbStages.find(s => parseInt(s.stage_level) === currentStage);
    if (currentStageRecord) {
      if (currentStageRecord.mission_objectives) {
        let briefingText = String(currentStageRecord.mission_objectives);
        if (currentStage === 5) {
          briefingText = briefingText.replace(/<\s*5,?000\s*KM/gi, '< 10,000 KM');
        }
        state.stageMissionBriefing = briefingText;
      }
      if (currentStageRecord.required_enemy_kills !== undefined && currentStageRecord.required_enemy_kills !== null && currentStageRecord.required_enemy_kills !== '') {
        const parsedKills = parseInt(currentStageRecord.required_enemy_kills);
        if (!isNaN(parsedKills)) {
          state.stageRequiredKills = Math.max(0, parsedKills);
        }
      }
      if (currentStageRecord.warp_target_distance !== undefined && currentStageRecord.warp_target_distance !== null && currentStageRecord.warp_target_distance !== '') {
        const parsedDist = parseInt(currentStageRecord.warp_target_distance);
        if (!isNaN(parsedDist)) {
          const minDistForStage = (currentStage === 5) ? 10000 : 1000;
          state.stageTargetDistance = Math.max(minDistForStage, parsedDist);
        }
      }
      const regCurrent = STAGE_REGISTRY[currentStage];
      if (regCurrent) {
        if (!Array.isArray(state.stageWaves) || state.stageWaves.length !== STAGE_TOTAL_WAVES) {
          regenerateStageWavesForPlay(currentStage);
        }
        state.totalWaves = STAGE_TOTAL_WAVES;
        if (regCurrent.requiredWaves !== undefined) {
          state.stageRequiredWaves = Math.min(STAGE_TOTAL_WAVES, Math.max(0, regCurrent.requiredWaves));
        }
      }
      if (currentStage === 5 && Array.isArray(state.activeStageObjectives)) {
        state.activeStageObjectives = state.activeStageObjectives.map(o => {
          if (!o) return o;
          const isDistObj = o.id === 'distance' || o.key === 'distance' || o.type === 'distance';
          const nextObj = { ...o };
          if (isDistObj) {
            nextObj.target = Math.max(10000, Number(o.target) || 10000);
          }
          if (typeof nextObj.title === 'string') nextObj.title = nextObj.title.replace(/<\s*5,?000\s*KM/gi, '< 10,000 KM');
          if (typeof nextObj.description === 'string') nextObj.description = nextObj.description.replace(/<\s*5,?000\s*KM/gi, '< 10,000 KM');
          if (typeof nextObj.desc === 'string') nextObj.desc = nextObj.desc.replace(/<\s*5,?000\s*KM/gi, '< 10,000 KM');
          return nextObj;
        });
      }
      if (currentStageRecord.cockpit_overlay_asset !== undefined && currentStageRecord.cockpit_overlay_asset !== null) {
        window.activeStageConfig = window.activeStageConfig || {};
        window.activeStageConfig.cockpit_overlay_asset = currentStageRecord.cockpit_overlay_asset;
        if (currentStageRecord.cockpit_overlay_asset && typeof ensureCockpitOverlayMounted === 'function') {
          ensureCockpitOverlayMounted((ovMesh) => {
            if (pendingCarryoverSessionForNextOverlay && ovMesh) {
              applyPendingWormholeCarryoverDecals(ovMesh);
            }
          });
        }
      }

      // Update HUD status & subtitle
      const hudStatus = document.getElementById('hud-status');
      if (hudStatus) {
        hudStatus.textContent = `STAGE ${currentStage}: ${currentStageRecord.stage_name.toUpperCase()}`;
      }
      const splashSub = document.querySelector('.splash-game-sub');
      if (splashSub) {
        splashSub.textContent = `STAGE ${currentStage}: ${currentStageRecord.stage_name.toUpperCase()}`;
      }

      // Update in-game events & dynamic stage objectives
      updateMissionObjectivesUI(currentStageRecord);
      if (typeof renderStageObjectivesUI === 'function') {
        renderStageObjectivesUI();
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 3. INTEGRATE ENEMIES & THREAT REGISTRY (SEPARATED VALUES FOR CURRENT DEVICE)
  // ---------------------------------------------------------------------------
  const dbEnemies = Array.isArray(data.enemies) ? data.enemies : [];
  if (dbEnemies.length > 0) {
    const isEnemyEnabled = (e) => (e && (e.is_enabled === undefined || e.is_enabled === null || parseInt(e.is_enabled) !== 0));
    const stageEnemies = dbEnemies.filter(e => {
      if (!isEnemyEnabled(e)) return false;
      const matchStage = parseInt(e.stage_level) === currentStage;
      const enemyDev = (e.device_type || 'all').toLowerCase();
      const matchDevice = (enemyDev === 'all' || enemyDev === currentDev || !e.device_type);
      return matchStage && matchDevice;
    });

    const chosenSource = stageEnemies.length > 0
      ? stageEnemies
      : dbEnemies.filter(e => isEnemyEnabled(e) && parseInt(e.stage_level) === currentStage);
    const dedupEnemyMap = new Map();
    for (const e of chosenSource) {
      const eKey = e.enemy_id || String(e.id || '');
      const eDev = (e.device_type || 'all').toLowerCase();
      const prev = dedupEnemyMap.get(eKey);
      if (!prev) {
        dedupEnemyMap.set(eKey, e);
      } else {
        const prevDev = (prev.device_type || 'all').toLowerCase();
        if (eDev === currentDev && prevDev !== currentDev) {
          dedupEnemyMap.set(eKey, e);
        }
      }
    }
    const chosenEnemies = Array.from(dedupEnemyMap.values());

    if (chosenEnemies.length > 0) {
      const stageHasSeparateProceduralPool = Boolean(
        (activeStageModule && activeStageModule.stageConfig && activeStageModule.stageConfig.proceduralEnemyPoolConfig && activeStageModule.stageConfig.proceduralEnemyPoolConfig.separatePool) ||
        (currentStageObjectPool && currentStageObjectPool.hasSeparateProceduralEnemyPool)
      );
      if (stageHasSeparateProceduralPool && activeStageModule && activeStageModule.stageConfig && Array.isArray(activeStageModule.stageConfig.enemies) && activeStageModule.stageConfig.enemies.length > 0) {
        const procEnemies = activeStageModule.stageConfig.enemies.map(pe => ({
          ...pe,
          model_3d_url: '',
          custom_from_db: true
        }));
        window.activeStageEnemies = procEnemies;
        window.activeStageEnemiesStageLevel = currentStage;
        state.stageEnemies = window.activeStageEnemies;
        console.log(`[GameManagerSync] Preserving ${procEnemies.length} dedicated procedural enemy profiles for Stage ${currentStage} on [${currentDev.toUpperCase()}] (skipping stale DB GLB overwrite).`);
        updateTacticalEnemiesUI(window.activeStageEnemies);
      } else {
      const parseNumOrDefault = (val, def) => (val !== undefined && val !== null && val !== '' && !isNaN(Number(val))) ? Number(val) : def;
      window.activeStageEnemies = chosenEnemies.map(e => {
      let wpns = [];
      if (e.weapons && Array.isArray(e.weapons) && e.weapons.length > 0) {
        wpns = e.weapons;
      } else if (e.weapons_json) {
        try {
          const dec = typeof e.weapons_json === 'string' ? JSON.parse(e.weapons_json) : e.weapons_json;
          if (Array.isArray(dec) && dec.length > 0) wpns = dec;
        } catch (err) {}
      }
      const frSec = parseNumOrDefault(e.fire_rate_seconds, 2.0);
      const frMs = parseInt(e.fire_rate_ms) || (e.fire_interval_ms ? parseInt(e.fire_interval_ms) : Math.round(frSec * 1000));
      const frTimes = parseFloat(e.fire_rate_times_per_sec) || parseFloat((1000 / Math.max(20, frMs)).toFixed(3));

      const resolveWeaponFx = (wObj) => {
        const rawWfx = (wObj && wObj.special_fx !== undefined && wObj.special_fx !== null) ? String(wObj.special_fx).trim() : '';
        const rawEfx = (e.weapon_special_fx !== undefined && e.weapon_special_fx !== null) ? String(e.weapon_special_fx).trim() : '';
        if (rawWfx === 'none' || (!rawWfx && rawEfx === 'none')) {
          return { special_fx: 'none', special_fx_file: '', special_fx_type: 'none' };
        }
        const finalFx = rawWfx || rawEfx || 'cockpit_overlay_decals';
        const rawWFile = (wObj && wObj.special_fx_file !== undefined && wObj.special_fx_file !== null) ? String(wObj.special_fx_file).trim() : '';
        const rawEFile = (e.weapon_special_fx_file !== undefined && e.weapon_special_fx_file !== null) ? String(e.weapon_special_fx_file).trim() : '';
        const finalFile = rawWFile || rawEFile || 'scene_images/screen_decals_spider_web_overlay_4.glb';
        const rawWType = (wObj && wObj.special_fx_type !== undefined && wObj.special_fx_type !== null) ? String(wObj.special_fx_type).trim() : '';
        const rawEType = (e.weapon_special_fx_type !== undefined && e.weapon_special_fx_type !== null) ? String(e.weapon_special_fx_type).trim() : '';
        const finalType = rawWType || rawEType || 'overlay';
        return { special_fx: finalFx, special_fx_file: finalFile, special_fx_type: finalType };
      };

      if (wpns.length === 0) {
        const fx = resolveWeaponFx(null);
        wpns = [{
          name: e.weapon_name || 'Plasma Pulse',
          type: (e.weapon_name && (e.weapon_name.toLowerCase().includes('missile') || e.weapon_name.toLowerCase().includes('torpedo'))) ? 'missile' : 'beam',
          mount: 'dual_wingtip',
          model_url: '',
          model_type: '',
          fire_point_x: 0.0,
          fire_point_y: -0.15,
          fire_point_z: 1.5,
          scale: parseNumOrDefault(e.weapon_scale, 1.0),
          scale_x: parseNumOrDefault(e.weapon_scale_x, 1.0),
          scale_y: parseNumOrDefault(e.weapon_scale_y, 1.0),
          scale_z: parseNumOrDefault(e.weapon_scale_z, 1.0),
          size_x: parseNumOrDefault(e.weapon_size_x, 1.0),
          size_y: parseNumOrDefault(e.weapon_size_y, 1.0),
          size_z: parseNumOrDefault(e.weapon_size_z, 1.0),
          fire_rate_times_per_sec: frTimes,
          fire_interval_ms: frMs,
          fire_rate_seconds: frSec,
          damage: parseNumOrDefault(e.weapon_damage, 5),
          speed: parseInt(e.weapon_speed || 450),
          color: e.weapon_color || '#ff0055',
          special_fx: fx.special_fx,
          special_fx_file: fx.special_fx_file,
          special_fx_type: fx.special_fx_type,
          is_enabled: 1
        }];
      } else {
        wpns = wpns.map(w => {
          const wSec = parseNumOrDefault(w.fire_rate_seconds, frSec || 2.0);
          const wMs = parseInt(w.fire_interval_ms || w.fire_rate_ms) || Math.round(wSec * 1000);
          const wTimes = parseFloat(w.fire_rate_times_per_sec) || parseFloat((1000 / Math.max(20, wMs)).toFixed(3));
          const fx = resolveWeaponFx(w);
          return {
            ...w,
            name: w.name || e.weapon_name || 'Plasma Pulse',
            type: w.type || 'beam',
            mount: w.mount || 'dual_wingtip',
            model_url: w.model_url || '',
            model_type: w.model_type || '',
            fire_point_x: parseNumOrDefault(w.fire_point_x, 0.0),
            fire_point_y: parseNumOrDefault(w.fire_point_y, -0.15),
            fire_point_z: parseNumOrDefault(w.fire_point_z, 1.5),
            scale: parseNumOrDefault(w.scale, parseNumOrDefault(e.weapon_scale, 1.0)),
            scale_x: parseNumOrDefault(w.scale_x, parseNumOrDefault(e.weapon_scale_x, 1.0)),
            scale_y: parseNumOrDefault(w.scale_y, parseNumOrDefault(e.weapon_scale_y, 1.0)),
            scale_z: parseNumOrDefault(w.scale_z, parseNumOrDefault(e.weapon_scale_z, 1.0)),
            size_x: parseNumOrDefault(w.size_x, parseNumOrDefault(e.weapon_size_x, 1.0)),
            size_y: parseNumOrDefault(w.size_y, parseNumOrDefault(e.weapon_size_y, 1.0)),
            size_z: parseNumOrDefault(w.size_z, parseNumOrDefault(e.weapon_size_z, 1.0)),
            fire_rate_times_per_sec: wTimes,
            fire_interval_ms: wMs,
            fire_rate_seconds: parseFloat((wMs / 1000).toFixed(3)),
            damage: parseNumOrDefault(w.damage, parseNumOrDefault(e.weapon_damage, 5)),
            speed: parseNumOrDefault(w.speed, parseNumOrDefault(e.weapon_speed, 450)),
            color: w.color || e.weapon_color || '#ff0055',
            special_fx: fx.special_fx,
            special_fx_file: fx.special_fx_file,
            special_fx_type: fx.special_fx_type,
            is_enabled: (w.is_enabled !== undefined) ? parseInt(w.is_enabled) : 1
          };
        });
      }

      const isMobileDbProfile = isMobileBalanceProfile(currentDev);
      const rawDbHits = parseNumOrDefault(e.hits_to_destroy ?? e.hits, 2);
      const rawDbShield = parseNumOrDefault(e.shield_capacity_hits ?? e.shield, 0);
      const normalizedDbHits = isMobileDbProfile ? 1 : Math.max(1, parseInt(rawDbHits, 10) || 1);
      const normalizedDbShield = isMobileDbProfile ? Math.min(1, Math.max(0, parseInt(rawDbShield, 10) || 0)) : Math.max(0, parseInt(rawDbShield, 10) || 0);

      return {
        ...e,
        hits: normalizedDbHits,
        hits_to_destroy: normalizedDbHits,
        shield: normalizedDbShield,
        shield_capacity_hits: normalizedDbShield,
        weapons: wpns,
        weapons_json: JSON.stringify(wpns),
        fire_rate_ms: frMs,
        fire_rate_times_per_sec: frTimes,
        fire_rate_seconds: frSec,
        custom_from_db: true
      };
      });
      window.activeStageEnemiesStageLevel = currentStage;
      state.stageEnemies = window.activeStageEnemies;

      // Retain 3D model cache to prevent repeated re-downloads during routine level sync

      // Hot-update already spawned enemies on screen if their threat profile graphic asset changed
      if (typeof active3DEnemies !== 'undefined' && Array.isArray(active3DEnemies) && active3DEnemies.length > 0) {
        for (const ae of active3DEnemies) {
          if (!ae || !ae.mesh) continue;
          if (ae.mesh.userData && (ae.mesh.userData.fromProceduralEnemyPool || ae.mesh.userData.isProceduralEnemyGraphic)) continue;
          const matchingCfg = window.activeStageEnemies.find(e => (e.enemy_id === ae.enemyId || e.id === ae.enemyId));
          if (matchingCfg && matchingCfg.model_3d_url) {
            const normUrl = normalizeAssetUrl(matchingCfg.model_3d_url);
            if (ae.currentModelUrl !== normUrl) {
              ae.currentModelUrl = normUrl;
              load3DAssetModel(normUrl, (newModel) => {
                if (!ae.mesh) return;
                if (ae.mesh.userData && ae.mesh.userData.loadedAsset) {
                  ae.mesh.remove(ae.mesh.userData.loadedAsset);
                  try { disposeMeshHierarchy(ae.mesh.userData.loadedAsset); } catch (e) {}
                }
                // Strip all existing procedural placeholders, hulls, toruses, wireframes, and rings so ONLY the 3D model is visible
                for (let ci = ae.mesh.children.length - 1; ci >= 0; ci--) {
                  const c = ae.mesh.children[ci];
                  if (c && !c.isLight && c !== newModel) {
                    ae.mesh.remove(c);
                    try { disposeMeshHierarchy(c); } catch (e) {}
                  }
                }
                ae.mesh.userData.spinRing = null;

                const box = new THREE.Box3().setFromObject(newModel);
                const center = new THREE.Vector3();
                box.getCenter(center);
                newModel.position.sub(center);

                // Requirement: Ensure custom 3D model asset maintains its front-facing orientation (+Z is forward, pointing at player):
                // All custom 3D GLB models natively have +Z forward with 0 rad rotation (un-rotated)
                const targetRotY = getCustomModelRotationY(matchingCfg.model_3d_url || matchingCfg.id);
                newModel.rotation.y = targetRotY;
                newModel.userData.targetRotY = targetRotY;
                ae.mesh.userData.modelUrl = normUrl;

                const size = new THREE.Vector3();
                box.getSize(size);
                const maxDim = Math.max(size.x, size.y, size.z, 0.001);
                const uScale = parseFloat(matchingCfg.scale || 1.0) || 1.0;
                const uLen = parseFloat(matchingCfg.length || 3.0) || 3.0;
                const autoScale = (uLen * uScale) / maxDim;
                newModel.scale.set(autoScale, autoScale, autoScale);

                newModel.traverse((child) => {
                  if (child.isMesh) {
                    child.castShadow = true;
                    child.receiveShadow = true;
                    if (child.material) {
                      const mats = Array.isArray(child.material) ? child.material : [child.material];
                      mats.forEach(m => {
                        if (m) {
                          m.wireframe = false;
                          m.needsUpdate = true;
                        }
                      });
                    }
                  } else if (child.isLine || child.isLineSegments) {
                    child.visible = false;
                  }
                });

                ae.mesh.add(newModel);
                ae.mesh.userData.loadedAsset = newModel;
              });
            }
          }
        }
      }

      console.log(`[GameManagerSync] ✅ Verified ${window.activeStageEnemies.length} threat enemy profiles from database for Stage ${currentStage} on device [${currentDev.toUpperCase()}]`);
      updateTacticalEnemiesUI(window.activeStageEnemies);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 4. INTEGRATE POWER UPS (HEALTH & SHIELD BOOSTS, MULTI-EVENTS, ENEMY DROPS)
  // ---------------------------------------------------------------------------
  const dbPowerups = Array.isArray(data.powerups) ? data.powerups : [];
  const rawList = dbPowerups.length > 0 ? dbPowerups : (typeof DEFAULT_STAGE_POWERUPS !== 'undefined' ? DEFAULT_STAGE_POWERUPS : []);
  if (rawList.length > 0) {
    const parsePNum = (val, def) => (val !== undefined && val !== null && val !== '' && !isNaN(Number(val))) ? Number(val) : def;
    const filteredPowerups = rawList.filter(p => {
      const pStage = parseInt(p.stage_level) || 0;
      const matchStage = (pStage === 0 || pStage === currentStage);
      const pDev = (p.device_type || 'all').toLowerCase();
      const matchDevice = (pDev === 'all' || pDev === currentDev || !p.device_type);
      const isEnabled = (p.is_enabled === undefined || p.is_enabled === null || parseInt(p.is_enabled) !== 0)
        && (p.is_active === undefined || p.is_active === null || parseInt(p.is_active) !== 0);
      return matchStage && matchDevice && isEnabled;
    });

    const dedupPowerupMap = new Map();
    for (const p of filteredPowerups) {
      const key = p.powerup_id || String(p.id || '');
      const pDev = (p.device_type || 'all').toLowerCase();
      const prev = dedupPowerupMap.get(key);
      if (!prev) {
        dedupPowerupMap.set(key, p);
      } else {
        const prevDev = (prev.device_type || 'all').toLowerCase();
        if (pDev === currentDev && prevDev !== currentDev) {
          dedupPowerupMap.set(key, p);
        }
      }
    }

    const stagePowerups = Array.from(dedupPowerupMap.values()).map(p => {
      const boostVal = (p.boost_percentage !== undefined && p.boost_percentage !== null && p.boost_percentage !== '')
        ? parseFloat(p.boost_percentage)
        : ((p.boost_pct !== undefined && p.boost_pct !== null && p.boost_pct !== '') ? parseFloat(p.boost_pct) : 25);
      const isDualRestore = (p.restore_both == 1 || p.restore_both === true || p.restore_both === '1' || p.restoreBoth == 1) ? 1 : 0;
      return {
        ...p,
        powerup_id: p.powerup_id || p.id,
        powerup_name: p.powerup_name || p.name || 'Power Up',
        restore_both: isDualRestore,
        boost_percentage: !isNaN(boostVal) ? boostVal : 25,
        boost_pct: !isNaN(boostVal) ? boostVal : 25,
        enemy_id: p.enemy_id || p.drop_enemy_type || 'all',
        drop_enemy_type: p.drop_enemy_type || p.enemy_id || 'all',
        drop_on_enemy_kill: (p.drop_on_enemy_kill == 1 || p.drop_on_enemy_kill === true || p.drop_on_enemy_kill === '1') ? 1 : 0,
        drop_chance_pct: parsePNum(p.drop_chance_pct, 10),
        model_3d_type: p.model_3d_type || ((p.powerup_type || '').toLowerCase() === 'shield' ? 'octahedron' : 'capsule'),
        model_3d_url: p.model_3d_url || '',
        scale: parsePNum(p.scale, 1.0),
        length: parsePNum(p.length, 2.5),
        height: parsePNum(p.height, 2.5),
        depth: parsePNum(p.depth, 2.5),
        circumference: parsePNum(p.circumference, 6.0),
        custom_from_db: true
      };
    });

    window.activeStagePowerups = stagePowerups;
    window.activeStagePowerupsStageLevel = currentStage;
    state.stagePowerups = window.activeStagePowerups;
    console.log(`[GameManagerSync] 🔋 Integrated ${window.activeStagePowerups.length} active powerups for Stage ${currentStage} on [${currentDev.toUpperCase()}]`);
  }

  // ---------------------------------------------------------------------------
  // 5. INTEGRATE ENVIRONMENT & COSMIC ASSETS (CUSTOM IMAGES, WORMHOLE GEOMETRY, SHADERS, QUICK XR EFFECTS)
  // ---------------------------------------------------------------------------
  const dbEnvironments = Array.isArray(data.environments) ? data.environments : [];
  if (dbEnvironments.length > 0) {
    const enabledEnvs = dbEnvironments.filter(e => e && (e.is_enabled === undefined || e.is_enabled === null || parseInt(e.is_enabled) !== 0));
    const envDev = (e) => (e.device_type || 'all').toLowerCase();
    const envStage = (e) => {
      const parsed = parseInt(e.stage_level);
      return isNaN(parsed) ? 0 : parsed;
    };
    const activeEnv =
      enabledEnvs.find(e => envStage(e) === currentStage && envDev(e) === currentDev) ||
      enabledEnvs.find(e => envStage(e) === currentStage && envDev(e) === 'all') ||
      enabledEnvs.find(e => envStage(e) === 0 && envDev(e) === currentDev) ||
      enabledEnvs.find(e => envStage(e) === 0 && envDev(e) === 'all') ||
      enabledEnvs.find(e => envStage(e) === currentStage);

    if (activeEnv) {
      window.activeEnvironmentConfig = { ...activeEnv, custom_from_db: true };
      window.activeEnvironmentStageLevel = currentStage;
      console.log(`[GameManagerSync] 🪐 Integrating active environment config '${activeEnv.env_name || activeEnv.env_id}' for Stage ${currentStage}...`);

      const parseEnvFloat = (v, def) => (v !== undefined && v !== null && v !== '' && !isNaN(parseFloat(v))) ? parseFloat(v) : def;
      const envScale = Math.max(0.1, Math.min(10.0, parseEnvFloat(activeEnv.scale, 1.0)));
      const horizonRad = Math.max(1.0, Math.min(100.0, parseEnvFloat(activeEnv.event_horizon_radius, 7.5)));
      const diskRad = Math.max(5.0, Math.min(300.0, parseEnvFloat(activeEnv.accretion_disk_radius, 38.0)));
      const rotSpeed = Math.max(0.0, Math.min(5.0, parseEnvFloat(activeEnv.rotation_speed, 0.65)));

      CONFIG.eventHorizonRadius = horizonRad;
      CONFIG.accretionDiskRadius = diskRad;
      CONFIG.rotationSpeed = rotSpeed;
      if (activeEnv.particle_count !== undefined && activeEnv.particle_count !== null && activeEnv.particle_count !== '') {
        const pc = parseInt(activeEnv.particle_count);
        if (!isNaN(pc)) CONFIG.particleCount = Math.max(0, pc);
      }

      if (typeof activeWormholeGraphic !== 'undefined' && activeWormholeGraphic && typeof activeWormholeGraphic.applyEnvironmentConfig === 'function') {
        activeWormholeGraphic.applyEnvironmentConfig(activeEnv);
      }

      // Live 3D Mesh Scaling
      const horizonBaseR = 7.2;
      const diskBaseR = 36.0;
      const hScaleFactor = (horizonRad / horizonBaseR) * envScale;
      const dScaleFactor = (diskRad / diskBaseR) * envScale;

      if (typeof horizonMesh !== 'undefined' && horizonMesh) {
        horizonMesh.scale.set(hScaleFactor, hScaleFactor, hScaleFactor);
      }
      if (typeof photonRingMesh !== 'undefined' && photonRingMesh) {
        photonRingMesh.scale.set(hScaleFactor, hScaleFactor, hScaleFactor);
      }
      if (typeof accretionDiskMesh !== 'undefined' && accretionDiskMesh) {
        accretionDiskMesh.scale.set(dScaleFactor, dScaleFactor, dScaleFactor);
      }
      if (typeof accretionDiskMesh2 !== 'undefined' && accretionDiskMesh2) {
        accretionDiskMesh2.scale.set(dScaleFactor, dScaleFactor, dScaleFactor);
      }

      // Live Shader Uniform Updates
      if (typeof accretionUniforms !== 'undefined' && accretionUniforms) {
        if (activeEnv.color_edge && accretionUniforms.uColorEdge) {
          accretionUniforms.uColorEdge.value.setStyle(activeEnv.color_edge);
        }
        if (activeEnv.color_core && accretionUniforms.uColorCore) {
          accretionUniforms.uColorCore.value.setStyle(activeEnv.color_core);
        }
        if (activeEnv.color_hot && accretionUniforms.uColorHot) {
          accretionUniforms.uColorHot.value.setStyle(activeEnv.color_hot);
        }
        if (accretionUniforms.uSpeed) {
          accretionUniforms.uSpeed.value = rotSpeed;
        }
      }
      if (typeof secondaryDiskMaterial !== 'undefined' && secondaryDiskMaterial && secondaryDiskMaterial.uniforms) {
        if (activeEnv.color_edge && secondaryDiskMaterial.uniforms.uColorEdge) {
          secondaryDiskMaterial.uniforms.uColorEdge.value.setStyle(activeEnv.color_edge);
        }
        if (secondaryDiskMaterial.uniforms.uSpeed) {
          secondaryDiskMaterial.uniforms.uSpeed.value = -rotSpeed * 0.6;
        }
      }
      if (typeof photonRingMaterial !== 'undefined' && photonRingMaterial && photonRingMaterial.uniforms) {
        if (activeEnv.color_halo && photonRingMaterial.uniforms.uHaloColor) {
          photonRingMaterial.uniforms.uHaloColor.value.setStyle(activeEnv.color_halo);
        }
      }

      // Lights Updates
      const ambCol = activeEnv.ambient_light || activeEnv.ambient_light_color;
      if (typeof ambientLight !== 'undefined' && ambientLight && ambCol) {
        ambientLight.color.setStyle(ambCol);
      }
      const centerCol = activeEnv.center_light || activeEnv.center_light_color || activeEnv.color_primary;
      if (typeof wormholeCoreLight !== 'undefined' && wormholeCoreLight && centerCol) {
        wormholeCoreLight.color.setStyle(centerCol);
      }
      if (typeof wormholeCenterLight !== 'undefined' && wormholeCenterLight && centerCol) {
        wormholeCenterLight.color.setStyle(centerCol);
      }
      if (typeof secondaryLight !== 'undefined' && secondaryLight && centerCol) {
        secondaryLight.color.setStyle(centerCol);
      }

      // Custom Image Asset URL
      if (activeEnv.image_asset_url && activeEnv.image_asset_url.trim()) {
        applyCustomEnvironmentImageAsset(activeEnv.image_asset_url.trim(), activeEnv.image_asset_type || 'corona_sprite', activeEnv);
      }

      // Custom 3D Model Asset URL for Environment Singularity
      if (activeEnv.model_3d_url && activeEnv.model_3d_url.trim()) {
        applyCustomEnvironment3DModel(activeEnv.model_3d_url.trim(), activeEnv);
      }

      // Quick Special Effects for Wormhole Singularity
      attachWormholeEnvironmentQuickEffects(activeEnv);
    }
  }

  return true;
}

async function syncGameManagerFromDatabase(stageLevel = null, deviceType = null, expectedTransitionSeq = null) {
  const targetLvl = parseInt(stageLevel || currentActiveStage) || 1;
  const dev = (deviceType || currentActiveDeviceType || 'desktop').toLowerCase();
  const seqAtStart = (expectedTransitionSeq !== null && expectedTransitionSeq !== undefined)
    ? expectedTransitionSeq
    : activeStageTransitionSeq;
  try {
    const data = await fetchGameManagerDatabaseValues(targetLvl, dev);
    if (
      targetLvl !== currentActiveStage ||
      dev !== (currentActiveDeviceType || 'desktop').toLowerCase() ||
      seqAtStart !== activeStageTransitionSeq
    ) {
      return false;
    }
    if (data) {
      applyGameManagerValues(data, targetLvl, dev);
      return true;
    }
  } catch (err) {
    console.warn('[GameManagerSync] Error synchronizing Game Manager database values:', err);
  }
  return false;
}

// Decoupled Stage Handlers (populated by active stage profile)
let activeEnemyMovementHandler = null;
let activeEnemyWeaponHandler = null;
let activeStageEventHandlers = null;
let activeStageEventHandler = null;
let activeStageWaveHandler = null;

function triggerAcquireEvent(eventName, eventData = null) {
  if (!eventName) return;
  if (!state.unlockedEvents) state.unlockedEvents = {};
  state.unlockedEvents[eventName] = true;

  // 1. Dispatch to decoupled stage event handlers from active stage .js file
  const api = (typeof getEngineApi === 'function') ? getEngineApi() : null;
  if (typeof activeStageEventHandler === 'function') {
    try {
      activeStageEventHandler(eventName, eventData, api);
    } catch (e) {
      console.warn('[StageEventHandler Error]', e);
    }
  } else if (activeStageEventHandlers && typeof activeStageEventHandlers[eventName] === 'function') {
    try {
      activeStageEventHandlers[eventName](api, eventData);
    } catch (e) {
      console.warn('[StageEvent Error]', e);
    }
  } else if (activeStageModule) {
    if (typeof activeStageModule.handleStageEvent === 'function') {
      try {
        activeStageModule.handleStageEvent(eventName, eventData, api);
      } catch (e) {
        console.warn('[StageModule handleStageEvent Error]', e);
      }
    } else if (activeStageModule.stageEvents && typeof activeStageModule.stageEvents[eventName] === 'function') {
      try {
        activeStageModule.stageEvents[eventName](api, eventData);
      } catch (e) {
        console.warn('[StageModule stageEvents Error]', e);
      }
    }
  }

  // 2. Unlock weapons mapped to this event
  if (state.acquirableEvents && state.acquirableEvents[eventName]) {
    const wid = state.acquirableEvents[eventName];
    if (weaponsSystem && weaponsSystem.weapons[wid]) {
      weaponsSystem.weapons[wid].acquired = true;
      weaponsSystem.weapons[wid].isAvailable = true;
      weaponsSystem.notify();
      if (typeof renderWeaponWheel === 'function') {
        renderWeaponWheel();
      }
    }
  }

  // 3. Trigger any powerups configured to appear on this event
  if (typeof checkEventPowerupAppearance === 'function') {
    checkEventPowerupAppearance(eventName);
  }
}

function updateMissionObjectivesUI(stageRecord) {
  if (!stageRecord) return;
  const eventsBox = document.getElementById('tab-pane-missions');
  if (!eventsBox) return;

  let dbEventsContainer = document.getElementById('mission-database-events-box');
  if (!dbEventsContainer) {
    dbEventsContainer = document.createElement('div');
    dbEventsContainer.id = 'mission-database-events-box';
    dbEventsContainer.className = 'drawer-controls-box';
    eventsBox.appendChild(dbEventsContainer);
  }

  const eventsList = (stageRecord.events_within_level || '')
    .split(',')
    .map(e => e.trim())
    .filter(e => e.length > 0);

  const eventsHtml = eventsList.map((evt, i) => `
    <div class="key-row" style="margin-bottom: 4px;">
      <span>Phase ${i + 1}: ${evt}</span>
      <span class="badge-val" style="color:var(--cyan-neon); font-size:0.68rem;">ACTIVE</span>
    </div>
  `).join('');

  dbEventsContainer.innerHTML = `
    <div class="section-subheading">
      <span>🛰️ LEVEL PROGRESSION &amp; MISSION EVENTS</span>
      <span style="font-size:0.65rem; color:var(--accent-gold); font-weight:bold;">PAR: ${(parseInt(stageRecord.par_score) || 5000).toLocaleString()} PTS</span>
    </div>
    <div style="font-size:0.64rem; color:var(--text-dim); margin-bottom:8px;">
      ${stageRecord.description || 'Navigate through hyperspace corridor and complete navigation objectives.'}
    </div>
    <div style="display:flex; flex-direction:column; gap:2px; margin-bottom:8px;">
      ${eventsHtml}
    </div>
    <div class="key-row" style="border-top:1px solid rgba(0,240,255,0.25); padding-top:6px; margin-top:4px;">
      <span style="color:var(--accent-gold); font-weight:bold;">🏁 LEVEL EXIT EVENT:</span>
      <span class="badge-val" style="color:var(--accent-green); font-size:0.68rem;">${stageRecord.end_level_event || 'Jump Gate Initialized'}</span>
    </div>
  `;
}

function updateTacticalEnemiesUI(enemiesList) {
  if (!Array.isArray(enemiesList) || enemiesList.length === 0) return;
  const missionsPane = document.getElementById('tab-pane-missions');
  if (!missionsPane) return;

  let threatsContainer = document.getElementById('mission-threat-registry-box');
  if (!threatsContainer) {
    threatsContainer = document.createElement('div');
    threatsContainer.id = 'mission-threat-registry-box';
    threatsContainer.className = 'drawer-controls-box';
    missionsPane.appendChild(threatsContainer);
  }

  const isMobileUiProfile = isMobileBalanceProfile();
  const threatsHtml = enemiesList.map(e => {
    const uiHits = isMobileUiProfile ? 1 : (e.hits_to_destroy || e.hits || 2);
    const rawUiDmg = Number(e.weapon_damage);
    const baseUiDmg = (Number.isFinite(rawUiDmg) && rawUiDmg > 0) ? rawUiDmg : 5;
    const uiDmg = (isMobileUiProfile && !e.mobileDamageReduced)
      ? Number((baseUiDmg * MOBILE_ENEMY_DAMAGE_MULTIPLIER).toFixed(3))
      : baseUiDmg;
    return `
    <div style="background:rgba(239,68,111,0.08); border:1px solid rgba(239,68,111,0.3); border-radius:6px; padding:8px 10px; margin-bottom:6px;">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
        <span style="font-weight:bold; font-size:0.75rem; color:#fff;">${e.icon || '🛸'} ${(e.enemy_name || e.id).toUpperCase()}</span>
        <span style="font-size:0.65rem; padding:1px 6px; border-radius:3px; background:rgba(239,68,111,0.25); color:#ff85a1;">${e.threat_level || 'THREAT'}</span>
      </div>
      <div class="wpn-specs-grid" style="grid-template-columns: repeat(2, 1fr); gap: 4px; font-size: 0.65rem;">
        <div><span style="color:var(--text-dim);">3D Graphic:</span> <strong style="color:var(--cyan-neon);">${(e.model_3d_type || 'scout_drone').toUpperCase()}</strong></div>
        <div><span style="color:var(--text-dim);">Weapon:</span> <strong style="color:#ff6b8b;">${e.weapon_name || 'Plasma'} (${uiDmg} Dmg)</strong></div>
        <div><span style="color:var(--text-dim);">Hits to Destroy:</span> <strong style="color:#06d6a0;">${uiHits} ${uiHits === 1 ? 'HIT' : 'HITS'}</strong></div>
        <div><span style="color:var(--text-dim);">Piercing:</span> <strong style="color:var(--cyan-neon);">${(e.piercing_weapon_id || e.piercing || 'any').toUpperCase()}</strong></div>
        <div><span style="color:var(--text-dim);">Armor:</span> <strong>${e.armor_strength || e.armor || 10}%</strong></div>
        <div><span style="color:var(--text-dim);">Bounty:</span> <strong style="color:var(--accent-gold);">${e.score_value || e.score || 100} PTS</strong></div>
      </div>
    </div>
  `;
  }).join('');

  threatsContainer.innerHTML = `
    <div class="section-subheading">
      <span>👾 ENEMY THREAT REGISTRY &amp; ARMOR SPECS</span>
      <span style="font-size:0.65rem; color:#ff85a1; font-weight:bold;">${enemiesList.length} UNITS</span>
    </div>
    <div style="display:flex; flex-direction:column; gap:4px; margin-top:6px;">
      ${threatsHtml}
    </div>
  `;
}

// =============================================================================
// COLLAPSIBLE PANELS: LEFT (MISSION), TOP (TELEMETRY), BOTTOM (TACTICAL)
// Panels toggle open/closed ONLY when tab handle is selected (never auto-pinned).
// All open panels automatically close when the left hand joystick or flight
// controller is focused/used, unless the 'Auto hide' checkbox is unchecked.
// Only one panel open at a time unless auto hide is unchecked.
// =============================================================================
const leftDrawer = document.getElementById('left-drawer-container');
const drawerTab = document.getElementById('drawer-tab');
const btnToggleDrawer = document.getElementById('btn-toggle-drawer');

const topDrawer = document.getElementById('top-drawer-container');
const topDrawerTab = document.getElementById('top-drawer-tab');
const wormholeDistBadge = document.getElementById('wormhole-distance-badge');
const btnToggleHeader = document.getElementById('btn-toggle-header');

const bottomDrawer = document.getElementById('bottom-drawer-container');
const bottomDrawerTab = document.getElementById('bottom-drawer-tab');

function closeAllPanels() {
  if (leftDrawer) leftDrawer.classList.remove('open');
  if (topDrawer) topDrawer.classList.remove('open');
  if (bottomDrawer) bottomDrawer.classList.remove('open');
  if (btnToggleDrawer) btnToggleDrawer.classList.remove('active');
  if (btnToggleHeader) btnToggleHeader.classList.remove('active');
}

// Close other open panels when a panel opens (enforces only one panel open unless auto hide is unchecked)
function closeOtherPanels(exceptPanel) {
  if (exceptPanel !== 'left' && leftDrawer && leftDrawer.classList.contains('open')) {
    leftDrawer.classList.remove('open');
    if (btnToggleDrawer) btnToggleDrawer.classList.remove('active');
  }
  if (exceptPanel !== 'top' && topDrawer && topDrawer.classList.contains('open')) {
    topDrawer.classList.remove('open');
    if (btnToggleHeader) btnToggleHeader.classList.remove('active');
  }
  if (exceptPanel !== 'bottom' && bottomDrawer && bottomDrawer.classList.contains('open')) {
    bottomDrawer.classList.remove('open');
  }
}

function handleFlightActivity() {
  if (state.isPaused) return;
  if (state.autoClose) {
    const wasAnyOpen = (leftDrawer && leftDrawer.classList.contains('open')) ||
                       (topDrawer && topDrawer.classList.contains('open')) ||
                       (bottomDrawer && bottomDrawer.classList.contains('open'));
    if (wasAnyOpen) {
      closeAllPanels();
    }
  }
}

// When the left hand joystick (or whichever joystick is focused) is focused or engaged,
// all open panels close except when auto hide is unchecked.
function handleLeftJoystickFocus(e) {
  handleFlightActivity();
}

function toggleLeftPanel(e) {
  if (e) e.stopPropagation();
  if (!leftDrawer) return;
  const willOpen = !leftDrawer.classList.contains('open');
  if (willOpen) {
    setCockpitTab('missions'); // Default tab when the panel opens!
    if (state.autoClose && !state.isPaused) {
      closeOtherPanels('left');
    }
  }
  leftDrawer.classList.toggle('open', willOpen);
  if (btnToggleDrawer) btnToggleDrawer.classList.toggle('active', willOpen);
  updateLockoutHighlights();
}

function toggleTopPanel(e) {
  if (e) e.stopPropagation();
  if (!topDrawer) return;
  const willOpen = !topDrawer.classList.contains('open');
  if (willOpen && state.autoClose && !state.isPaused) {
    closeOtherPanels('top');
  }
  topDrawer.classList.toggle('open', willOpen);
  if (btnToggleHeader) btnToggleHeader.classList.toggle('active', willOpen);
  updateLockoutHighlights();
}

function toggleBottomPanel(e) {
  if (e) e.stopPropagation();
  if (!bottomDrawer) return;
  const willOpen = !bottomDrawer.classList.contains('open');
  if (willOpen && state.autoClose && !state.isPaused) {
    closeOtherPanels('bottom');
  }
  bottomDrawer.classList.toggle('open', willOpen);
  updateLockoutHighlights();
}

// Panel tab handles toggle open and closed when selected
if (drawerTab) {
  drawerTab.addEventListener('click', toggleLeftPanel);
}
if (btnToggleDrawer) {
  btnToggleDrawer.addEventListener('click', toggleLeftPanel);
}

// =============================================================================
// COCKPIT CONTROLS & MISSIONS PANEL TAB SWITCHER (MISSIONS DEFAULT, WEAPONS, INFO)
// =============================================================================
const tabBtnWeapons = document.getElementById('tab-btn-weapons');
const tabBtnInfo = document.getElementById('tab-btn-info');
const tabBtnMissions = document.getElementById('tab-btn-missions');
const tabPaneWeapons = document.getElementById('tab-pane-weapons');
const tabPaneInfo = document.getElementById('tab-pane-info');
const tabPaneMissions = document.getElementById('tab-pane-missions');

const drawerTabsList = [
  { id: 'weapons', btn: tabBtnWeapons, pane: tabPaneWeapons },
  { id: 'info', btn: tabBtnInfo, pane: tabPaneInfo },
  { id: 'missions', btn: tabBtnMissions, pane: tabPaneMissions }
];

function setCockpitTab(tabName) {
  drawerTabsList.forEach(t => {
    const isActive = (t.id === tabName);
    if (t.btn) {
      t.btn.classList.toggle('active', isActive);
      t.btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
    }
    if (t.pane) {
      t.pane.classList.toggle('active', isActive);
    }
  });

  updateLockoutHighlights();
}

// Attach Tab Click Listeners
if (tabBtnWeapons) {
  tabBtnWeapons.addEventListener('click', (e) => {
    e.stopPropagation();
    setCockpitTab('weapons');
  });
}
if (tabBtnInfo) {
  tabBtnInfo.addEventListener('click', (e) => {
    e.stopPropagation();
    setCockpitTab('info');
  });
}
if (tabBtnMissions) {
  tabBtnMissions.addEventListener('click', (e) => {
    e.stopPropagation();
    setCockpitTab('missions');
  });
}

// Support keyboard arrow navigation between all 3 tabs (Weapons <-> Info <-> Missions)
const tabButtonsArray = [tabBtnWeapons, tabBtnInfo, tabBtnMissions].filter(Boolean);
tabButtonsArray.forEach((btn, idx) => {
  btn.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      const nextIdx = (idx + 1) % tabButtonsArray.length;
      const nextTab = drawerTabsList[nextIdx].id;
      setCockpitTab(nextTab);
      tabButtonsArray[nextIdx].focus();
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      const prevIdx = (idx - 1 + tabButtonsArray.length) % tabButtonsArray.length;
      const prevTab = drawerTabsList[prevIdx].id;
      setCockpitTab(prevTab);
      tabButtonsArray[prevIdx].focus();
    }
  });
});

// Centralized Control Lockout Verification Functions (for current & all future controls)
function isControlLockedOut() {
  return !!state.isPaused;
}
function assertNotPaused(controlName = 'Control') {
  if (state.isPaused) {
    return false;
  }
  return true;
}
window.isControlLockedOut = isControlLockedOut;
window.assertNotPaused = assertNotPaused;

// =============================================================================
// PAUSE / UN-PAUSE SIMULATION & LOCKOUT CONTROLLER
// Pauses all game animations, physics, audio drones, and weapons cooldown,
// opens Cockpit Controls & Missions panel with MISSIONS tab selected by default,
// locks out current and future gameplay controls with red highlight styling,
// and returns all controls to normal when unpaused.
// =============================================================================
const btnQuickPause = document.getElementById('btn-quick-pause');
const btnDrawerPause = document.getElementById('btn-drawer-pause');
const btnTogglePause = document.getElementById('btn-toggle-pause');
const weaponsLockedBanner = document.getElementById('weapons-locked-banner');
const missionsLockedBanner = document.getElementById('missions-locked-banner');
const infoLockedBanner = document.getElementById('info-locked-banner');
const topLockedBanner = document.getElementById('top-locked-banner');

function updateLockoutHighlights() {
  const isPaused = !!state.isPaused;

  // 1. Tab lockout: Weapons tab
  const isWeaponsActive = tabPaneWeapons && tabPaneWeapons.classList.contains('active');
  if (tabPaneWeapons) {
    tabPaneWeapons.classList.toggle('locked-out-red', isPaused && isWeaponsActive);
    tabPaneWeapons.querySelectorAll('button, .wpn-select-btn').forEach(btn => {
      btn.disabled = (isPaused && isWeaponsActive);
    });
  }
  if (weaponsLockedBanner) {
    weaponsLockedBanner.style.display = (isPaused && isWeaponsActive) ? 'block' : 'none';
  }

  // 2. Tab lockout: Missions tab
  const isMissionsActive = tabPaneMissions && tabPaneMissions.classList.contains('active');
  if (tabPaneMissions) {
    tabPaneMissions.classList.toggle('locked-out-red', isPaused && isMissionsActive);
    tabPaneMissions.querySelectorAll('.btn-action, button').forEach(btn => {
      btn.disabled = (isPaused && isMissionsActive);
    });
  }
  if (missionsLockedBanner) {
    missionsLockedBanner.style.display = (isPaused && isMissionsActive) ? 'block' : 'none';
  }

  // 3. Tab lockout: Info tab
  const isInfoActive = tabPaneInfo && tabPaneInfo.classList.contains('active');
  if (tabPaneInfo) {
    tabPaneInfo.classList.toggle('locked-out-red', isPaused && isInfoActive);
    tabPaneInfo.querySelectorAll('input, button').forEach(el => {
      el.disabled = (isPaused && isInfoActive);
    });
  }
  if (infoLockedBanner) {
    infoLockedBanner.style.display = (isPaused && isInfoActive) ? 'block' : 'none';
  }

  // 4. HUD Weapon Selector Pill lockout
  const hudWpnPill = document.getElementById('hud-weapon-indicator');
  if (hudWpnPill) {
    if (isPaused) {
      hudWpnPill.style.pointerEvents = 'none';
      hudWpnPill.style.opacity = '0.6';
    } else {
      hudWpnPill.style.pointerEvents = '';
      hudWpnPill.style.opacity = '';
    }
  }

  // 5. Panel lockout: Top Drawer (Telemetry & Modes Header)
  const isTopOpen = topDrawer && topDrawer.classList.contains('open');
  const topHeader = topDrawer ? topDrawer.querySelector('.hud-header') : null;
  if (topHeader) {
    topHeader.classList.toggle('panel-locked-red', isPaused && isTopOpen);
    topHeader.querySelectorAll('select, button:not(#btn-drawer-pause):not(#btn-quick-pause)').forEach(el => {
      el.disabled = (isPaused && isTopOpen);
    });
  }
  if (topDrawerTab) {
    topDrawerTab.classList.toggle('panel-locked-red', isPaused && isTopOpen);
  }
  if (topLockedBanner) {
    topLockedBanner.style.display = (isPaused && isTopOpen) ? 'block' : 'none';
  }

  // 6. Panel lockout: Bottom Drawer (Tactical Controls HUD)
  const isBottomOpen = bottomDrawer && bottomDrawer.classList.contains('open');
  const bottomFooter = bottomDrawer ? bottomDrawer.querySelector('#hud-panel') : null;
  if (bottomFooter) {
    bottomFooter.classList.toggle('panel-locked-red', isPaused && isBottomOpen);
    bottomFooter.querySelectorAll('button:not(#btn-toggle-pause), input').forEach(el => {
      el.disabled = (isPaused && isBottomOpen);
    });
  }
  if (bottomDrawerTab) {
    bottomDrawerTab.classList.toggle('panel-locked-red', isPaused && isBottomOpen);
  }
}

function setGamePaused(paused, skipDrawer = false) {
  state.isPaused = !!paused;

  const pauseBtns = [btnQuickPause, btnDrawerPause, btnTogglePause];
  pauseBtns.forEach(btn => {
    if (!btn) return;
    btn.classList.toggle('is-paused', state.isPaused);
    const iconEl = btn.querySelector('.pause-icon');
    const textEl = btn.querySelector('.pause-text');
    if (iconEl) iconEl.textContent = state.isPaused ? '▶' : '⏸';
    if (textEl) {
      if (btn.id === 'btn-toggle-pause') {
        textEl.textContent = state.isPaused ? 'Resume' : 'Pause';
      } else {
        textEl.textContent = state.isPaused ? 'RESUME' : 'PAUSE';
      }
    }
  });

  if (state.isPaused) {
    // If mobile controls were hidden due to crosshair movement, unhide them upon pause
    if (state.mobileControlsHidden || document.body.classList.contains('mobile-crosshair-moving')) {
      state.mobileControlsHidden = false;
      document.body.classList.remove('mobile-crosshair-moving');
    }
    state.aimActive = false;
    state.aimMove.x = 0;
    state.aimMove.y = 0;
    if (aimStickKnob) aimStickKnob.style.transform = 'translate(0px, 0px)';
    state.touchActive = false;
    state.touchMove.x = 0;
    state.touchMove.y = 0;
    if (touchStickKnob) touchStickKnob.style.transform = 'translate(0px, 0px)';

    document.body.classList.add('game-paused');

    // Release pointer lock if active
    if (typeof releaseCrosshairCapture === 'function') {
      releaseCrosshairCapture('pause');
    } else {
      if (document.pointerLockElement) {
        try { document.exitPointerLock(); } catch(e) {}
      }
      state.isPointerLocked = false;
      state.isMouseDown = false;
      state.isLeftMouseDown = false;
      state.isRightMouseDown = false;
      state.desktopRapidFireBurstRemaining = 0;
      document.body.classList.remove('crosshair-captured');
    }

    // Clear any held movement keys
    Object.keys(keys).forEach(k => { keys[k] = false; });
    state.velocity.set(0, 0, 0);

    // Open Cockpit Controls & Missions panel with MISSIONS tab selected by default (unless paused by modal selector)
    if (!skipDrawer) {
      if (leftDrawer) {
        leftDrawer.classList.add('open');
      }
      if (btnToggleDrawer) {
        btnToggleDrawer.classList.add('active');
      }
      setCockpitTab('missions'); // Missions is the default tab when panel opens!
    }

    // Suspend audio drone while paused
    if (audioMgr && audioMgr.droneAudio && !audioMgr.droneAudio.paused) {
      try { audioMgr.droneAudio.pause(); } catch(e) {}
    }

    updateLockoutHighlights();
  } else {
    document.body.classList.remove('game-paused');

    // Synchronize lastFrameTime so no time delta jump occurs on unpause
    state.lastFrameTime = performance.now();

    // Clear all red lockout highlights and re-enable controls
    updateLockoutHighlights();

    // Resume audio drone if sound is enabled
    if (!CONFIG.audioMuted && audioMgr && audioMgr.droneAudio) {
      try {
        const p = audioMgr.droneAudio.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      } catch(e) {}
    }
  }
}

// Attach Weapon Click & Selector Event Handlers
function initWeaponsInteractions() {
  const redBtn = document.getElementById('btn-select-red_laser');
  const redCard = document.getElementById('card-wpn-red_laser');
  if (redBtn) {
    redBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!assertNotPaused('Weapon Selection')) return;
      weaponsSystem.selectWeapon('red_laser');
    });
  }
  if (redCard) {
    redCard.addEventListener('click', (e) => {
      if (e.target.tagName === 'BUTTON') return;
      if (!assertNotPaused('Weapon Selection')) return;
      weaponsSystem.selectWeapon('red_laser');
    });
  }

  const blueBtn = document.getElementById('btn-select-blue_laser');
  const blueCard = document.getElementById('card-wpn-blue_laser');
  if (blueBtn) {
    blueBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!assertNotPaused('Weapon Selection')) return;
      weaponsSystem.selectWeapon('blue_laser');
    });
  }
  if (blueCard) {
    blueCard.addEventListener('click', (e) => {
      if (e.target.tagName === 'BUTTON') return;
      if (!assertNotPaused('Weapon Selection')) return;
      weaponsSystem.selectWeapon('blue_laser');
    });
  }

  const tachyonBtn = document.getElementById('btn-select-tachyon_lance');
  const tachyonCard = document.getElementById('card-wpn-tachyon_lance');
  if (tachyonBtn) {
    tachyonBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!assertNotPaused('Weapon Selection')) return;
      weaponsSystem.selectWeapon('tachyon_lance');
    });
  }
  if (tachyonCard) {
    tachyonCard.addEventListener('click', (e) => {
      if (e.target.tagName === 'BUTTON') return;
      if (!assertNotPaused('Weapon Selection')) return;
      weaponsSystem.selectWeapon('tachyon_lance');
    });
  }

  const hudPill = document.getElementById('hud-weapon-indicator');
  if (hudPill) {
    hudPill.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!assertNotPaused('Weapon Switch')) return;
      weaponsSystem.cycleWeapon();
    });
    hudPill.addEventListener('touchstart', (e) => {
      e.stopPropagation();
    }, { passive: true });
  }

  // Wire Weapons Selector Badge (Under the overheat badge, same size, toggles weapon wheel)
  const hudCycleBadge = document.getElementById('hud-weapon-cycle-badge');
  if (hudCycleBadge) {
    hudCycleBadge.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleWeaponWheel();
    });
    hudCycleBadge.addEventListener('touchstart', (e) => {
      e.stopPropagation();
    }, { passive: true });
  }

  // Wire Weapon Wheel Close Buttons & Backdrop
  const closeBtn = document.getElementById('weapon-wheel-close-btn');
  if (closeBtn) {
    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      closeWeaponWheel();
    });
  }
  const centerHub = document.getElementById('weaponCenterHub') || document.getElementById('weaponCenterLogo');
  if (centerHub) {
    centerHub.addEventListener('click', (e) => {
      e.stopPropagation();
      playWheelSciFiLaser();
      closeWeaponWheel();
    });
    centerHub.addEventListener('touchstart', (e) => {
      e.stopPropagation();
      playWheelSciFiLaser();
      closeWeaponWheel();
    }, { passive: true });
  }
  const backdrop = document.getElementById('weapon-wheel-backdrop');
  if (backdrop) {
    backdrop.addEventListener('click', (e) => {
      e.stopPropagation();
      closeWeaponWheel();
    });
  }

  // Keyboard navigation & selection when Weapon Wheel is open
  window.addEventListener('keydown', (e) => {
    if (isWeaponWheelOpen()) {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeWeaponWheel();
      } else if (e.key === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        selectHighlightedWheelSegment();
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        cycleWheelSegment(1);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        cycleWheelSegment(-1);
      }
    }
  });

  // Mouse wheel scroll cycles weapon wheel segments when open
  window.addEventListener('wheel', (e) => {
    if (isWeaponWheelOpen()) {
      e.preventDefault();
      cycleWheelSegment(e.deltaY > 0 ? 1 : -1);
    }
  }, { passive: false });

  // Live real-time update of Weapon Wheel on system notify (overheat ticks, weapon equip)
  weaponsSystem.listeners.push(() => {
    if (isWeaponWheelOpen()) {
      renderWeaponWheel();
    }
  });

  // Initial UI refresh
  weaponsSystem.notify();
}
initWeaponsInteractions();

// ==========================================================================
// SEGMENTED CIRCLE WEAPON SELECTOR WHEEL (CALM CHESS GAMES STYLE)
// ==========================================================================
function polarToCartesian(centerX, centerY, radius, angleInDegrees) {
  const angleInRadians = (angleInDegrees - 90) * Math.PI / 180.0;
  return {
    x: centerX + (radius * Math.cos(angleInRadians)),
    y: centerY + (radius * Math.sin(angleInRadians))
  };
}

function describeArc(x, y, innerRadius, outerRadius, startAngle, endAngle) {
  const startOuter = polarToCartesian(x, y, outerRadius, endAngle);
  const endOuter = polarToCartesian(x, y, outerRadius, startAngle);
  const startInner = polarToCartesian(x, y, innerRadius, endAngle);
  const endInner = polarToCartesian(x, y, innerRadius, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';
  return [
    'M', startOuter.x, startOuter.y,
    'A', outerRadius, outerRadius, 0, largeArcFlag, 0, endOuter.x, endOuter.y,
    'L', endInner.x, endInner.y,
    'A', innerRadius, innerRadius, 0, largeArcFlag, 1, startInner.x, startInner.y,
    'Z'
  ].join(' ');
}

function describeTextPath(cx, cy, radius, startAngle, endAngle, sweepClockwise) {
  const pStart = polarToCartesian(cx, cy, radius, sweepClockwise ? startAngle : endAngle);
  const pEnd = polarToCartesian(cx, cy, radius, sweepClockwise ? endAngle : startAngle);
  const largeArcFlag = Math.abs(endAngle - startAngle) <= 180 ? '0' : '1';
  const sweepFlag = sweepClockwise ? '1' : '0';
  return `M ${pStart.x} ${pStart.y} A ${radius} ${radius} 0 ${largeArcFlag} ${sweepFlag} ${pEnd.x} ${pEnd.y}`;
}

let wheelLaserAudioCtx = null;
function playWheelSciFiLaser() {
  try {
    const AudioCtxClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtxClass) return;
    if (!wheelLaserAudioCtx) wheelLaserAudioCtx = new AudioCtxClass();
    if (wheelLaserAudioCtx.state === 'suspended') wheelLaserAudioCtx.resume();

    const now = wheelLaserAudioCtx.currentTime;
    const oscPrimary = wheelLaserAudioCtx.createOscillator();
    oscPrimary.type = 'sawtooth';
    oscPrimary.frequency.setValueAtTime(1550, now);
    oscPrimary.frequency.exponentialRampToValueAtTime(70, now + 0.17);

    const oscSecondary = wheelLaserAudioCtx.createOscillator();
    oscSecondary.type = 'sine';
    oscSecondary.frequency.setValueAtTime(900, now);
    oscSecondary.frequency.exponentialRampToValueAtTime(110, now + 0.14);

    const biquadFilter = wheelLaserAudioCtx.createBiquadFilter();
    biquadFilter.type = 'bandpass';
    biquadFilter.Q.setValueAtTime(3.8, now);
    biquadFilter.frequency.setValueAtTime(2400, now);
    biquadFilter.frequency.exponentialRampToValueAtTime(240, now + 0.17);

    const gainEnvelope = wheelLaserAudioCtx.createGain();
    gainEnvelope.gain.setValueAtTime(0.35, now);
    gainEnvelope.gain.exponentialRampToValueAtTime(0.001, now + 0.19);

    oscPrimary.connect(biquadFilter);
    oscSecondary.connect(biquadFilter);
    biquadFilter.connect(gainEnvelope);
    gainEnvelope.connect(wheelLaserAudioCtx.destination);

    oscPrimary.start(now);
    oscSecondary.start(now);
    oscPrimary.stop(now + 0.2);
    oscSecondary.stop(now + 0.2);
  } catch (err) {
    console.warn('Wheel laser audio synthesis error:', err);
  }
}

let weaponWheelSegments = [];
let activeWheelSegmentIndex = 0;

function isWeaponWheelOpen() {
  const overlay = document.getElementById('weapon-wheel-overlay');
  return overlay && overlay.style.display !== 'none';
}

function updateWheelSegmentHighlight() {
  if (!weaponWheelSegments || weaponWheelSegments.length === 0) return;
  if (activeWheelSegmentIndex < 0) activeWheelSegmentIndex = 0;
  if (activeWheelSegmentIndex >= weaponWheelSegments.length) activeWheelSegmentIndex = 0;

  weaponWheelSegments.forEach((seg, idx) => {
    if (seg.element) {
      if (idx === activeWheelSegmentIndex) {
        seg.element.classList.add('controller-highlighted');
      } else {
        seg.element.classList.remove('controller-highlighted');
      }
    }
  });

  const cur = weaponWheelSegments[activeWheelSegmentIndex];
  const hintEl = document.querySelector('.weapon-wheel-footer-hint');
  if (hintEl && cur) {
    const isWpn = cur.type === 'weapon';
    const isOver = isWpn && cur.isOverheated && cur.isOverheated();
    let statusText = '';
    if (isOver) {
      statusText = ' <span style="color:#ff3366;font-weight:bold;">[🔥 OVERHEATED]</span>';
    } else if (isWpn && cur.isEquipped && cur.isEquipped()) {
      statusText = ' <span style="color:#00f0ff;font-weight:bold;">[ACTIVE]</span>';
    }
    hintEl.innerHTML = '<span style="color:#00f0ff;font-weight:700;">[LB]</span> SELECT SEGMENT: <strong style="color:#ffd700;">' + (cur.name || cur.shortName) + '</strong>' + statusText + ' &bull; <span style="color:#00f0ff;font-weight:700;">[A]</span> ' + (isWpn ? 'EQUIP WEAPON' : 'CONFIRM');
  }
}

function cycleWheelSegment(direction = 1) {
  if (!weaponWheelSegments || weaponWheelSegments.length === 0) return;
  activeWheelSegmentIndex = (activeWheelSegmentIndex + direction + weaponWheelSegments.length) % weaponWheelSegments.length;
  updateWheelSegmentHighlight();
  playWheelSciFiLaser();
}

function selectHighlightedWheelSegment() {
  if (!weaponWheelSegments || weaponWheelSegments.length === 0) return;
  const cur = weaponWheelSegments[activeWheelSegmentIndex];
  if (cur && typeof cur.action === 'function') {
    try {
      cur.action({ preventDefault: () => {}, stopPropagation: () => {} });
    } catch (err) {
      console.error('[Arsenal] Error selecting segment:', err);
      closeWeaponWheel();
    }
  }
}

function openWeaponWheel() {
  const overlay = document.getElementById('weapon-wheel-overlay');
  const cycleBadge = document.getElementById('hud-weapon-cycle-badge');
  const cycleText = document.getElementById('hud-cycle-badge-text');
  const cycleIcon = document.getElementById('hud-cycle-badge-icon');
  if (!overlay) return;

  renderWeaponWheel();
  overlay.style.display = 'flex';

  if (cycleBadge) cycleBadge.classList.add('is-open');
  if (cycleText) cycleText.textContent = 'CLOSE';
  if (cycleIcon) cycleIcon.textContent = '✕';

  // Highlight active equipped weapon or first segment initially
  let initIdx = weaponWheelSegments.findIndex(s => s.type === 'weapon' && s.id === weaponsSystem.activeWeaponId);
  if (initIdx === -1) initIdx = 0;
  activeWheelSegmentIndex = initIdx;
  updateWheelSegmentHighlight();

  playWheelSciFiLaser();

  // Pause game when weapon wheel is opened
  if (!state.isPaused) {
    setGamePaused(true, true);
  }
}

function closeWeaponWheel() {
  const overlay = document.getElementById('weapon-wheel-overlay');
  const cycleBadge = document.getElementById('hud-weapon-cycle-badge');
  const cycleText = document.getElementById('hud-cycle-badge-text');
  const cycleIcon = document.getElementById('hud-cycle-badge-icon');
  if (overlay) {
    overlay.style.display = 'none';
  }

  if (cycleBadge) cycleBadge.classList.remove('is-open');
  if (cycleText) cycleText.textContent = 'Weapons';
  if (cycleIcon) cycleIcon.textContent = '🔄';

  if (weaponWheelSegments) {
    weaponWheelSegments.forEach(s => {
      if (s.element) s.element.classList.remove('controller-highlighted');
    });
  }

  const hintEl = document.querySelector('.weapon-wheel-footer-hint');
  if (hintEl) {
    hintEl.textContent = 'TAP A SEGMENT TO EQUIP WEAPON • OVERHEATED WEAPONS CANNOT BE SELECTED';
  }

  if (document.activeElement && document.activeElement.blur) {
    try { document.activeElement.blur(); } catch (e) {}
  }

  // Unpause game when weapons segmented selector closes
  if (state.isPaused) {
    setGamePaused(false);
  }
}

function toggleWeaponWheel() {
  if (isWeaponWheelOpen()) {
    closeWeaponWheel();
  } else {
    openWeaponWheel();
  }
}

function renderWeaponWheel() {
  const svg = document.getElementById('weaponRingSvg');
  if (!svg) return;
  svg.innerHTML = '';
  weaponWheelSegments = [];
  const cx = 250, cy = 250;

  const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
  svg.appendChild(defs);

  // 1. Fetch all weapons currently available or acquired for this level / event
  let availableWeapons = Object.values(weaponsSystem.weapons).filter(w => w.isAvailable && w.acquired);
  if (availableWeapons.length === 0) {
    const act = weaponsSystem.getActiveWeapon();
    if (act) availableWeapons = [act];
  }

  const numWeapons = availableWeapons.length;
  // If only 1 weapon, draw two half arcs (180deg) to avoid SVG arc collapse at 360deg
  const segmentsOuter = numWeapons === 1 ? [availableWeapons[0], availableWeapons[0]] : availableWeapons;
  const numOuter = segmentsOuter.length;
  const angleStepOuter = 360 / numOuter;

  // 2. Render Outer Ring Segments
  segmentsOuter.forEach((w, i) => {
    const startAngle = i * angleStepOuter;
    const endAngle = (i + 1) * angleStepOuter;
    const midAngle = startAngle + (angleStepOuter / 2);
    const pathData = describeArc(cx, cy, 135, 215, startAngle + 1.5, endAngle - 1.5);

    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', pathData);

    const isEquipped = (w.id === weaponsSystem.activeWeaponId);
    let fill = '#ffe066';
    if (w.isOverheated) {
      fill = '#44111d';
    } else if (isEquipped) {
      fill = '#fff8cc';
    }
    path.setAttribute('fill', fill);

    let pathClass = 'ring-segment';
    if (isEquipped) pathClass += ' is-active-wpn';
    if (w.isOverheated) pathClass += ' is-overheated';
    path.setAttribute('class', pathClass);
    path.setAttribute('role', 'button');
    path.setAttribute('tabindex', '0');
    path.setAttribute('aria-label', `${w.name}${w.isOverheated ? ' - OVERHEATED' : (isEquipped ? ' - ACTIVE' : '')}`);

    const onSelect = (e) => {
      if (e && typeof e.preventDefault === 'function') e.preventDefault();
      if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
      if (path.blur) path.blur();
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      // OVERHEAT CHECK: unavailable to select when overheated!
      if (w.isOverheated) {
        if (audioMgr && audioMgr.playOverheatAlert) audioMgr.playOverheatAlert();
        showToast(`⚠️ ${w.shortName} OVERHEATED: UNAVAILABLE TO SELECT (${(w.overheatRemainingMs / 1000).toFixed(1)}s)`);
        return;
      }
      weaponsSystem.selectWeapon(w.id);
      playWheelSciFiLaser();
      closeWeaponWheel();
    };

    path.onpointerdown = (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (path.blur) path.blur();
      if (!w.isOverheated) playWheelSciFiLaser();
    };
    path.onclick = onSelect;
    path.onkeydown = (e) => {
      if (e.key === 'Enter' || e.key === ' ') onSelect(e);
    };
    path.onmouseenter = () => {
      const idx = weaponWheelSegments.findIndex(s => s.element === path);
      if (idx !== -1) {
        activeWheelSegmentIndex = idx;
        updateWheelSegmentHighlight();
      }
    };
    svg.appendChild(path);

    weaponWheelSegments.push({
      type: 'weapon',
      id: w.id,
      name: w.name,
      shortName: w.shortName,
      element: path,
      action: onSelect,
      isOverheated: () => w.isOverheated,
      isEquipped: () => (w.id === weaponsSystem.activeWeaponId)
    });

    // Curved Text along outer arc
    const sweepClockwise = !(midAngle > 100 && midAngle < 250);
    const textPathId = `outer-wpn-textpath-${i}`;
    const textRadius = 192;

    const textArc = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    textArc.setAttribute('id', textPathId);
    textArc.setAttribute('d', describeTextPath(cx, cy, textRadius, startAngle + 2, endAngle - 2, sweepClockwise));
    textArc.setAttribute('fill', 'none');
    defs.appendChild(textArc);

    const textEl = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    textEl.setAttribute('class', `ring-text ${w.isOverheated ? 'is-overheated-text' : ''}`);
    textEl.setAttribute('dominant-baseline', 'central');

    const textPath = document.createElementNS('http://www.w3.org/2000/svg', 'textPath');
    textPath.setAttribute('href', '#' + textPathId);
    textPath.setAttribute('startOffset', '50%');
    textPath.setAttribute('text-anchor', 'middle');

    if (w.isOverheated) {
      textPath.textContent = `🔥 OVERHEATED (${(w.overheatRemainingMs / 1000).toFixed(1)}s)`;
    } else if (isEquipped) {
      textPath.textContent = `★ ${w.shortName} [ACTIVE]`;
    } else {
      textPath.textContent = w.shortName;
    }
    textEl.appendChild(textPath);
    svg.appendChild(textEl);

    // Big Icon at center of segment arc (radius ~156)
    // NOTE: When overheated, icon changes to 🔥 (flame) and indicates unavailable!
    const iconPos = polarToCartesian(cx, cy, 156, midAngle);
    const iconText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    iconText.setAttribute('x', iconPos.x);
    iconText.setAttribute('y', iconPos.y);
    iconText.setAttribute('class', `ring-icon-symbol ${w.isOverheated ? 'is-overheated-icon' : ''}`);
    iconText.textContent = w.isOverheated ? '🔥' : (w.icon || '🔫');
    svg.appendChild(iconText);
  });

  // 3. Render Inner Ring Segments (Action / Utility / Cycling)
  const innerDefs = [
    { id: 'cycle', title: '🔄 CYCLE NEXT', icon: '🔄', action: () => { weaponsSystem.cycleWeapon(); closeWeaponWheel(); } },
    { id: 'close', title: '✕ CLOSE', icon: '✕', action: () => { closeWeaponWheel(); } }
  ];
  if (numWeapons >= 3) {
    const act = weaponsSystem.getActiveWeapon();
    innerDefs.push({
      id: 'active_status',
      title: act ? `⚡ ${act.energy}% ENERGY` : '⚡ ENERGY',
      icon: '⚡',
      action: () => { closeWeaponWheel(); }
    });
    innerDefs.push({
      id: 'specs',
      title: '🛡️ ARSENAL',
      icon: '🛡️',
      action: () => { closeWeaponWheel(); }
    });
  }

  const numInner = innerDefs.length;
  const angleStepInner = 360 / numInner;

  innerDefs.forEach((seg, i) => {
    const startAngle = i * angleStepInner;
    const endAngle = (i + 1) * angleStepInner;
    const midAngle = startAngle + (angleStepInner / 2);
    const pathData = describeArc(cx, cy, 75, 125, startAngle + 1.5, endAngle - 1.5);

    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', pathData);
    path.setAttribute('fill', '#ffd700');
    path.setAttribute('class', 'ring-segment');
    path.setAttribute('role', 'button');
    path.setAttribute('tabindex', '0');
    path.setAttribute('aria-label', seg.title);

    const onAction = (e) => {
      if (e && typeof e.preventDefault === 'function') e.preventDefault();
      if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
      if (path.blur) path.blur();
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      playWheelSciFiLaser();
      seg.action();
    };
    path.onpointerdown = (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (path.blur) path.blur();
      playWheelSciFiLaser();
    };
    path.onclick = onAction;
    path.onkeydown = (e) => {
      if (e.key === 'Enter' || e.key === ' ') onAction(e);
    };
    path.onmouseenter = () => {
      const idx = weaponWheelSegments.findIndex(s => s.element === path);
      if (idx !== -1) {
        activeWheelSegmentIndex = idx;
        updateWheelSegmentHighlight();
      }
    };
    svg.appendChild(path);

    weaponWheelSegments.push({
      type: 'action',
      id: seg.id,
      name: seg.title,
      shortName: seg.title,
      element: path,
      action: onAction,
      isOverheated: () => false,
      isEquipped: () => false
    });

    const textRadius = 100;
    const sweepClockwise = !(midAngle > 90 && midAngle < 270);
    const textPathId = `inner-util-textpath-${i}`;

    const textArc = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    textArc.setAttribute('id', textPathId);
    textArc.setAttribute('d', describeTextPath(cx, cy, textRadius, startAngle + 2, endAngle - 2, sweepClockwise));
    textArc.setAttribute('fill', 'none');
    defs.appendChild(textArc);

    const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    text.setAttribute('class', 'ring-text');
    text.setAttribute('dominant-baseline', 'central');

    const textPath = document.createElementNS('http://www.w3.org/2000/svg', 'textPath');
    textPath.setAttribute('href', '#' + textPathId);
    textPath.setAttribute('startOffset', '50%');
    textPath.setAttribute('text-anchor', 'middle');
    textPath.textContent = seg.title;

    text.appendChild(textPath);
    svg.appendChild(text);
  });
}

// Global scope bindings for debug or external callers
window.openWeaponWheel = openWeaponWheel;
window.closeWeaponWheel = closeWeaponWheel;
window.toggleWeaponWheel = toggleWeaponWheel;
window.renderWeaponWheel = renderWeaponWheel;
window.cycleWheelSegment = cycleWheelSegment;
window.selectHighlightedWheelSegment = selectHighlightedWheelSegment;


// Wire Pause Button Click & Touch Handlers
let lastPauseToggleTime = 0;
[btnQuickPause, btnDrawerPause, btnTogglePause].forEach(btn => {
  if (btn) {
    const handlePauseToggle = (e) => {
      e.stopPropagation();
      if (e.cancelable && e.type === 'touchstart') e.preventDefault();
      const now = performance.now();
      if (now - lastPauseToggleTime < 250) return;
      lastPauseToggleTime = now;
      setGamePaused(!state.isPaused);
    };
    btn.addEventListener('click', handlePauseToggle);
    btn.addEventListener('touchstart', handlePauseToggle, { passive: false });
  }
});

if (topDrawerTab) {
  topDrawerTab.addEventListener('click', toggleTopPanel);
}
if (wormholeDistBadge) {
  wormholeDistBadge.addEventListener('click', toggleTopPanel);
}
if (btnToggleHeader) {
  btnToggleHeader.addEventListener('click', toggleTopPanel);
}

if (bottomDrawerTab) {
  bottomDrawerTab.addEventListener('click', toggleBottomPanel);
}

// Synchronize all Auto Close / Auto Hide checkboxes across panels
function setAutoClose(val) {
  state.autoClose = val;
  document.querySelectorAll('.chk-auto-close').forEach(chk => {
    chk.checked = val;
  });
  if (val) {
    // If auto hide is checked and multiple panels are open, enforce single open panel
    let openCount = 0;
    if (leftDrawer && leftDrawer.classList.contains('open')) openCount++;
    if (topDrawer && topDrawer.classList.contains('open')) openCount++;
    if (bottomDrawer && bottomDrawer.classList.contains('open')) openCount++;
    if (openCount > 1) {
      if (leftDrawer && leftDrawer.classList.contains('open')) {
        closeOtherPanels('left');
      } else if (topDrawer && topDrawer.classList.contains('open')) {
        closeOtherPanels('top');
      }
    }
  }
}

document.querySelectorAll('.chk-auto-close').forEach(chk => {
  chk.addEventListener('change', (e) => {
    setAutoClose(e.target.checked);
  });
});

// Keyboard shortcuts for toggling panels & pause
window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape' || e.key === 'Escape') {
    // 1. If crosshair is captured (or active on desktop before released, or just released via browser native pointerlock exit), release capture back to OS mouse pointer and do NOT toggle pause
    const lockedNow = typeof isContainerPointerLocked === 'function' ? isContainerPointerLocked() : !!document.pointerLockElement;
    const desktopCrosshairActive = (typeof isDesktopDeviceActive === 'function' && isDesktopDeviceActive() && state.hasStarted && !state.isPaused && !state.isGameOver && !state.crosshairReleased);
    if (state.isPointerLocked || lockedNow || document.pointerLockElement || desktopCrosshairActive || (performance.now() - state.lastPointerLockExitTime < 450)) {
      e.preventDefault();
      e.stopPropagation();
      if (typeof releaseCrosshairCapture === 'function') {
        releaseCrosshairCapture('escape');
      } else {
        if (document.pointerLockElement) {
          try { document.exitPointerLock(); } catch(err) {}
        }
        state.isPointerLocked = false;
        state.crosshairReleased = true;
        state.isLeftMouseDown = false;
        state.isRightMouseDown = false;
        state.desktopRapidFireBurstRemaining = 0;
        state.isMouseDown = false;
        document.body.classList.remove('crosshair-captured');
      }
      return;
    }
    // 2. If weapon wheel is open, close it
    if (typeof isWeaponWheelOpen === 'function' && isWeaponWheelOpen()) {
      e.preventDefault();
      closeWeaponWheel();
      return;
    }
    // 3. If modal overlay is open, close it
    if (modalOverlay && modalOverlay.style.display === 'flex') {
      e.preventDefault();
      closeUnsupportedModal();
      return;
    }
    // 4. Otherwise toggle pause
    e.preventDefault();
    setGamePaused(!state.isPaused);
    return;
  }
  if (e.code === 'KeyP') {
    e.preventDefault();
    setGamePaused(!state.isPaused);
    return;
  }
  if (e.code === 'Tab' || e.code === 'KeyM') {
    e.preventDefault();
    toggleLeftPanel();
  } else if (e.code === 'KeyH') {
    e.preventDefault();
    toggleTopPanel();
  } else if (e.code === 'KeyB') {
    e.preventDefault();
    toggleBottomPanel();
  }
});

// =============================================================================
// HARDWARE DETECTION & UNSUPPORTED DEVICE MODAL / BADGE
// =============================================================================
const modalOverlay = document.getElementById('unsupported-device-modal');
const modalModeName = document.getElementById('modal-mode-name');
const modalSupportFlag = document.getElementById('modal-support-flag');
const modalReasonText = document.getElementById('modal-reason-text');
const specDevName = document.getElementById('spec-device-name');
const specOs = document.getElementById('spec-os-platform');
const specBrowser = document.getElementById('spec-browser');
const specGpu = document.getElementById('spec-gpu');
const specVrStatus = document.getElementById('spec-vr-status');
const specArStatus = document.getElementById('spec-ar-status');
const modalRecText = document.getElementById('modal-recommendation-text');

const btnCloseModal = document.getElementById('btn-close-device-modal');
const btnDismissModal = document.getElementById('btn-dismiss-modal');
const btnSwitchRec = document.getElementById('btn-switch-recommended');
const btnForceContinue = document.getElementById('btn-force-continue');

function getDescriptiveDeviceName() {
  const ua = navigator.userAgent;
  let model = '';
  let os = '';

  if (/Android/i.test(ua)) {
    const m = ua.match(/Android\s+([0-9.]+)/i);
    os = m ? `Android ${m[1]}` : 'Android';
    if (/Pixel\s+([0-9a-zA-Z\s]+)/i.test(ua)) {
      const pm = ua.match(/Pixel\s+([0-9a-zA-Z\s]+)/i);
      model = `Google Pixel ${pm[1].trim()}`;
    } else if (/SM-([A-Z0-9]+)/i.test(ua)) {
      const sm = ua.match(/SM-([A-Z0-9]+)/i);
      model = `Samsung Galaxy (SM-${sm[1]})`;
    } else if (/(Moto[^\s;)]+|Motorola[^\s;)]+)/i.test(ua)) {
      const mm = ua.match(/(Moto[^\s;)]+|Motorola[^\s;)]+)/i);
      model = mm[1];
    } else if (/(Redmi[^\s;)]+|Xiaomi[^\s;)]+)/i.test(ua)) {
      const xm = ua.match(/(Redmi[^\s;)]+|Xiaomi[^\s;)]+)/i);
      model = xm[1];
    } else if (/OnePlus[^\s;)]*/i.test(ua)) {
      model = 'OnePlus Device';
    } else {
      const am = ua.match(/Android[^;]+;\s*([^;)]+)\s*(?:Build|\))/i);
      if (am && am[1] && !/K/i.test(am[1].trim())) {
        model = am[1].trim();
      } else {
        model = 'Android Smartphone';
      }
    }
  } else if (/iPhone/i.test(ua)) {
    const im = ua.match(/OS\s+([0-9_]+)/i);
    os = im ? `iOS ${im[1].replace(/_/g, '.')}` : 'iOS';
    model = 'Apple iPhone';
  } else if (/iPad/i.test(ua)) {
    const im = ua.match(/OS\s+([0-9_]+)/i);
    os = im ? `iPadOS ${im[1].replace(/_/g, '.')}` : 'iPadOS';
    model = 'Apple iPad';
  } else if (/Quest|Oculus/i.test(ua)) {
    if (/Quest\s*3/i.test(ua)) model = 'Meta Quest 3';
    else if (/Quest\s*Pro/i.test(ua)) model = 'Meta Quest Pro';
    else if (/Quest\s*2/i.test(ua)) model = 'Meta Quest 2';
    else model = 'Meta Quest VR Headset';
    os = 'Meta Horizon OS';
  } else if (/Vision/i.test(ua)) {
    model = 'Apple Vision Pro';
    os = 'visionOS';
  } else if (/Windows/i.test(ua)) {
    model = 'Windows PC';
    os = 'Windows 10/11';
  } else if (/Macintosh|Mac OS X/i.test(ua)) {
    model = 'Apple Mac';
    os = 'macOS';
  } else if (/Linux/i.test(ua)) {
    model = 'Linux Desktop';
    os = 'Linux';
  } else {
    model = (detectedHardware.type === 'mobile') ? 'Mobile Device' : 'Desktop PC';
    os = detectedHardware.os || 'Unknown OS';
  }

  let gpu = detectedHardware.gpu || '';
  let gpuShort = '';
  if (gpu) {
    if (/Adreno\s*(?:\(TM\))?\s*([0-9]+)/i.test(gpu)) {
      gpuShort = 'Adreno ' + gpu.match(/Adreno\s*(?:\(TM\))?\s*([0-9]+)/i)[1];
    } else if (/Mali-([A-Z0-9]+)/i.test(gpu)) {
      gpuShort = 'Mali-' + gpu.match(/Mali-([A-Z0-9]+)/i)[1];
    } else if (/Apple\s*GPU/i.test(gpu)) {
      gpuShort = 'Apple GPU';
    } else if (/RTX\s*([0-9]+)/i.test(gpu)) {
      gpuShort = 'GeForce RTX ' + gpu.match(/RTX\s*([0-9]+)/i)[1];
    } else if (/GTX\s*([0-9]+)/i.test(gpu)) {
      gpuShort = 'GeForce GTX ' + gpu.match(/GTX\s*([0-9]+)/i)[1];
    } else if (/Radeon/i.test(gpu)) {
      gpuShort = 'AMD Radeon';
    } else if (/Intel/i.test(gpu)) {
      gpuShort = 'Intel Graphics';
    }
  }

  const details = [];
  if (os) details.push(os);
  if (gpuShort) details.push(gpuShort);
  if (details.length > 0) {
    return `${model} (${details.join(', ')})`;
  }
  return model;
}

async function detectHardwareDiagnostics() {
  try {
    let gl = null;
    try {
      if (typeof renderer !== 'undefined' && renderer && renderer.getContext) {
        gl = renderer.getContext();
      } else {
        const testCanvas = document.createElement('canvas');
        gl = testCanvas.getContext('webgl2') || testCanvas.getContext('webgl') || testCanvas.getContext('experimental-webgl');
      }
      if (gl) {
        const dbg = gl.getExtension('WEBGL_debug_renderer_info');
        if (dbg) {
          detectedHardware.gpu = gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL);
        }
      }
    } catch (e) {}

    const ua = navigator.userAgent;
    if (/Quest|Oculus/i.test(ua)) {
      detectedHardware.type = 'vr_hmd';
      detectedHardware.name = 'Meta Quest VR Headset';
      detectedHardware.os = 'Meta Horizon OS';
    } else if (/Vision/i.test(ua)) {
      detectedHardware.type = 'vr_hmd';
      detectedHardware.name = 'Apple Vision Pro';
      detectedHardware.os = 'visionOS';
    } else if (/Mobi|Android/i.test(ua)) {
      detectedHardware.type = 'mobile';
      detectedHardware.name = 'Android Smartphone';
      detectedHardware.os = 'Android';
      if (/Pixel/i.test(ua)) detectedHardware.name = 'Google Pixel';
      else if (/Samsung|SM-/i.test(ua)) detectedHardware.name = 'Samsung Galaxy';
    } else if (/iPhone|iPad/i.test(ua)) {
      detectedHardware.type = /iPad/i.test(ua) ? 'tablet' : 'mobile';
      detectedHardware.name = /iPad/i.test(ua) ? 'Apple iPad' : 'Apple iPhone';
      detectedHardware.os = 'iOS';
    } else {
      detectedHardware.type = 'desktop';
      detectedHardware.name = 'Desktop PC / Workstation';
      if (/Windows/i.test(ua)) detectedHardware.os = 'Windows 10/11';
      else if (/Macintosh/i.test(ua)) detectedHardware.os = 'macOS';
      else if (/Linux/i.test(ua)) detectedHardware.os = 'Linux';
    }

    if (/Chrome/i.test(ua) && !/Edg/i.test(ua) && !/OPR/i.test(ua)) detectedHardware.browser = 'Google Chrome';
    else if (/Edg/i.test(ua)) detectedHardware.browser = 'Microsoft Edge';
    else if (/Safari/i.test(ua) && !/Chrome/i.test(ua)) detectedHardware.browser = 'Apple Safari';
    else if (/Firefox/i.test(ua)) detectedHardware.browser = 'Mozilla Firefox';

    if (navigator.xr && typeof navigator.xr.isSessionSupported === 'function') {
      detectedHardware.vrSupported = await navigator.xr.isSessionSupported('immersive-vr').catch(() => false);
      detectedHardware.arSupported = await navigator.xr.isSessionSupported('immersive-ar').catch(() => false);
    }

    detectedHardware.descriptiveName = getDescriptiveDeviceName();
  } catch (err) {
    console.warn('[Hardware Detection] Detection warning:', err);
  }
}

async function reportUnsupportedDeviceTelemetry(descriptiveName, reason) {
  const payload = {
    action: 'report_unsupported',
    device_name: descriptiveName,
    device_type: detectedHardware.type,
    os_platform: detectedHardware.os,
    browser: detectedHardware.browser,
    gpu_renderer: detectedHardware.gpu,
    is_supported: 0,
    reason: reason,
    immersive_vr: detectedHardware.vrSupported,
    immersive_ar: detectedHardware.arSupported,
    has_touch: ('ontouchstart' in window) || navigator.maxTouchPoints > 0
  };

  const endpoints = [
    'https://api.calmchessgames.com/wormhole_device_api.php?action=report_unsupported',
    'https://api.calmchessgames.com/admin/wormhole_device_api.php?action=report_unsupported',
    'wormhole_device_api.php?action=report_unsupported',
    '../wormhole_device_api.php?action=report_unsupported',
    '../admin/wormhole_device_api.php?action=report_unsupported',
    'admin/wormhole_device_api.php?action=report_unsupported',
    '/wormhole_device_api.php?action=report_unsupported'
  ];

  for (const ep of endpoints) {
    try {
      const res = await fetch(ep, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res && res.ok) {
        console.log('[Wormhole XR] Successfully recorded unsupported device in database:', descriptiveName);
        break;
      }
    } catch (e) {}
  }
}

function showUnsupportedBadge(mode, reason, recommendedMode = 'desktop-xr', isFatal = false) {
  state.pendingRecommendedMode = recommendedMode;

  const modeTitles = {
    'desktop-xr': 'DESKTOP XR (6-DOF FLIGHT)',
    'desktop-vr': 'DESKTOP VR (PCVR / HMD)',
    'mobile-xr': 'MOBILE XR (WebXR / VR VIEWER)',
    'mobile-ar': 'MOBILE AR (ARCore CAMERA PASSTHROUGH)'
  };

  if (modalModeName) {
    modalModeName.textContent = isFatal ? 'UNSUPPORTED HARDWARE' : (modeTitles[mode] || mode.toUpperCase());
  }
  if (modalSupportFlag) {
    modalSupportFlag.textContent = isFatal ? 'DEVICE CANNOT RUN WORMHOLE XR' : 'INCOMPATIBLE / NOT SUPPORTED';
  }
  if (modalReasonText) {
    modalReasonText.textContent = reason || 'Hardware or browser capabilities do not meet the minimum requirements for this operating mode.';
  }

  const devDisplayName = detectedHardware.descriptiveName || detectedHardware.activeDeviceName || detectedHardware.name;
  if (specDevName) specDevName.textContent = devDisplayName;
  if (specOs) specOs.textContent = detectedHardware.os;
  if (specBrowser) specBrowser.textContent = detectedHardware.browser;
  if (specGpu) specGpu.textContent = detectedHardware.gpu;

  const specWebglStatus = document.getElementById('spec-webgl-status');
  if (specWebglStatus) {
    const glOk = checkWebGLSupport().supported;
    specWebglStatus.textContent = glOk ? '✓ ACCELERATED' : '✗ DISABLED / UNAVAILABLE';
    specWebglStatus.style.color = glOk ? 'var(--accent-green)' : 'var(--accent-alert)';
  }

  const vrReady = (detectedHardware.activeDeviceType === 'vr_hmd') || detectedHardware.vrSupported;
  const arReady = (detectedHardware.activeDeviceType === 'vr_hmd' || detectedHardware.activeDeviceName?.includes('ARCore') || detectedHardware.activeDeviceName?.includes('ARKit')) || detectedHardware.arSupported;

  if (specVrStatus) {
    specVrStatus.textContent = vrReady ? '✓ READY / SUPPORTED' : '✗ NOT CONNECTED / UNSUPPORTED';
    specVrStatus.style.color = vrReady ? 'var(--accent-green)' : 'var(--accent-alert)';
  }
  if (specArStatus) {
    specArStatus.textContent = arReady ? '✓ PASSTHROUGH CERTIFIED' : '✗ ARCore NOT AVAILABLE';
    specArStatus.style.color = arReady ? 'var(--accent-green)' : 'var(--accent-alert)';
  }

  if (modalRecText) {
    const recName = modeTitles[recommendedMode] || recommendedMode.toUpperCase();
    modalRecText.textContent = `Switch to ${recName}. This mode is fully accelerated and validated for your hardware profile.`;
  }

  if (btnSwitchRec) btnSwitchRec.style.display = isFatal ? 'none' : 'inline-flex';
  if (btnForceContinue) btnForceContinue.style.display = isFatal ? 'none' : 'inline-flex';

  const btnReturnCalmChess = document.getElementById('btn-return-calmchess');
  if (btnReturnCalmChess) {
    btnReturnCalmChess.style.display = 'inline-flex';
  }

  if (modalOverlay) modalOverlay.style.display = 'flex';
}

function hideUnsupportedBadge() {
  if (modalOverlay) modalOverlay.style.display = 'none';
}

if (btnCloseModal) {
  btnCloseModal.addEventListener('click', (e) => {
    e.preventDefault();
    window.location.href = 'https://calmchessgames.com';
  });
}
if (btnDismissModal) btnDismissModal.addEventListener('click', hideUnsupportedBadge);

// Helpers for orientation detection across mobile browsers & APIs
function isDeviceInPortrait() {
  if (screen.orientation && screen.orientation.type) {
    if (screen.orientation.type.startsWith('portrait')) return true;
    if (screen.orientation.type.startsWith('landscape')) return false;
  }
  if (typeof window.orientation === 'number') {
    if (window.orientation === 0 || window.orientation === 180) return true;
    if (Math.abs(window.orientation) === 90) return false;
  }
  if (window.matchMedia) {
    if (window.matchMedia('(orientation: portrait)').matches) return true;
    if (window.matchMedia('(orientation: landscape)').matches) return false;
  }
  return window.innerWidth < window.innerHeight;
}

function isDeviceInLandscape() {
  if (screen.orientation && screen.orientation.type) {
    if (screen.orientation.type.startsWith('landscape')) return true;
    if (screen.orientation.type.startsWith('portrait')) return false;
  }
  if (typeof window.orientation === 'number') {
    if (Math.abs(window.orientation) === 90) return true;
    if (window.orientation === 0 || window.orientation === 180) return false;
  }
  if (window.matchMedia) {
    if (window.matchMedia('(orientation: landscape)').matches) return true;
    if (window.matchMedia('(orientation: portrait)').matches) return false;
  }
  return window.innerWidth >= window.innerHeight;
}

// Dismiss or manage mobile fullscreen rotate advisory prompt
const btnDismissRotate = document.getElementById('btn-dismiss-rotate');
const btnCloseRotateTop = document.getElementById('btn-close-rotate-top');
const landscapePrompt = document.getElementById('landscape-rotate-prompt');

function dismissRotatePrompt() {
  if (landscapePrompt) {
    landscapePrompt.classList.remove('active');
    landscapePrompt.classList.add('dismissed');
    landscapePrompt.style.display = 'none';
  }
  document.body.classList.add('portrait-dismissed');
}

if (btnDismissRotate) {
  btnDismissRotate.addEventListener('click', dismissRotatePrompt);
}
if (btnCloseRotateTop) {
  btnCloseRotateTop.addEventListener('click', dismissRotatePrompt);
}

function handleOrientationPromptUpdate() {
  const isLandscape = isDeviceInLandscape();
  if (isLandscape) {
    if (landscapePrompt) {
      landscapePrompt.classList.remove('active');
      landscapePrompt.style.display = 'none';
    }
    document.body.classList.remove('portrait-dismissed');
    if (state.hasStarted) {
      centerWormholeOnScreen();
    }
  } else {
    // If during active gameplay flight the user rotates back to portrait, show rotate prompt unless dismissed
    if (state.hasStarted && landscapePrompt && !landscapePrompt.classList.contains('dismissed')) {
      landscapePrompt.classList.add('active');
      landscapePrompt.style.display = 'flex';
    }
  }
}

window.addEventListener('resize', handleOrientationPromptUpdate);
window.addEventListener('orientationchange', handleOrientationPromptUpdate);
if (screen.orientation && typeof screen.orientation.addEventListener === 'function') {
  screen.orientation.addEventListener('change', handleOrientationPromptUpdate);
}

// Close on backdrop overlay click or ESC key
if (modalOverlay) {
  modalOverlay.addEventListener('click', (e) => {
    if (e.target === modalOverlay) {
      window.location.href = 'https://calmchessgames.com';
    }
  });
}
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && modalOverlay && modalOverlay.style.display === 'flex') {
    window.location.href = 'https://calmchessgames.com';
  }
});

if (btnSwitchRec) {
  btnSwitchRec.addEventListener('click', () => {
    hideUnsupportedBadge();
    const sel = document.getElementById('select-mode');
    if (sel) {
      sel.value = state.pendingRecommendedMode;
      handleModeChange(state.pendingRecommendedMode, true);
    }
  });
}

if (btnForceContinue) {
  btnForceContinue.addEventListener('click', () => {
    hideUnsupportedBadge();
    activateModeParameters(state.xrMode);
  });
}
// =============================================================================
// =============================================================================
// STAGE & DEVICE LEVEL PROGRESSION & CUSTOMIZATION MANAGER
// =============================================================================

function getDeviceTypeFromMode(mode) {
  if (mode === 'desktop-vr') return 'vr';
  if (mode === 'mobile-ar') return 'arcore';
  if (mode === 'mobile-xr') return 'mobile';
  return 'desktop';
}

function applyColorTarget(targetColor, val) {
  if (!targetColor || val === undefined || val === null) return;
  if (val && val.isColor) {
    targetColor.copy(val);
  } else if (typeof val === 'number') {
    targetColor.setHex(val);
  } else if (typeof val === 'string') {
    targetColor.setStyle(val);
  }
}

function getEngineApi() {
  return {
    state,
    CONFIG,
    scene,
    camera,
    cameraRig,
    controllers,
    controllerGrips,
    controllerLasers,
    renderer,
    audioMgr,
    weaponsSystem,
    starfield,
    floatingDust,
    wormholeCorona,
    accretionDiskMesh,
    accretionDiskMesh2,
    accretionUniforms,
    secondaryDiskMaterial,
    photonSphere,
    photonRingMaterial,
    photonRingUniforms,
    horizonMesh,
    shockwaves,
    particleSystem,
    particleMaterial,
    activeWormholeGraphic,
    activeSunGraphic,
    getWormholeGraphic: () => activeWormholeGraphic,
    setWormholeGraphic: (wg) => {
      if (wg) {
        activeWormholeGraphic = wg;
        if (typeof window !== 'undefined') window.activeWormholeGraphic = wg;
      }
    },
    getSunGraphic: () => activeSunGraphic,
    setSunGraphic: (sg) => {
      if (sg) {
        activeSunGraphic = sg;
        if (typeof window !== 'undefined') window.activeSunGraphic = sg;
      }
    },
    keySunLight,
    hemiSpaceLight,
    cockpitHeadlight,
    ambientLight,
    wormholeCoreLight,
    secondaryLight,
    compositeShader,
    centerWormholeOnScreen,
    alignToWormhole,
    fireLaserBeam,
    triggerWarpJump,
    execute180Turn,
    execute360Turn,
    cancelTurn,
    showToast,
    xrBaseHmdPos,
    isXrBasePoseCaptured: () => xrBasePoseCaptured,
    setXrBasePoseCaptured: (val) => { xrBasePoseCaptured = !!val; },
    resetXrBasePose: () => {
      xrBasePoseCaptured = false;
      xrBaseHmdPos.set(0, 0, 0);
    },
    registerVrFrameHook: (hookFn) => {
      activeVrFrameHook = typeof hookFn === 'function' ? hookFn : null;
    },
    setHudStatus: (statusText) => {
      const hudStatus = document.getElementById('hud-status');
      if (hudStatus) hudStatus.textContent = statusText;
    },
    setThemeColors: (visual) => {
      if (!visual) return;
      const primaryColor = visual.primaryColor || (visual.colors && visual.colors.primary);
      const glowColor = visual.glowColor || (visual.colors && visual.colors.glow) || 'rgba(0, 240, 255, 0.45)';
      const panelBg = visual.panelBg || (visual.colors && visual.colors.panelBg);
      const panelBorder = visual.panelBorder || (visual.colors && visual.colors.panelBorder);
      if (primaryColor) {
        document.documentElement.style.setProperty('--cyan-neon', primaryColor);
        document.documentElement.style.setProperty('--cyan-glow', glowColor);
      }
      if (panelBg) {
        document.documentElement.style.setProperty('--panel-bg', panelBg);
      }
      if (panelBorder) {
        document.documentElement.style.setProperty('--panel-border', panelBorder);
      }
      if (typeof activeWormholeGraphic !== 'undefined' && activeWormholeGraphic && typeof activeWormholeGraphic.applyTheme === 'function') {
        activeWormholeGraphic.applyTheme(visual);
      }
      const uniforms = visual.uniforms || visual.shaderUniforms;
      if (uniforms) {
        if (typeof accretionUniforms !== 'undefined' && accretionUniforms) {
          applyColorTarget(accretionUniforms.uColorEdge && accretionUniforms.uColorEdge.value, uniforms.uColorEdge);
          applyColorTarget(accretionUniforms.uColorCore && accretionUniforms.uColorCore.value, uniforms.uColorCore);
          applyColorTarget(accretionUniforms.uColorHot && accretionUniforms.uColorHot.value, uniforms.uColorHot);
        }
        if (typeof secondaryDiskMaterial !== 'undefined' && secondaryDiskMaterial && secondaryDiskMaterial.uniforms && uniforms.uColorEdge) {
          applyColorTarget(secondaryDiskMaterial.uniforms.uColorEdge && secondaryDiskMaterial.uniforms.uColorEdge.value, uniforms.uColorEdge);
        }
        if (typeof photonRingMaterial !== 'undefined' && photonRingMaterial && photonRingMaterial.uniforms && photonRingMaterial.uniforms.uHaloColor && uniforms.uHaloColor) {
          applyColorTarget(photonRingMaterial.uniforms.uHaloColor.value, uniforms.uHaloColor);
        }
      }
      const lights = visual.lights || visual.lighting;
      if (lights) {
        if (typeof ambientLight !== 'undefined' && ambientLight && lights.ambient) {
          applyColorTarget(ambientLight.color, lights.ambient);
        }
        if (typeof wormholeCoreLight !== 'undefined' && wormholeCoreLight && lights.center) {
          applyColorTarget(wormholeCoreLight.color, lights.center);
        }
        if (typeof wormholeCenterLight !== 'undefined' && wormholeCenterLight && lights.center) {
          applyColorTarget(wormholeCenterLight.color, lights.center);
        }
        if (typeof secondaryLight !== 'undefined' && secondaryLight && lights.center) {
          applyColorTarget(secondaryLight.color, lights.center);
        }
      }
    },
    setFlightConfig: (flight) => {
      if (!flight) return;
      if (flight.speed) CONFIG.flightSpeed = flight.speed;
      if (flight.boostMultiplier) CONFIG.boostMultiplier = flight.boostMultiplier;
      if (flight.pitchSpeed) CONFIG.pitchSpeed = flight.pitchSpeed;
      if (flight.yawSpeed) CONFIG.yawSpeed = flight.yawSpeed;
    },
    setWeapons: (weaponsConfig) => {
      if (!weaponsConfig || !weaponsSystem) return;
      if (weaponsConfig.initial) {
        const initWpn = weaponsConfig.initial;
        const initData = {
          id: initWpn.id,
          name: initWpn.name,
          shortName: (initWpn.name || initWpn.id).toUpperCase(),
          icon: initWpn.icon || '⚡',
          colorHex: initWpn.color ? parseInt(initWpn.color.replace('#', '0x'), 16) : 0xffd166,
          cssColor: initWpn.color || '#ffd166',
          glowColor: initWpn.glowColor || hexToRgbaString(initWpn.color || '#ffd166', 0.65),
          energyCost: initWpn.energy_drain_pct !== undefined ? parseFloat(initWpn.energy_drain_pct) : 15,
          canOverheat: initWpn.can_overheat !== undefined ? (parseInt(initWpn.can_overheat) !== 0) : true,
          cooldownDurationSec: initWpn.cooldown_seconds !== undefined ? parseFloat(initWpn.cooldown_seconds) : 6,
          damagePerHit: initWpn.damage_per_hit || initWpn.damage || 1,
          bulletSpeed: initWpn.bullet_speed || 800,
          boltLength: 12.0,
          boltRadius: 0.20,
          bulletLifetime: 2.8,
          bulletLightIntensity: 5.0,
          description: initWpn.description || '',
          stageUnlocked: currentActiveStage,
          isInitialWeapon: true,
          acquired: true,
          isAvailable: true
        };
        if (!weaponsSystem.weapons[initWpn.id]) {
          weaponsSystem.registerWeapon(initData);
        } else {
          Object.assign(weaponsSystem.weapons[initWpn.id], initData);
        }
        if (typeof weaponsSystem.equipWeapon === 'function') {
          weaponsSystem.equipWeapon(initWpn.id);
        }
      }
      if (Array.isArray(weaponsConfig.acquirable) && weaponsSystem) {
        for (const acq of weaponsConfig.acquirable) {
          const isAcq = acq.acquire_event === 'default_start' || (state.unlockedEvents && state.unlockedEvents[acq.acquire_event]);
          const acqData = {
            id: acq.id,
            name: acq.name,
            shortName: (acq.name || acq.id).toUpperCase(),
            icon: acq.icon || '🔫',
            colorHex: acq.color ? parseInt(acq.color.replace('#', '0x'), 16) : 0x00f0ff,
            cssColor: acq.color || '#00f0ff',
            glowColor: acq.glowColor || hexToRgbaString(acq.color || '#00f0ff', 0.65),
            energyCost: acq.energy_drain_pct !== undefined ? parseFloat(acq.energy_drain_pct) : 15,
            canOverheat: acq.can_overheat !== undefined ? (parseInt(acq.can_overheat) !== 0) : true,
            cooldownDurationSec: acq.cooldown_seconds !== undefined ? parseFloat(acq.cooldown_seconds) : 6,
            damagePerHit: acq.damage_per_hit || acq.damage || 1,
            bulletSpeed: acq.bullet_speed || 700,
            boltLength: 10.0,
            boltRadius: 0.18,
            bulletLifetime: 2.5,
            bulletLightIntensity: 4.0,
            description: acq.description || '',
            stageUnlocked: currentActiveStage,
            isAcquirable: true,
            acquireEvent: acq.acquire_event,
            acquired: !!isAcq,
            isAvailable: !!isAcq
          };
          if (!weaponsSystem.weapons[acq.id]) {
            weaponsSystem.registerWeapon(acqData);
          } else {
            Object.assign(weaponsSystem.weapons[acq.id], acqData);
          }
        }
      }
      weaponsSystem.updateCrosshairWeaponRing();
      weaponsSystem.notify();
      if (typeof renderWeaponWheel === 'function') {
        renderWeaponWheel();
      }
      if (weaponsSystem && typeof weaponsSystem.updateWeaponsTabUI === 'function') {
        weaponsSystem.updateWeaponsTabUI();
      }
    },
    setEnemies: (enemiesConfig) => {
      // Preserve live database enemy profiles ONLY if they belong to the currently active stage
      if (
        window.activeStageEnemiesStageLevel === currentActiveStage &&
        Array.isArray(window.activeStageEnemies) &&
        window.activeStageEnemies.length > 0 &&
        window.activeStageEnemies.some(e => e && e.custom_from_db)
      ) {
        console.log('[Wormhole XR Engine] Preserving live database enemy profiles with custom models/assets.');
        return;
      }
      window.activeStageEnemies = Array.isArray(enemiesConfig) ? enemiesConfig : [];
      state.stageEnemies = window.activeStageEnemies;
      window.activeStageEnemiesStageLevel = currentActiveStage;
      if (typeof updateTacticalEnemiesUI === 'function') {
        updateTacticalEnemiesUI(window.activeStageEnemies);
      }
    },
    setPowerups: (powerupsConfig) => {
      if (
        window.activeStagePowerupsStageLevel === currentActiveStage &&
        Array.isArray(window.activeStagePowerups) &&
        window.activeStagePowerups.length > 0 &&
        window.activeStagePowerups.some(p => p && p.custom_from_db)
      ) {
        console.log('[Wormhole XR Engine] Preserving live database powerups for active stage.');
        return;
      }
      window.activeStagePowerups = Array.isArray(powerupsConfig) ? powerupsConfig : [];
      state.stagePowerups = window.activeStagePowerups;
      window.activeStagePowerupsStageLevel = currentActiveStage;
    },
    setEnvironment: (envConfig) => {
      if (
        window.activeEnvironmentStageLevel === currentActiveStage &&
        window.activeEnvironmentConfig &&
        window.activeEnvironmentConfig.custom_from_db
      ) {
        console.log('[Wormhole XR Engine] Preserving live database environment for active stage.');
        return;
      }
      window.activeEnvironmentConfig = envConfig || null;
      window.activeEnvironmentStageLevel = currentActiveStage;
      if (envConfig && typeof CONFIG !== 'undefined') {
        if (envConfig.eventHorizonRadius !== undefined && !isNaN(parseFloat(envConfig.eventHorizonRadius))) {
          CONFIG.eventHorizonRadius = parseFloat(envConfig.eventHorizonRadius);
        }
        if (envConfig.accretionDiskRadius !== undefined && !isNaN(parseFloat(envConfig.accretionDiskRadius))) {
          CONFIG.accretionDiskRadius = parseFloat(envConfig.accretionDiskRadius);
        }
        if (envConfig.rotationSpeed !== undefined && !isNaN(parseFloat(envConfig.rotationSpeed))) {
          CONFIG.rotationSpeed = parseFloat(envConfig.rotationSpeed);
        }
        if (envConfig.particleCount !== undefined && !isNaN(parseInt(envConfig.particleCount))) {
          CONFIG.particleCount = Math.max(0, parseInt(envConfig.particleCount));
        }
      }
    },
    setWaves: (waves, options = {}) => {
      const stageLvl = Number(options.stage_level || currentActiveStage) || 1;
      if (Array.isArray(waves) && waves.length === STAGE_TOTAL_WAVES && options.preserveCustom === true) {
        state.stageWaves = waves;
        state.totalWaves = waves.length;
      } else if (!Array.isArray(state.stageWaves) || state.stageWaves.length !== STAGE_TOTAL_WAVES || options.forceRegenerate === true) {
        regenerateStageWavesForPlay(stageLvl);
      }
      state.totalWaves = STAGE_TOTAL_WAVES;
      state.currentWave = 0;
      console.log(`[Wormhole XR Engine] Stage waves initialized: ${state.totalWaves} randomized waves (plan: ${state.stageWavePlanId})`);
    },
    generateRandomStageWaves: (stageLevel = null) => generateRandomStageWaves(stageLevel || currentActiveStage),
    regenerateStageWaves: (stageLevel = null) => regenerateStageWavesForPlay(stageLevel || currentActiveStage),
    spawnWaveEnemies: (count, waveConfig, enemyPool) => {
      return spawnEnemyWaveFromPool(count, waveConfig, enemyPool);
    },
    spawnEnemyWaveFromPool: (count, waveConfig, enemyPool) => {
      return spawnEnemyWaveFromPool(count, waveConfig, enemyPool);
    },
    getWaves: () => state.stageWaves,
    getCurrentWave: () => state.currentWave,
    getTotalWaves: () => state.totalWaves,
    getWaveStartTime: () => state.waveStartTime,
    setStageObjectives: (objectives) => {
      state.activeStageObjectives = Array.isArray(objectives) ? objectives : [];
      if (typeof renderStageObjectivesUI === 'function') {
        renderStageObjectivesUI();
      }
    },
    setDeviceControls: (controls) => {
      if (!controls) return;
      const showVirtual = typeof parseControlBoolean === 'function'
        ? parseControlBoolean(controls.showVirtualJoysticks, false)
        : (controls.showVirtualJoysticks === true || controls.showVirtualJoysticks === 'true');
      const enableLock = typeof parseControlBoolean === 'function'
        ? parseControlBoolean(controls.enablePointerLock, currentActiveDeviceType === 'desktop')
        : (controls.enablePointerLock === undefined
          ? (currentActiveDeviceType === 'desktop')
          : (controls.enablePointerLock === true || controls.enablePointerLock === 'true'));
      const rawReleaseSnap = (controls.releaseLeftStickSnapsToCenterAimGrid !== undefined)
        ? controls.releaseLeftStickSnapsToCenterAimGrid
        : controls.tapLeftStickSnapsToCenterAimGrid;
      const enableMobileLeftPadCenterSnap = typeof parseControlBoolean === 'function'
        ? parseControlBoolean(rawReleaseSnap, currentActiveDeviceType === 'mobile' && showVirtual)
        : (rawReleaseSnap === undefined
          ? (currentActiveDeviceType === 'mobile' && showVirtual)
          : (rawReleaseSnap === true || rawReleaseSnap === 'true'));
      state.desktopPointerLockEnabled = enableLock;
      const isMobileDev = (currentActiveDeviceType === 'mobile' || state.xrMode === 'mobile-xr');
      state.mobileLeftPadTapCenterSnapEnabled = isMobileDev ? enableMobileLeftPadCenterSnap : false;
      if (isMobileDev && controls.aimGridSpeedCurve && typeof controls.aimGridSpeedCurve === 'object') {
        setMobileAimGridSpeedCurve(controls.aimGridSpeedCurve);
      }
      if (isMobileDev) {
        const autoFs = controls.autoFullscreenOnLaunch !== undefined
          ? (typeof parseControlBoolean === 'function' ? parseControlBoolean(controls.autoFullscreenOnLaunch, true) : (controls.autoFullscreenOnLaunch === true || controls.autoFullscreenOnLaunch === 'true'))
          : true;
        const autoFsSplash = controls.autoFullscreenOnSplash !== undefined
          ? (typeof parseControlBoolean === 'function' ? parseControlBoolean(controls.autoFullscreenOnSplash, true) : (controls.autoFullscreenOnSplash === true || controls.autoFullscreenOnSplash === 'true'))
          : true;
        const exitOnX = controls.exitFullscreenOnXButton !== undefined
          ? (typeof parseControlBoolean === 'function' ? parseControlBoolean(controls.exitFullscreenOnXButton, true) : (controls.exitFullscreenOnXButton === true || controls.exitFullscreenOnXButton === 'true'))
          : true;
        const xReturnsHome = controls.xButtonExitsFullscreenAndReturnsHome !== undefined
          ? (typeof parseControlBoolean === 'function' ? parseControlBoolean(controls.xButtonExitsFullscreenAndReturnsHome, true) : (controls.xButtonExitsFullscreenAndReturnsHome === true || controls.xButtonExitsFullscreenAndReturnsHome === 'true'))
          : true;
        const swipeToggles = controls.swipeLeftTogglesFullscreen !== undefined
          ? (typeof parseControlBoolean === 'function' ? parseControlBoolean(controls.swipeLeftTogglesFullscreen, true) : (controls.swipeLeftTogglesFullscreen === true || controls.swipeLeftTogglesFullscreen === 'true'))
          : (controls.exitFullscreenOnSwipeLeft !== undefined
            ? (typeof parseControlBoolean === 'function' ? parseControlBoolean(controls.exitFullscreenOnSwipeLeft, true) : (controls.exitFullscreenOnSwipeLeft === true || controls.exitFullscreenOnSwipeLeft === 'true'))
            : true);
        setMobileAutoFullscreenConfig({
          enabled: autoFs,
          autoFullscreenOnSplash: autoFsSplash,
          exitOnX,
          xButtonReturnsHome: xReturnsHome,
          exitOnSwipeLeft: swipeToggles,
          swipeLeftTogglesFullscreen: swipeToggles
        });
      } else {
        setMobileAutoFullscreenConfig({ enabled: false });
      }
      const aimStick = document.getElementById('aim-stick-zone');
      const touchThrottle = document.getElementById('touch-throttle-zone');
      if (aimStick) aimStick.style.display = showVirtual ? 'flex' : 'none';
      if (touchThrottle) touchThrottle.style.display = showVirtual ? 'flex' : 'none';
      if (!showVirtual && currentActiveDeviceType === 'desktop') {
        document.body.classList.remove('show-touch-controls');
      }
      if (enableLock && !isMobileInUse()) {
        if (typeof armDesktopPointerCaptureForStage === 'function') {
          armDesktopPointerCaptureForStage('setDeviceControls');
        }
      } else if (!enableLock && document.pointerLockElement) {
        if (typeof releaseCrosshairCapture === 'function') {
          releaseCrosshairCapture('controls-disabled');
        }
      }
    },
    requestCrosshairCapture: (forceInXr = false, opts = {}) => requestCrosshairCapture(forceInXr, opts),
    releaseCrosshairCapture: (reason = 'stage') => releaseCrosshairCapture(reason),
    armDesktopPointerCapture: (reason = 'stage') => armDesktopPointerCaptureForStage(reason),
    isPointerLocked: () => isContainerPointerLocked(),
    isMobileInUse: () => isMobileInUse(),
    isMobileLeftPadTapCenterSnapActive: () => isMobileLeftPadTapCenterSnapActive(),
    setMobileLeftPadTapCenterSnap: (enabled) => setMobileLeftPadTapCenterSnap(enabled),
    setMobileAimGridSpeedCurve: (curve) => setMobileAimGridSpeedCurve(curve),
    computeMobileEdgeTaperedAimMetrics: (x, y, baseMult) => computeMobileEdgeTaperedAimMetrics(x, y, baseMult),
    snapCrosshairToCenterAimGrid: (opts = {}) => snapCrosshairToCenterAimGrid(opts),
    setMobileAutoFullscreenConfig: (cfg) => setMobileAutoFullscreenConfig(cfg),
    requestMobileAutoFullscreen: (reason = 'stage') => requestMobileAutoFullscreen(reason),
    exitMobileFullscreen: (reason = 'stage', opts = {}) => exitMobileFullscreen(reason, opts),
    toggleMobileFullscreen: (reason = 'swipe-left') => toggleMobileFullscreen(reason),
    exitFullscreenAndQuitGame: (reason = 'x-button') => exitFullscreenAndQuitGame(reason),
    isMobileFullscreenActive: () => isMobileFullscreenActive(),
    isMobileAutoFullscreenEnabled: () => isMobileAutoFullscreenEnabled(),
    getCanvasContainer: () => container,
    setSpinAudioEnabled: (enabled) => {
      if (audioMgr && typeof audioMgr.setSpinAudioEnabled === 'function') {
        audioMgr.setSpinAudioEnabled(enabled);
      }
    },
    setAudioConfig: (audioConfig) => {
      if (!audioConfig) {
        if (audioMgr) audioMgr.setSpinAudioEnabled(true);
        return;
      }
      const enabled = audioConfig.enableCoilAudio !== false && audioConfig.spin180Sound !== null;
      if (audioMgr) audioMgr.setSpinAudioEnabled(enabled);
    },
    THREE,
    MeshPool,
    StageObjectPool,
    getObjectPool: () => currentStageObjectPool,
    stageObjectPool: () => currentStageObjectPool,
    getProceduralEnemyPool: (enemyConfig = null) => {
      if (!currentStageObjectPool) return null;
      if (typeof currentStageObjectPool.getProceduralEnemyPool === 'function') {
        return currentStageObjectPool.getProceduralEnemyPool(enemyConfig);
      }
      return currentStageObjectPool.proceduralEnemyPool || null;
    },
    getProceduralEnemyPools: () => {
      if (!currentStageObjectPool) return null;
      if (typeof currentStageObjectPool.getProceduralEnemyPools === 'function') {
        return currentStageObjectPool.getProceduralEnemyPools();
      }
      if (currentStageObjectPool.proceduralEnemyPoolsByType) {
        return currentStageObjectPool.proceduralEnemyPoolsByType;
      }
      if (currentStageObjectPool.proceduralEnemyPools) {
        return currentStageObjectPool.proceduralEnemyPools;
      }
      return currentStageObjectPool.proceduralEnemyPool || null;
    },
    setEnemyMovementHandler: (fn) => { activeEnemyMovementHandler = fn; },
    setEnemyWeaponHandler: (fn) => { activeEnemyWeaponHandler = fn; },
    setStageWaveHandler: (fn) => { activeStageWaveHandler = fn; },
    setStageEventHandlers: (handlers) => { activeStageEventHandlers = handlers; },
    setStageEventHandler: (fn) => { activeStageEventHandler = fn; },
    getEnemyBolts: () => enemyBolts,
    getActiveEnemies: () => active3DEnemies,
    checkEventPowerupAppearance: (eventName) => { if (typeof checkEventPowerupAppearance === 'function') checkEventPowerupAppearance(eventName); },
    triggerStageEvent: (eventName, data) => triggerAcquireEvent(eventName, data),
    triggerAcquireEvent: (eventName, data) => triggerAcquireEvent(eventName, data)
  };
}

function resetStageEnvironmentVisuals() {
  if (typeof wormholeEnvEffectGroup !== 'undefined' && wormholeEnvEffectGroup) {
    while (wormholeEnvEffectGroup.children.length > 0) {
      const c = wormholeEnvEffectGroup.children[0];
      wormholeEnvEffectGroup.remove(c);
      try { disposeMeshHierarchy(c); } catch (e) {}
    }
  }
  if (typeof customEnvironmentModelGroup !== 'undefined' && customEnvironmentModelGroup) {
    while (customEnvironmentModelGroup.children.length > 0) {
      const c = customEnvironmentModelGroup.children[0];
      customEnvironmentModelGroup.remove(c);
      try { disposeMeshHierarchy(c); } catch (e) {}
    }
  }
  if (typeof customEnvironmentCoronaSprite !== 'undefined' && customEnvironmentCoronaSprite) {
    customEnvironmentCoronaSprite.visible = false;
  }
  CONFIG.eventHorizonRadius = 7.2;
  CONFIG.accretionDiskRadius = 36.0;
  CONFIG.rotationSpeed = 0.85;
  if (typeof activeWormholeGraphic !== 'undefined' && activeWormholeGraphic && typeof activeWormholeGraphic.resetScale === 'function') {
    activeWormholeGraphic.resetScale();
  }
  if (typeof horizonMesh !== 'undefined' && horizonMesh) horizonMesh.scale.set(1, 1, 1);
  if (typeof photonSphere !== 'undefined' && photonSphere) photonSphere.scale.set(1, 1, 1);
  if (typeof photonRingMesh !== 'undefined' && photonRingMesh) photonRingMesh.scale.set(1, 1, 1);
  if (typeof accretionDiskMesh !== 'undefined' && accretionDiskMesh) accretionDiskMesh.scale.set(1, 1, 1);
  if (typeof accretionDiskMesh2 !== 'undefined' && accretionDiskMesh2) accretionDiskMesh2.scale.set(1, 1, 1);
}

async function loadStageDeviceModule(stageLevel = 1, deviceType = 'desktop', transitionSeq = null) {
  const mySeq = (transitionSeq !== null && transitionSeq !== undefined)
    ? transitionSeq
    : ++activeStageTransitionSeq;

  const stage = STAGE_REGISTRY[stageLevel] || {
    level: stageLevel,
    name: `Stage ${stageLevel}`,
    slug: `stage_${stageLevel}`
  };
  currentActiveStage = stage.level;
  currentActiveDeviceType = deviceType;

  // Clear stale per-stage arrays and reset stage defaults before async module import
  window.activeStageEnemies = [];
  state.stageEnemies = [];
  window.activeStageEnemiesStageLevel = null;
  window.activeStagePowerups = [];
  state.stagePowerups = [];
  window.activeStageConfig = null;
  state.stageRequiredKills = (stage.level === 1) ? 20 : 10;
  state.stageTargetDistance = (stage.level === 1) ? 65000 : 50000;
  state.stageRequiredWaves = (stage.level === 1) ? 10 : 0;
  state.stageMissionBriefing = '';
  state.activeStageObjectives = [];
  regenerateStageWavesForPlay(stage.level);
  resetStageEnvironmentVisuals();

  // Dynamic cache-busting timestamp guarantees browser fetches & executes fresh stage JS on every switch/reload
  const timestamp = Date.now();
  const scriptRelative = `../${deviceType}/${stage.slug}_${deviceType}.js?t=${timestamp}`;
  const directPath = `./${deviceType}/${stage.slug}_${deviceType}.js?t=${timestamp}`;
  console.log(`[Wormhole XR Engine] Dynamically loading stage device script: ${scriptRelative}`);

  try {
    let mod = null;
    try {
      mod = await import(scriptRelative);
    } catch (e1) {
      try {
        mod = await import(directPath);
      } catch (e2) {
        console.warn(`[Wormhole XR Engine] Dynamic import fallback for ${stage.slug}:`, e2);
      }
    }
    if (mySeq !== activeStageTransitionSeq) {
      console.log(`[Wormhole XR Engine] Cancelled stale Stage ${stage.level} load (seq ${mySeq} < ${activeStageTransitionSeq}).`);
      return null;
    }

    activeStageModule = mod;
    activeVrFrameHook = null;
    activeEnemyMovementHandler = null;
    activeEnemyWeaponHandler = null;
    activeStageEventHandlers = null;
    activeStageEventHandler = null;
    activeStageWaveHandler = null;

    const api = getEngineApi();
    const activeCfg = (mod && mod.stageConfig) ? mod.stageConfig : (mod && mod.default && mod.default.stageConfig) ? mod.default.stageConfig : null;
    window.activeStageConfig = activeCfg || stage;

    // -------------------------------------------------------------------------
    // 1. PRELOAD ALL STAGE 3D MODELS (ENEMIES, WEAPONS, OVERLAY) BEFORE POOL INIT
    // -------------------------------------------------------------------------
    try {
      const enemiesToPreload = (activeCfg && activeCfg.enemies) ||
        (window.activeStageEnemies) ||
        (STAGE_REGISTRY[stage.level] && STAGE_REGISTRY[stage.level].enemies) ||
        [];
      const preloadUrls = [];
      for (const ec of enemiesToPreload) {
        if (!ec) continue;
        if (ec.model_3d_url) preloadUrls.push(ec.model_3d_url);
        if (ec.weapon_model_url) preloadUrls.push(ec.weapon_model_url);
        if (ec.weaponModelUrl) preloadUrls.push(ec.weaponModelUrl);
        if (Array.isArray(ec.weapons)) {
          for (const w of ec.weapons) {
            if (w && w.model_url) preloadUrls.push(w.model_url);
          }
        }
      }
      if (stage.level === 1 && !enemiesToPreload.some(ec => ec && ec.procedural_model_url)) {
        preloadUrls.push(
          `${deviceType}/warp_origin_images/drone_phase_interceptor_3.glb`,
          `${deviceType}/warp_origin_images/recon_drone_2.8m.glb`
        );
      }
      const uniquePreloadUrls = [...new Set(preloadUrls.filter(Boolean))];
      if (uniquePreloadUrls.length > 0) {
        console.log(`[Wormhole XR Engine] Preloading ${uniquePreloadUrls.length} custom 3D models for Stage ${stage.level}...`);
        await Promise.race([
          Promise.all(uniquePreloadUrls.map(u => preload3DAssetModel(u))),
          new Promise(resolve => setTimeout(resolve, 3000))
        ]);
        if (mySeq !== activeStageTransitionSeq) {
          console.log(`[Wormhole XR Engine] Cancelled stale Stage ${stage.level} load after preload.`);
          return null;
        }
        console.log(`[Wormhole XR Engine] All 3D models preloaded and cached for Stage ${stage.level}.`);
      }
    } catch (preloadErr) {
      console.warn('[Wormhole XR Engine] 3D model preloading warning:', preloadErr);
    }

    // -------------------------------------------------------------------------
    // 1B. LOAD DEVICE-LOCAL PROCEDURAL ENEMY GRAPHICS MODULES (<device>/<stage>_images/*.js)
    // Ensures all procedural enemy graphics used to populate pools come from
    // their respective mobile/desktop/vr/arcore <stage>_images folders.
    // -------------------------------------------------------------------------
    try {
      await loadDeviceProceduralEnemyBuilders(deviceType);
    } catch (procLoadErr) {
      console.warn('[Wormhole XR Engine] Device procedural enemy builder preload warning:', procLoadErr);
    }

    if (mySeq !== activeStageTransitionSeq) return null;

    // -------------------------------------------------------------------------
    // 2. INITIALIZE STAGE OBJECT POOL (INCLUDING FULL-SCREEN OVERLAY POOL) FIRST
    // Guarantees full-screen overlay, enemies, and weapons are pre-allocated in
    // the pool before mod.applyStage(api) executes.
    // -------------------------------------------------------------------------
    try {
      // Preserve live shield/health/decals across mid-stage device switches (e.g., entering VR/AR)
      if (!isStageTransitionInProgress && !pendingCarryoverSessionForNextOverlay && state.hasStarted && !state.isGameOver) {
        const liveOverlay = (typeof window !== 'undefined' && typeof window.getActiveCockpitCracksOverlay === 'function' ? window.getActiveCockpitCracksOverlay() : null)
          || activeCockpitOverlayRoot
          || (currentStageObjectPool && currentStageObjectPool.cockpitCracksMesh);
        if (liveOverlay) {
          saveWormholeStageCarryoverSession({
            overlay: liveOverlay,
            completedStage: currentActiveStage,
            nextStage: stage.level,
            deviceType,
            syncServer: false
          });
        }
      }
      if (currentStageObjectPool) {
        if (typeof currentStageObjectPool.dispose === 'function') {
          currentStageObjectPool.dispose();
        } else if (typeof currentStageObjectPool.despawnAll === 'function') {
          currentStageObjectPool.despawnAll();
        }
        currentStageObjectPool = null;
        window.stageObjectPool = null;
        window.stageProceduralEnemyPool = null;
        window.stageProceduralEnemyPools = null;
        window.stagePhaseInterceptorEnemyPool = null;
        window.stageReconDroneEnemyPool = null;
        window.stageRelativisticEnemyShipPool = null;
        window.stageQuantumDreadnoughtPool = null;
        window.stageSingularityOverlordPool = null;
        window.stageSector6InterceptorPool = null;
        window.stageSector6ReconDronePool = null;
      }
      // Prioritize the device-local pool module so each device populates from its own <stage>_images/*.js
      const candidatePoolPaths = [
        `../${deviceType}/${stage.slug}_pool.js?t=${timestamp}`,
        `./${deviceType}/${stage.slug}_pool.js?t=${timestamp}`,
        `./${stage.slug}_pool.js?t=${timestamp}`,
        `../js/${stage.slug}_pool.js?t=${timestamp}`
      ];
      let poolMod = null;
      for (const pPath of candidatePoolPaths) {
        try {
          poolMod = await import(pPath);
          if (poolMod) {
            console.log(`[Wormhole XR Engine] Successfully loaded stage pool from: ${pPath}`);
            break;
          }
        } catch (poolImportErr) {
          console.warn(`[Wormhole XR Engine] Stage pool candidate import failed (${pPath}):`, poolImportErr);
        }
      }

      if (mySeq !== activeStageTransitionSeq) return null;

      const stagePoolCfg = activeCfg || (STAGE_REGISTRY[stage.level] ? { ...STAGE_REGISTRY[stage.level], enemies: window.activeStageEnemies } : stage);
      const stageOverlaySetupHook = (mod && typeof mod.setupCockpitCracksHierarchy === 'function')
        ? (root) => mod.setupCockpitCracksHierarchy(root, false)
        : (mod && mod.default && typeof mod.default.setupCockpitCracksHierarchy === 'function')
          ? (root) => mod.default.setupCockpitCracksHierarchy(root, false)
          : null;

      let newPool = null;
      const createPoolFn = (poolMod && (poolMod.createStagePool || poolMod.default))
        || (mod && typeof mod.createStagePool === 'function' ? mod.createStagePool : null)
        || (mod && mod.default && typeof mod.default.createStagePool === 'function' ? mod.default.createStagePool : null);
      if (typeof createPoolFn === 'function') {
        newPool = createPoolFn(scene, stagePoolCfg, {
          device: deviceType,
          createEnemyMeshFn: (cfg) => create3DEnemyMesh(cfg),
          createPlayerLaserMeshFn: (wpn) => createPlayerLaserMesh(wpn),
          createEnemyWeaponMeshFn: (wpn, cfg) => createEnemyWeaponMesh(wpn, cfg),
          onCockpitOverlayLoaded: stageOverlaySetupHook
        });
      } else {
        newPool = new StageObjectPool(scene, stagePoolCfg, {
          device: deviceType,
          createEnemyMeshFn: (cfg) => create3DEnemyMesh(cfg),
          createPlayerLaserMeshFn: (wpn) => createPlayerLaserMesh(wpn),
          createEnemyWeaponMeshFn: (wpn, cfg) => createEnemyWeaponMesh(wpn, cfg),
          onCockpitOverlayLoaded: stageOverlaySetupHook
        });
      }

      currentStageObjectPool = newPool;
      window.stageObjectPool = newPool;
      window.stageProceduralEnemyPools = (newPool && typeof newPool.getProceduralEnemyPools === 'function')
        ? newPool.getProceduralEnemyPools()
        : (newPool && (newPool.proceduralEnemyPoolsByType || newPool.proceduralEnemyPools)) || null;
      window.stagePhaseInterceptorEnemyPool = (newPool && typeof newPool.getPhaseInterceptorProceduralEnemyPool === 'function')
        ? newPool.getPhaseInterceptorProceduralEnemyPool()
        : (newPool && newPool.phaseInterceptorProceduralEnemyPool) || null;
      window.stageReconDroneEnemyPool = (newPool && typeof newPool.getReconDroneProceduralEnemyPool === 'function')
        ? newPool.getReconDroneProceduralEnemyPool()
        : (newPool && newPool.reconDroneProceduralEnemyPool) || null;
      window.stageRelativisticEnemyShipPool = (newPool && typeof newPool.getRelativisticEnemyShipProceduralEnemyPool === 'function')
        ? newPool.getRelativisticEnemyShipProceduralEnemyPool()
        : (newPool && newPool.relativisticEnemyShipPool) || null;
      window.stageQuantumDreadnoughtPool = (newPool && typeof newPool.getQuantumDreadnoughtProceduralEnemyPool === 'function')
        ? newPool.getQuantumDreadnoughtProceduralEnemyPool()
        : (newPool && newPool.quantumDreadnoughtPool) || null;
      window.stageSingularityOverlordPool = (newPool && typeof newPool.getSingularityOverlordProceduralEnemyPool === 'function')
        ? newPool.getSingularityOverlordProceduralEnemyPool()
        : (newPool && newPool.singularityOverlordPool) || null;
      window.stageSector6InterceptorPool = (newPool && typeof newPool.getSector6InterceptorProceduralEnemyPool === 'function')
        ? newPool.getSector6InterceptorProceduralEnemyPool()
        : (newPool && newPool.sector6InterceptorProceduralEnemyPool) || null;
      window.stageSector6ReconDronePool = (newPool && typeof newPool.getSector6ReconDroneProceduralEnemyPool === 'function')
        ? newPool.getSector6ReconDroneProceduralEnemyPool()
        : (newPool && newPool.sector6ReconDroneProceduralEnemyPool) || null;
      window.stageProceduralEnemyPool = (newPool && newPool.hasSeparateProceduralEnemyPools && window.stageProceduralEnemyPools)
        ? window.stageProceduralEnemyPools
        : ((newPool && typeof newPool.getProceduralEnemyPool === 'function')
          ? newPool.getProceduralEnemyPool()
          : (newPool && newPool.proceduralEnemyPool) || null);
      if (newPool && newPool.cockpitOverlayReadyPromise) {
        await Promise.race([
          newPool.cockpitOverlayReadyPromise,
          new Promise(resolve => setTimeout(resolve, 2500))
        ]);
      }

      if (mySeq !== activeStageTransitionSeq) {
        if (newPool && typeof newPool.dispose === 'function') {
          newPool.dispose();
        }
        if (currentStageObjectPool === newPool) {
          currentStageObjectPool = null;
          window.stageObjectPool = null;
          window.stageProceduralEnemyPool = null;
          window.stageProceduralEnemyPools = null;
          window.stagePhaseInterceptorEnemyPool = null;
          window.stageReconDroneEnemyPool = null;
          window.stageRelativisticEnemyShipPool = null;
          window.stageQuantumDreadnoughtPool = null;
          window.stageSingularityOverlordPool = null;
          window.stageSector6InterceptorPool = null;
          window.stageSector6ReconDronePool = null;
        }
        return null;
      }

      if (currentStageObjectPool && camera) {
        const pooledOverlay = currentStageObjectPool.getCockpitCracksOverlay(camera);
        if (pooledOverlay) {
          activeCockpitOverlayRoot = pooledOverlay;
        }
      }
      console.log(`[Wormhole XR Engine] Stage object pool active for Stage ${stage.level}: ${stage.slug}`, currentStageObjectPool);
    } catch (poolInitErr) {
      console.warn('[Wormhole XR Engine] Stage object pool initialization warning:', poolInitErr);
    }

    if (mySeq !== activeStageTransitionSeq) return null;

    // -------------------------------------------------------------------------
    // 3. APPLY STAGE MODULE & BIND STAGE HANDLERS
    // -------------------------------------------------------------------------
    if (mod && typeof mod.applyStage === 'function') {
      mod.applyStage(api);
    } else if (mod && mod.default && typeof mod.default.applyStage === 'function') {
      mod.default.applyStage(api);
    }

    // Auto-bind exported stage handlers if not already registered during applyStage
    if (!activeEnemyMovementHandler && mod) {
      if (typeof mod.updateEnemyMovement === 'function') activeEnemyMovementHandler = mod.updateEnemyMovement;
      else if (mod.default && typeof mod.default.updateEnemyMovement === 'function') activeEnemyMovementHandler = mod.default.updateEnemyMovement;
    }
    if (!activeEnemyWeaponHandler && mod) {
      if (typeof mod.fireEnemyWeapon === 'function') activeEnemyWeaponHandler = mod.fireEnemyWeapon;
      else if (mod.default && typeof mod.default.fireEnemyWeapon === 'function') activeEnemyWeaponHandler = mod.default.fireEnemyWeapon;
    }
    if (!activeStageWaveHandler && mod) {
      if (typeof mod.updateStageWaves === 'function') activeStageWaveHandler = mod.updateStageWaves;
      else if (mod.default && typeof mod.default.updateStageWaves === 'function') activeStageWaveHandler = mod.default.updateStageWaves;
    }
    if (!activeStageEventHandlers && mod) {
      if (mod.stageEvents) activeStageEventHandlers = mod.stageEvents;
      else if (mod.default && mod.default.stageEvents) activeStageEventHandlers = mod.default.stageEvents;
    }
    if (!activeStageEventHandler && mod) {
      if (typeof mod.handleStageEvent === 'function') activeStageEventHandler = mod.handleStageEvent;
      else if (mod.default && typeof mod.default.handleStageEvent === 'function') activeStageEventHandler = mod.default.handleStageEvent;
    }

    // At level change: asynchronously sync game manager values in background without blocking stage switch
    syncGameManagerFromDatabase(stage.level, deviceType, mySeq).catch(syncErr => {
      console.warn('[Wormhole XR Engine] Game Manager database sync error on level change:', syncErr);
    });

    // Keep DOM metadata tag synchronized for DevTools Elements panel inspection without redundant script refetch
    try {
      let stageScriptEl = document.getElementById('active-stage-script');
      if (!stageScriptEl) {
        stageScriptEl = document.createElement('meta');
        stageScriptEl.id = 'active-stage-script';
        stageScriptEl.name = 'active-stage-script';
        document.head.appendChild(stageScriptEl);
      }
      stageScriptEl.dataset.scriptSrc = `${deviceType}/${stage.slug}_${deviceType}.js?t=${timestamp}`;
      stageScriptEl.dataset.stageLevel = stage.level;
      stageScriptEl.dataset.deviceType = deviceType;
    } catch (domErr) {
      console.warn('[Wormhole XR Engine] Could not update active-stage-script metadata:', domErr);
    }

    // Synchronize UI headers
    const hudStatus = document.getElementById('hud-status');
    if (hudStatus) {
      hudStatus.textContent = `STAGE ${stage.level}: ${stage.name.toUpperCase()}`;
    }

    const splashSub = document.querySelector('.splash-game-sub');
    if (splashSub) {
      splashSub.textContent = `STAGE ${stage.level}: ${stage.name.toUpperCase()}`;
    }

    const missionHeading = document.querySelector('#tab-pane-missions .section-subheading span:first-child');
    if (missionHeading) {
      missionHeading.textContent = `🎯 STAGE ${stage.level} OBJECTIVES`;
    }

    // Synchronize spin audio configuration: Stage 1 disables spin audio; Stage 2, 3, 4 enable it
    const stageAudioConfig = (mod && mod.stageConfig && mod.stageConfig.audio) || (mod && mod.default && mod.default.stageConfig && mod.default.stageConfig.audio);
    if (stageAudioConfig) {
      api.setAudioConfig(stageAudioConfig);
    } else {
      api.setSpinAudioEnabled(stage.level !== 1);
    }

    if (audioMgr && typeof audioMgr.setStageDeviceAudio === 'function') {
      audioMgr.setStageDeviceAudio(stage.slug, deviceType);
    }

    // Reset stage combat counters and apply stage objectives
    state.stageKills = 0;
    state.isWarpReady = false;
    state.completedObjectiveEvents = {};
    if (typeof despawnAllActiveEnemies === 'function') {
      despawnAllActiveEnemies();
    }
    // Zero cross-stage decal residue: clear continuous-fire weapon & visor decals cleanly on stage transition (Prompt h)
    if (typeof window !== 'undefined' && window.weaponDecalController && typeof window.weaponDecalController.clearAll === 'function') {
      window.weaponDecalController.clearAll();
    }
    if (activeCfg) {
      if (activeCfg.required_enemy_kills !== undefined && activeCfg.required_enemy_kills !== null && activeCfg.required_enemy_kills !== '') {
        const cfgKills = parseInt(activeCfg.required_enemy_kills);
        if (!isNaN(cfgKills)) state.stageRequiredKills = Math.max(0, cfgKills);
      }
      if (activeCfg.warp_target_distance) state.stageTargetDistance = parseInt(activeCfg.warp_target_distance) || 50000;
      if (activeCfg.required_waves !== undefined && activeCfg.required_waves !== null && activeCfg.required_waves !== '') {
        const cfgReqWaves = parseInt(activeCfg.required_waves, 10);
        if (!isNaN(cfgReqWaves)) state.stageRequiredWaves = Math.min(STAGE_TOTAL_WAVES, Math.max(0, cfgReqWaves));
      }
      if (activeCfg.mission_objectives) state.stageMissionBriefing = activeCfg.mission_objectives;
      if (activeCfg.objectives) state.activeStageObjectives = activeCfg.objectives;
    }
    // Apply live DB/Admin Console stage kill & distance overrides while preserving fresh 10-wave randomized schedule
    const regStageOv = STAGE_REGISTRY[stage.level];
    if (regStageOv) {
      if (regStageOv.requiredWaves !== undefined) state.stageRequiredWaves = Math.min(STAGE_TOTAL_WAVES, Math.max(0, regStageOv.requiredWaves));
      if (regStageOv.requiredEnemyKills !== undefined) state.stageRequiredKills = Math.max(0, regStageOv.requiredEnemyKills);
      if (regStageOv.warpTargetDistance !== undefined) state.stageTargetDistance = Math.max(1000, regStageOv.warpTargetDistance);
    }
    // Sync freshly generated 10-wave schedule onto activeCfg & state so stage scripts and engine share the exact same random plan
    if (!Array.isArray(state.stageWaves) || state.stageWaves.length !== STAGE_TOTAL_WAVES) {
      regenerateStageWavesForPlay(stage.level);
    } else if (activeCfg) {
      activeCfg.waves = state.stageWaves;
      activeCfg.total_waves = STAGE_TOTAL_WAVES;
      activeCfg.wave_interval_seconds = state.waveIntervalSeconds;
      if (activeCfg.meta) {
        activeCfg.meta.totalWaves = STAGE_TOTAL_WAVES;
        activeCfg.meta.waveIntervalSeconds = state.waveIntervalSeconds;
      }
    }
    state.totalWaves = STAGE_TOTAL_WAVES;
    state.currentWave = 0;
    state.waveStartTime = 0;
    state.waveCompleted = false;
    if (typeof renderStageObjectivesUI === 'function') {
      renderStageObjectivesUI();
    }
    ensureCockpitOverlayMounted((ovMesh) => {
      if (pendingCarryoverSessionForNextOverlay && ovMesh) {
        applyPendingWormholeCarryoverDecals(ovMesh);
      }
    });

    window.dispatchEvent(new CustomEvent('wormholeStageChanged', {
      detail: { stageLevel: currentActiveStage, stageName: stage.name, deviceType, scriptPath: scriptRelative }
    }));
    if (deepSpaceScenery && typeof deepSpaceScenery.setStagePalette === 'function') {
      deepSpaceScenery.setStagePalette(currentActiveStage);
    }
    if (relativisticWormholeTunnel && typeof relativisticWormholeTunnel.setStagePalette === 'function') {
      relativisticWormholeTunnel.setStagePalette(currentActiveStage);
    }

    if (deviceType === 'desktop' && !isMobileInUse() && typeof armDesktopPointerCaptureForStage === 'function') {
      armDesktopPointerCaptureForStage(`loadStageDeviceModule_stage_${currentActiveStage}`);
    }

    return mod;
  } catch (err) {
    console.error(`[Wormhole XR Engine] Failed to load stage module: ${scriptRelative}`, err);
    return null;
  }
}

/**
 * Aborts the current stage cleanly and starts the newly chosen stage completely fresh.
 * Cleans up all active enemies, combat graphics, weapon bolts, explosions, overlays,
 * resets vessel position/health/shield/stats, loads the new stage pool/assets,
 * and launches Wave 1 immediately.
 */
async function abortCurrentStageAndStartFresh(targetStage = 1, options = {}) {
  const stageNum = parseInt(targetStage) || 1;
  const launchImmediately = options.launchImmediately !== false;
  const preserveCampaignScore = options.preserveCampaignScore === true;
  const carryOverSessionState = options.carryOverSessionState === true;
  const carriedSession = carryOverSessionState ? loadWormholeStageCarryoverSession() : null;
  if (!carryOverSessionState) {
    clearWormholeStageCarryoverSession();
  } else if (carriedSession) {
    pendingCarryoverSessionForNextOverlay = carriedSession;
  }
  const mySeq = (options.transitionSeq !== undefined && options.transitionSeq !== null)
    ? options.transitionSeq
    : ++activeStageTransitionSeq;

  console.log(`[Wormhole XR Engine] Aborting current stage (${currentActiveStage}) and starting Stage ${stageNum} ${carriedSession ? 'with carried-over session state' : 'fresh'} (seq ${mySeq})...`);
  isStageTransitionInProgress = true;

  try {
    // Update active stage immediately so subsequent transitions/UI reflect the chosen target
    currentActiveStage = stageNum;

    // Clear any active game over modal display timer or red edges timer
    if (typeof activeGameOverTimeout !== 'undefined' && activeGameOverTimeout) {
      clearTimeout(activeGameOverTimeout);
      activeGameOverTimeout = null;
    }
    if (typeof activeGameOverRedEdgesTimeout !== 'undefined' && activeGameOverRedEdgesTimeout) {
      clearTimeout(activeGameOverRedEdgesTimeout);
      activeGameOverRedEdgesTimeout = null;
    }

    // 1. Hide Game Over modal if showing
    const modal = document.getElementById('game-over-modal');
    if (modal) modal.style.display = 'none';

    // Close weapon wheel if open
    if (typeof closeWeaponWheel === 'function') {
      try { closeWeaponWheel(); } catch (e) {}
    }

    // 2. Dismiss and fade out splash screen if showing
    const splashEl = document.getElementById('wormhole-splash-screen');
    if (splashEl && splashEl.parentNode) {
      splashEl.classList.add('splash-fade-out');
      setTimeout(() => {
        try { if (splashEl.parentNode) splashEl.remove(); } catch (e) {}
      }, 400);
    }

    // 3. Restore window/container focus so keyboard/touch input is received immediately
    try {
      if (document.activeElement && document.activeElement.blur) {
        document.activeElement.blur();
      }
      window.focus();
      if (container) {
        container.tabIndex = 0;
        if (container.focus) container.focus();
      }
    } catch (e) {}

    // 4. Dismiss and hide any countdown overlay & clear active timers (only if launching immediately)
    const countdownOverlay = document.getElementById('game-countdown-overlay');
    if (launchImmediately && countdownOverlay) {
      countdownOverlay.onclick = null;
      countdownOverlay.ontouchend = null;
      countdownOverlay.classList.remove('active');
      countdownOverlay.style.display = 'none';
    }
    if (countdownTimerInterval) {
      clearInterval(countdownTimerInterval);
      countdownTimerInterval = null;
    }
    if (countdownCompletionTimeout) {
      clearTimeout(countdownCompletionTimeout);
      countdownCompletionTimeout = null;
    }

    // 5. Dismiss and hide any rotate orientation prompt to prevent freeze/lockout
    const rotatePrompt = document.getElementById('landscape-rotate-prompt');
    if (rotatePrompt) {
      rotatePrompt.classList.remove('active');
      rotatePrompt.classList.add('dismissed');
      rotatePrompt.style.display = 'none';
    }
    document.body.classList.add('portrait-dismissed');

    // 6. Reset combat/wave flags BEFORE async reload so animate()/updateEnemiesCombat() never spawn mid-restart
    state.isGameOver = false;
    state.isPaused = false;
    state.hasStarted = false;
    state.isCountdownActive = !launchImmediately;
    state.currentWave = 0;
    state.waveStartTime = 0;
    state.waveCompleted = false;
    state.waveEnemiesSpawned = 0;
    state.waveEnemiesRemaining = 0;
    state.waveSpawnInProgress = false;
    state.lastLaserShotTime = 0;
    state.lockedTargetEnemy = null;
    state.vectorLockEngaged = false;
    state.scanProgress = 0;
    state.isScanning = false;
    state.coils = [false, false, false];
    state.isVectorAligned = false;
    state.isInRange = false;
    lastCheckedDistMilestone = 100000;
    document.body.classList.remove('game-paused', 'game-in-flight');

    if (typeof setGamePaused === 'function') {
      setGamePaused(false);
    } else {
      document.body.classList.remove('game-paused');
      if (typeof updateLockoutHighlights === 'function') updateLockoutHighlights();
    }
    const btnQuickPause = document.getElementById('btn-quick-pause');
    if (btnQuickPause) btnQuickPause.classList.remove('is-paused');

    // 7. Clean up ALL active enemies, weapon meshes, lasers, projectiles, explosions, powerups, special effects
    if (currentStageObjectPool && typeof currentStageObjectPool.despawnAll === 'function') {
      currentStageObjectPool.despawnAll();
    }
    cleanupAllWeaponsAndCombatGraphics();
    destroyAllRemainingEnemies(false);
    despawnAllActivePowerups();
    clearActiveSpecialEffects();

    // 8. Reset and hide cockpit cracks overlay, damage vignette, and red hit edges
    //    (When carrying over session state from a completed stage, preserve the saved decals/thresholds)
    if (!carriedSession) {
      const cracks = (typeof window !== 'undefined' && typeof window.getActiveCockpitCracksOverlay === 'function' ? window.getActiveCockpitCracksOverlay() : null)
        || (cockpitOverlayCamera && (cockpitOverlayCamera.getObjectByName('cockpit_overlay_object') || cockpitOverlayCamera.getObjectByName('cockpit_cracks_overlay')))
        || (camera && (camera.getObjectByName('cockpit_overlay_object') || camera.getObjectByName('cockpit_cracks_overlay')))
        || (currentStageObjectPool && currentStageObjectPool.cockpitCracksMesh);
      if (cracks && typeof resetCockpitOverlayDecals === 'function') {
        resetCockpitOverlayDecals(cracks);
      }
      if (typeof window !== 'undefined' && typeof window.hideCockpitCracks === 'function') {
        try { window.hideCockpitCracks(); } catch (e) {}
      } else if (cracks) {
        cracks.traverse((child) => {
          if (child.isMesh && child.userData && child.userData.isDecal) {
            child.visible = false;
            if (child.material) {
              child.material.opacity = 0.0;
              child.material.needsUpdate = true;
            }
          }
        });
      }
    }
    if (typeof document !== 'undefined') {
      const redEdges = document.getElementById('cockpit-edges-red');
      if (redEdges) redEdges.style.opacity = '0';
      const htmlOverlay = document.getElementById('cockpit-cracks-overlay');
      if (htmlOverlay) htmlOverlay.style.opacity = '0';
    }
    const damageVignette = document.getElementById('damage-vignette');
    if (damageVignette) damageVignette.style.opacity = '0';

    // 9. Reset keyboard and mouse capture states (preserve & sync live desktop pointer lock on seamless stage transitions)
    for (const k in keys) {
      delete keys[k];
    }
    state.keys = {};
    state.isLeftMouseDown = false;
    state.isRightMouseDown = false;
    state.desktopRapidFireBurstRemaining = 0;
    state.isMouseDown = false;
    state.aimActive = false;
    if (!launchImmediately) {
      if (typeof releaseCrosshairCapture === 'function') {
        releaseCrosshairCapture('stage-reset-countdown');
      } else {
        if (document.pointerLockElement) {
          try { document.exitPointerLock(); } catch (e) {}
        }
        state.isPointerLocked = false;
        document.body.classList.remove('crosshair-captured');
      }
    } else {
      const lockedNow = typeof isContainerPointerLocked === 'function' ? isContainerPointerLocked() : (document.pointerLockElement === container);
      if (typeof syncPointerLockUI === 'function') {
        syncPointerLockUI(lockedNow);
      } else {
        state.isPointerLocked = lockedNow;
      }
      state.awaitingDesktopPointerCapture = !lockedNow;
    }

    // 10. Reset mobile touch controls & virtual sticks to exact center (0px, 0px)
    state.touchActive = false;
    state.touchMove = { x: 0, y: 0 };
    state.aimMove = { x: 0, y: 0 };
    flightTouchId = null;
    aimTouchId = null;
    isMouseFlight = false;
    isMouseAim = false;
    flightTapStartTime = 0;
    mouseFlightStartTime = 0;
    sliderInteracting = false;
    touchTriggeredStop = false;
    touchLookPitch = 0;
    touchLookYaw = 0;
    lastGyroYaw = 0;
    lastGyroPitch = 0;
    const flightKnob = document.getElementById('touch-stick-knob') || document.getElementById('flight-stick-knob');
    if (flightKnob) flightKnob.style.transform = 'translate(0px, 0px)';
    const aimKnob = document.getElementById('aim-stick-knob');
    if (aimKnob) aimKnob.style.transform = 'translate(0px, 0px)';

    // 11. Cancel any active automated thruster turns (180 / 360) & reset throttle
    cancelTurn();
    stopThrottle('STAGE ABORT');
    state.throttleValue = 0;
    setThrottleLockout(false);
    state.throttleLockoutUntil = 0;

    // 12. Restore carried-over shield & health from short-lived session (or reset cleanly to 100/100)
    if (carriedSession) {
      state.maxShield = carriedSession.maxShield || state.maxShield || 100;
      state.maxHealth = carriedSession.maxHealth || state.maxHealth || 100;
      state.playerShield = Math.max(0, Math.min(state.maxShield, carriedSession.playerShield));
      state.playerHealth = carriedSession.playerHealth > 0
        ? Math.max(1, Math.min(state.maxHealth, carriedSession.playerHealth))
        : state.maxHealth;
      if (typeof window !== 'undefined' && carriedSession.decalThreshold) {
        window.__cockpitDecalThreshold = { ...carriedSession.decalThreshold };
      }
    } else {
      state.playerShield = 100;
      state.playerHealth = 100;
    }
    if (!preserveCampaignScore) {
      state.score = 0;
      state.totalKills = 0;
    }
    state.stageKills = 0;
    state.isWarpReady = false;
    state.isHyperWarping = false;
    state.warpJumpTimer = 0;
    state.distance = 0;
    state.flightLockoutUntil = 0;
    state.isAligningToWormhole = false;
    state.frameCount = 0;
    state.lastFpsUpdate = performance.now();

    // 13. Reset vessel position to safe distance away from wormhole singularity
    const respawnDistance = CONFIG.wormholeDistance || 220;
    state.position.set(0, 0, respawnDistance);
    if (!state.isXR && camera) {
      camera.position.set(0, 0, respawnDistance);
      camera.rotation.set(0, 0, 0);
      camera.fov = 75;
      camera.updateProjectionMatrix();
    } else if (cameraRig) {
      cameraRig.position.set(0, 0, respawnDistance);
      cameraRig.rotation.set(0, 0, 0);
    }
    state.velocity.set(0, 0, 0);
    state.pitch = 0;
    state.yaw = 0;
    state.roll = 0;
    state.targetYaw = 0;
    state.targetPitch = 0;

    if (typeof triggeredPowerupEventSet !== 'undefined') {
      triggeredPowerupEventSet.clear();
    }
    state.unlockedEvents = {};
    state.completedObjectiveEvents = {};
    state.objectiveActionStates = {};

    // 14. Reset weapons system to target stage initial state (energy restored, overheat cleared, stage-gated availability)
    if (weaponsSystem && typeof weaponsSystem.resetForMission === 'function') {
      weaponsSystem.resetForMission(stageNum);
    }

    // 15. Load the target stage module & configure stage pool and assets
    currentActiveStage = stageNum;
    const loadedMod = await loadStageDeviceModule(stageNum, currentActiveDeviceType, mySeq);

    // Abort cleanly if another stage selection superseded this transition while awaiting module/pool load
    if (mySeq !== activeStageTransitionSeq || !loadedMod) {
      if (mySeq !== activeStageTransitionSeq) {
        console.log(`[Wormhole XR Engine] Aborting stale Stage ${stageNum} transition (seq ${mySeq} < ${activeStageTransitionSeq}).`);
        return { aborted: true, stage: stageNum, transitionSeq: mySeq };
      }
    }

    // 16. Restore carried-over cockpit overlay decals from short-lived session (or reset cleanly)
    const mountedOverlay = ensureCockpitOverlayMounted((ovMesh) => {
      if (carriedSession && ovMesh) {
        applyWormholeStageCarryoverToOverlay(ovMesh, carriedSession);
      }
    })
      || (typeof window !== 'undefined' && typeof window.getActiveCockpitCracksOverlay === 'function' ? window.getActiveCockpitCracksOverlay() : null)
      || (currentStageObjectPool && currentStageObjectPool.cockpitCracksMesh);
    if (carriedSession) {
      if (mountedOverlay) {
        applyWormholeStageCarryoverToOverlay(mountedOverlay, carriedSession);
      }
      if (typeof document !== 'undefined') {
        const htmlOverlayPostLoad = document.getElementById('cockpit-cracks-overlay');
        if (htmlOverlayPostLoad) htmlOverlayPostLoad.style.opacity = '0';
        const redEdgesPostLoad = document.getElementById('cockpit-edges-red');
        if (redEdgesPostLoad) redEdgesPostLoad.style.opacity = '0';
      }
    } else {
      if (mountedOverlay && typeof resetCockpitOverlayDecals === 'function') {
        resetCockpitOverlayDecals(mountedOverlay);
      }
      if (typeof window !== 'undefined' && typeof window.syncCockpitDecalThreshold === 'function') {
        window.syncCockpitDecalThreshold(mountedOverlay, 100, 100);
      }
      if (typeof window !== 'undefined' && typeof window.hideCockpitCracks === 'function') {
        try { window.hideCockpitCracks(); } catch (e) {}
      }
      if (typeof document !== 'undefined') {
        const htmlOverlayPostLoad = document.getElementById('cockpit-cracks-overlay');
        if (htmlOverlayPostLoad) htmlOverlayPostLoad.style.opacity = '0';
        const redEdgesPostLoad = document.getElementById('cockpit-edges-red');
        if (redEdgesPostLoad) redEdgesPostLoad.style.opacity = '0';
      }
    }

    // 17. Update player defense HUD, stage objectives, wormhole center, and crosshair reticle
    updatePlayerDefenseHUD();
    if (carriedSession && typeof showShieldAndHealthOnHit === 'function') {
      showShieldAndHealthOnHit(1800);
    }
    renderStageObjectivesUI();
    centerWormholeOnScreen(true);
    snapCrosshairToCurrentGridCenter();

    // Reset frame timestamp to prevent delta time explosion
    state.lastFrameTime = performance.now();

    // 18. Auto-close the top Telemetry & Modes panel if auto-close is enabled
    const chkAutoClose = document.getElementById('chk-auto-close-top');
    const topDrawer = document.getElementById('top-drawer-container');
    if (topDrawer && (!chkAutoClose || chkAutoClose.checked)) {
      topDrawer.classList.remove('open');
    }

    // 19. Launch immediately only if requested (e.g. jumpToStage); during restartGame(), wait for countdown
    if (launchImmediately) {
      state.isGameOver = false;
      state.isPaused = false;
      state.isCountdownActive = false;
      state.hasStarted = true;
      document.body.classList.add('game-in-flight');

      state.currentWave = 0;
      state.waveStartTime = performance.now();
      state.waveCompleted = false;
      state.waveSpawnInProgress = false;
      lastEnemySpawnCheckTime = performance.now();
      const api = getEngineApi();
      if (typeof activeStageWaveHandler === 'function') {
        try { activeStageWaveHandler(api, { now: performance.now(), activeEnemies: active3DEnemies }); } catch (e) {}
      }
      if (state.currentWave === 0 && active3DEnemies.length === 0) {
        const wave1Cfg = (state.stageWaves && state.stageWaves[0]) || generateRandomStageWaves(stageNum)[0];
        spawnEnemyWaveFromPool(wave1Cfg.enemy_count, wave1Cfg);
      }
      if (state.currentWave === 0 && active3DEnemies.length > 0) {
        state.currentWave = 1;
        state.waveStartTime = performance.now();
      }

      if (!isMobileInUse()) {
        if (typeof armDesktopPointerCaptureForStage === 'function') {
          armDesktopPointerCaptureForStage(`stage_${stageNum}_launch_immediate`);
        } else if (!state.isPointerLocked) {
          requestCrosshairCapture(true);
        }
      }
    } else {
      state.hasStarted = false;
      state.currentWave = 0;
      state.waveStartTime = 0;
      state.waveCompleted = false;
      state.waveSpawnInProgress = false;
    }

    console.log(`[Wormhole XR Engine] Stage ${stageNum} aborted previous state and started fresh.`);
    return { aborted: false, stage: stageNum, transitionSeq: mySeq };
  } finally {
    if (mySeq === activeStageTransitionSeq) {
      isStageTransitionInProgress = false;
    }
  }
}

// MULTI-PLATFORM & XR MODE SWITCHER
// =============================================================================
const selectModeEl = document.getElementById('select-mode');
if (selectModeEl) {
  selectModeEl.addEventListener('change', (e) => {
    state.xrMode = e.target.value;
    handleModeChange(state.xrMode);
    const devType = getDeviceTypeFromMode(state.xrMode);
    loadStageDeviceModule(currentActiveStage, devType, ++activeStageTransitionSeq);
  });
}

// Specific Hardware Device Profiles & Compatibility Evaluator
const DEVICE_PROFILES = {
  'auto': { name: 'Auto-Detected System', type: 'auto' },
  'desktop-pc': { name: 'Standard Desktop PC (Mouse & Keyboard)', type: 'desktop', vrSupported: false, arSupported: false, touch: false },
  'desktop-vr-hmd': { name: 'PCVR Tethered HMD (SteamVR / Quest Link / Vive)', type: 'vr_hmd', vrSupported: true, arSupported: false, touch: false },
  'meta-quest': { name: 'Meta Quest 2 / 3 / Pro (Meta Horizon OS)', type: 'vr_hmd', vrSupported: true, arSupported: true, touch: true },
  'apple-vision-pro': { name: 'Apple Vision Pro (visionOS)', type: 'vr_hmd', vrSupported: true, arSupported: true, touch: true },
  'android-arcore': { name: 'Android Smartphone (ARCore Certified / Gyro)', type: 'mobile', vrSupported: false, arSupported: true, touch: true },
  'android-basic': { name: 'Android Smartphone (Basic / No ARCore)', type: 'mobile', vrSupported: false, arSupported: false, touch: true },
  'iphone-arkit': { name: 'Apple iPhone 15/16 Pro (LiDAR ARKit)', type: 'mobile', vrSupported: false, arSupported: true, touch: true },
  'tablet': { name: 'Apple iPad / Android Tablet Device', type: 'tablet', vrSupported: false, arSupported: false, touch: true }
};

let selectedDeviceKey = 'auto';

const selectDeviceEl = document.getElementById('select-device');
if (selectDeviceEl) {
  selectDeviceEl.addEventListener('change', (e) => {
    selectedDeviceKey = e.target.value;
    console.log(`[Wormhole XR] Switched active device profile to: ${selectedDeviceKey}`);
    evaluateSpecificDeviceCompatibility(state.xrMode, false, true);
  });
}

const btnInspectDeviceEl = document.getElementById('btn-inspect-device');
if (btnInspectDeviceEl) {
  btnInspectDeviceEl.addEventListener('click', () => {
    evaluateSpecificDeviceCompatibility(state.xrMode, false, true);
  });
}

async function handleModeChange(mode, bypassCheck = false) {
  state.xrMode = mode;
  await evaluateSpecificDeviceCompatibility(mode, bypassCheck, false);
}

async function evaluateSpecificDeviceCompatibility(mode, bypassCheck = false, forceShowValidation = false) {
  console.log(`[Wormhole XR] Evaluating specific device compatibility for Mode: '${mode}', Device: '${selectedDeviceKey}'`);
  await detectHardwareDiagnostics();

  // Determine effective device parameters based on selection or auto-detection
  let effDevName = detectedHardware.name;
  let effDevType = detectedHardware.type;
  let effVrSupported = detectedHardware.vrSupported;
  let effArSupported = detectedHardware.arSupported;
  let effTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;

  if (selectedDeviceKey !== 'auto' && DEVICE_PROFILES[selectedDeviceKey]) {
    const prof = DEVICE_PROFILES[selectedDeviceKey];
    effDevName = prof.name;
    effDevType = prof.type;
    effVrSupported = prof.vrSupported;
    effArSupported = prof.arSupported;
    effTouch = prof.touch;
  }

  // Update hardware diagnostics display fields
  detectedHardware.activeDeviceName = effDevName;
  detectedHardware.activeDeviceType = effDevType;

  if (!bypassCheck) {
    let localSupported = true;
    let localReason = '';
    let localRecMode = 'desktop-xr';

    // 1. SPECIFIC CHECK: DESKTOP VR (PCVR / HMD / Immersive Web Emulator)
    if (mode === 'desktop-vr') {
      if (!effVrSupported || effDevType === 'tablet') {
        localSupported = false;
        localReason = `DESKTOP VR REQUIRES AN ACTIVE VR HEADSET (HMD): Selected device '${effDevName}' has no active 6-DOF OpenXR/PCVR headset connected. WebXR 'immersive-vr' session cannot be started without physical HMD hardware (Meta Quest Link, Valve Index, or HTC Vive).`;
        localRecMode = 'desktop-xr';
      } else if (effDevType === 'mobile') {
        localSupported = false;
        localReason = `DESKTOP VR IS NOT DESIGNED FOR SMARTPHONES: Target mode 'DESKTOP VR' requires a tethered PCVR headset or standalone HMD browser. Mobile devices must use 'MOBILE XR' mode with a Google Cardboard viewer.`;
        localRecMode = 'mobile-xr';
      }
    }

    // 2. SPECIFIC CHECK: MOBILE AR (ARCore Camera Passthrough)
    else if (mode === 'mobile-ar') {
      if (!effArSupported || effDevType === 'desktop') {
        localSupported = false;
        localReason = `MOBILE AR REQUIRES ARCore CAMERA PASSTHROUGH: Selected device '${effDevName}' lacks spatial environmental tracking sensors. Desktop displays and basic phones without Google Play Services for AR (ARCore) or Apple ARKit cannot project holographic passthrough into physical space.`;
        localRecMode = 'desktop-xr';
      }
    }

    // 3. SPECIFIC CHECK: DESKTOP XR (6-DOF Flight)
    else if (mode === 'desktop-xr') {
      if (effDevType === 'mobile' && window.innerHeight > window.innerWidth) {
        localSupported = false;
        localReason = `DESKTOP XR INPUT & ORIENTATION NOTICE: Desktop XR is calibrated for horizontal monitors with keyboard (WASD) and mouse targeting. On smartphones, rotate to horizontal landscape or switch to 'MOBILE XR' for on-screen touch thumbstick controls.`;
        localRecMode = 'mobile-xr';
      }
    }

    // 4. Remote database telemetry check & registration (ALWAYS recorded in database)
    const payload = {
      mode: mode,
      device_name: effDevName,
      device_type: effDevType,
      os_platform: detectedHardware.os,
      browser: detectedHardware.browser,
      gpu_renderer: detectedHardware.gpu,
      immersive_vr: effVrSupported,
      immersive_ar: effArSupported,
      has_touch: effTouch,
      has_gamepad: (typeof navigator.getGamepads === 'function'),
      is_supported: localSupported ? 1 : 0,
      reason: localReason
    };

    let checkResult = null;
    const checkEndpoints = [
      'https://api.calmchessgames.com/wormhole_device_api.php?action=check',
      'https://api.calmchessgames.com/admin/wormhole_device_api.php?action=check',
      'wormhole_device_api.php?action=check',
      '../wormhole_device_api.php?action=check',
      '../admin/wormhole_device_api.php?action=check',
      'admin/wormhole_device_api.php?action=check',
      '/wormhole_device_api.php?action=check'
    ];
    for (const ep of checkEndpoints) {
      try {
        const r = await fetch(ep, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (r && r.ok) {
          checkResult = await r.json().catch(() => null);
          if (checkResult) break;
        }
      } catch (e) {}
    }

    // If database marked it unsupported OR local capability check failed
    if ((checkResult && checkResult.supported === false) || !localSupported) {
      return;
    }
  }

  // All checks passed: hide warning modal
  hideUnsupportedBadge();

  // If user explicitly ran "Test Device" or validation succeeded, show positive notification
  if (forceShowValidation || mode === 'desktop-xr') {
    if (audioMgr && audioMgr.playScan) audioMgr.playScan();
  }

  activateModeParameters(mode);
}

async function handleModeChange_old(mode, bypassCheck = false) {
  console.log(`[Wormhole XR] Testing device compatibility for: ${mode}`);
  await detectHardwareDiagnostics();

  if (!bypassCheck) {
    const payload = {
      mode: mode,
      device_name: detectedHardware.name,
      device_type: detectedHardware.type,
      os_platform: detectedHardware.os,
      browser: detectedHardware.browser,
      gpu_renderer: detectedHardware.gpu,
      immersive_vr: detectedHardware.vrSupported,
      immersive_ar: detectedHardware.arSupported,
      has_touch: ('ontouchstart' in window) || navigator.maxTouchPoints > 0,
      has_gamepad: (typeof navigator.getGamepads === 'function')
    };

    let checkResult = null;
    const checkEndpoints = [
      'https://api.calmchessgames.com/wormhole_device_api.php?action=check',
      'https://api.calmchessgames.com/admin/wormhole_device_api.php?action=check',
      'wormhole_device_api.php?action=check',
      '../wormhole_device_api.php?action=check',
      '../admin/wormhole_device_api.php?action=check',
      'admin/wormhole_device_api.php?action=check',
      '/wormhole_device_api.php?action=check'
    ];
    for (const ep of checkEndpoints) {
      try {
        const r = await fetch(ep, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (r && r.ok) {
          checkResult = await r.json().catch(() => null);
          if (checkResult) break;
        }
      } catch (e) {
        // try next endpoint
      }
    }

    if (checkResult && checkResult.supported === false) {
      showUnsupportedBadge(mode, checkResult.reason, checkResult.recommended_mode || 'desktop-xr');
      return;
    } else if (checkResult && checkResult.supported === true) {
      hideUnsupportedBadge();
    } else {
      // Local hardware capability check fallback when API is offline
      if (mode === 'desktop-vr' && !detectedHardware.vrSupported) {
        showUnsupportedBadge(mode, "Hardware / Browser does not support WebXR 'immersive-vr' session. Connect an OpenXR/PCVR headset.", 'desktop-xr');
        return;
      } else if (mode === 'mobile-ar' && !detectedHardware.arSupported) {
        showUnsupportedBadge(mode, "Hardware / Browser does not support WebXR 'immersive-ar' (ARCore / ARKit session).", 'desktop-xr');
        return;
      } else {
        hideUnsupportedBadge();
      }
    }
  }

  activateModeParameters(mode);
}

function activateModeParameters(mode) {
  if (mode === 'desktop-xr') {
    state.postProcessingEnabled = true;
    scene.background = null;
  } else if (mode === 'desktop-vr') {
    state.postProcessingEnabled = true;
    scene.background = null;
  } else if (mode === 'mobile-xr') {
    state.postProcessingEnabled = false;
    requestDeviceOrientation();
  } else if (mode === 'mobile-ar') {
    state.postProcessingEnabled = false;
    scene.background = null;
  }
}

let baseAlpha = null;
let lastDeviceAlpha = null;
let lastGyroYaw = 0;
let lastGyroPitch = 0;
let touchLookYaw = 0;
let touchLookPitch = 0;
let startCalibrationFrames = 0;

function requestDeviceOrientation() {
  if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
    DeviceOrientationEvent.requestPermission()
      .then(res => {
        if (res === 'granted') {
          window.removeEventListener('deviceorientation', handleOrientation);
          window.addEventListener('deviceorientation', handleOrientation);
        }
      })
      .catch(console.warn);
  } else if (typeof window !== 'undefined') {
    window.removeEventListener('deviceorientation', handleOrientation);
    window.addEventListener('deviceorientation', handleOrientation);
  }
}

// Calibrates and centers the wormhole directly in the viewport
function centerWormholeOnScreen(immediate = true) {
  if (!camera) return;

  state.position.set(0, 0, CONFIG.wormholeDistance);
  state.velocity.set(0, 0, 0);

  if (lastDeviceAlpha !== null) {
    baseAlpha = lastDeviceAlpha;
  } else {
    baseAlpha = null;
  }
  startCalibrationFrames = 5;
  touchLookYaw = 0;
  touchLookPitch = 0;
  lastGyroYaw = 0;
  lastGyroPitch = 0;

  state.yaw = 0;
  state.pitch = 0;
  state.targetYaw = 0;
  state.targetPitch = 0;
  state.isAligningToWormhole = false;

  if (state.isXR && cameraRig) {
    xrBasePoseCaptured = false;
    xrBaseHmdPos.set(0, 0, 0);
    camera.position.set(0, 0, 0);
    camera.rotation.set(0, 0, 0);
    camera.quaternion.identity();
    cameraRig.position.copy(state.position);
    cameraRig.rotation.order = 'YXZ';
    cameraRig.rotation.set(0, 0, 0);
    cameraRig.quaternion.identity();
    cameraRig.updateMatrixWorld(true);
  } else {
    if (cameraRig) {
      cameraRig.position.set(0, 0, 0);
      cameraRig.rotation.set(0, 0, 0);
      cameraRig.quaternion.identity();
      cameraRig.updateMatrixWorld(true);
    }
    camera.position.copy(state.position);
    camera.rotation.order = 'YXZ';
    camera.rotation.set(0, 0, 0);
    camera.quaternion.identity();
  }

  state.crosshair.x = window.innerWidth / 2;
  state.crosshair.y = window.innerHeight / 2;
  if (typeof snapGrid !== 'undefined' && snapGrid.cellWidth > 0 && snapGrid.cellHeight > 0) {
    snapGrid.currentCol = Math.floor(snapGrid.cols / 2);
    snapGrid.currentRow = Math.floor(snapGrid.rows / 2);
    snapGrid.virtualX = (snapGrid.currentCol + 0.5) * snapGrid.cellWidth;
    snapGrid.virtualY = (snapGrid.currentRow + 0.5) * snapGrid.cellHeight;
    state.crosshair.x = snapGrid.virtualX;
    state.crosshair.y = snapGrid.virtualY;
    if (typeof highlightActiveGridBox === 'function') {
      highlightActiveGridBox(snapGrid.currentCol, snapGrid.currentRow);
    }
  }
  const centerCrosshairEl = document.getElementById('center-crosshair');
  if (centerCrosshairEl) {
    centerCrosshairEl.style.left = typeof state.crosshair.x === 'number' ? `${state.crosshair.x}px` : '50%';
    centerCrosshairEl.style.top = typeof state.crosshair.y === 'number' ? `${state.crosshair.y}px` : '50%';
    centerCrosshairEl.style.transform = 'translate(-50%, -50%)';
  }
  const vectorRing = document.getElementById('vector-alignment-ring');
  if (vectorRing) {
    vectorRing.style.left = typeof state.crosshair.x === 'number' ? `${state.crosshair.x}px` : '50%';
    vectorRing.style.top = typeof state.crosshair.y === 'number' ? `${state.crosshair.y}px` : '50%';
    vectorRing.style.transform = 'translate(-50%, -50%)';
  }
}

// Device Orientation Handler calibrated for landscape mode held vertically (0-25 deg or 90-120 deg)
function handleOrientation(e) {
  if (state.isXR) return;
  if (e.beta === null || e.gamma === null) return;

  if (e.alpha !== null && e.alpha !== undefined) {
    lastDeviceAlpha = e.alpha;
    if (baseAlpha === null || startCalibrationFrames > 0) {
      baseAlpha = e.alpha;
      if (startCalibrationFrames > 0) startCalibrationFrames--;
    }
  }

  // Determine current screen orientation angle (0, 90, 180, 270)
  let screenAngle = 0;
  if (screen.orientation && typeof screen.orientation.angle === 'number') {
    screenAngle = screen.orientation.angle;
  } else if (typeof window.orientation === 'number') {
    screenAngle = window.orientation;
  }

  const isLandscape = (window.innerWidth > window.innerHeight) ||
                      (screen.orientation && screen.orientation.type && screen.orientation.type.includes('landscape')) ||
                      (Math.abs(screenAngle) === 90 || Math.abs(screenAngle) === 270);

  // If viewport is landscape (width > height) but reporting 0 deg, infer from gamma
  if (isLandscape && screenAngle === 0) {
    screenAngle = (e.gamma < 0) ? 270 : 90;
  }

  // Device orientation angles in radians
  const b = THREE.MathUtils.degToRad(e.beta || 0);
  const g = THREE.MathUtils.degToRad(e.gamma || 0);

  // Up/Gravity vector in device coordinate frame:
  // In portrait, +Y is up, +X is right, +Z is out of screen.
  // In landscape 90 (rotated CCW), +X is up, -Y is right.
  const dx = Math.sin(g) * Math.cos(b);
  const dy = -Math.sin(b);
  const dz = Math.cos(g) * Math.cos(b);

  // Map device axes into screen frame according to screen orientation
  let screenUpX, screenUpY, screenUpZ = dz;
  if (screenAngle === 90) {
    screenUpX = -dy;
    screenUpY = dx;
  } else if (screenAngle === 270 || screenAngle === -90) {
    screenUpX = dy;
    screenUpY = -dx;
  } else if (screenAngle === 180) {
    screenUpX = -dx;
    screenUpY = -dy;
  } else {
    // 0 deg: portrait
    screenUpX = dx;
    screenUpY = -dy;
  }

  // Calculate tilt angle from vertical in screen frame
  // When device is held vertically upright, screenUpY > 0 and screenUpZ = 0.
  // Tilt is positive when tilted back towards player's face (screenUpZ > 0).
  const rawTiltRad = Math.atan2(screenUpZ, screenUpY);
  const rawTiltDeg = THREE.MathUtils.radToDeg(rawTiltRad);
  let tiltDeg = rawTiltDeg;

  const TILT_EPSILON = 1.0; // 1 degree tolerance to absorb sensor noise at boundaries

  // Check second conditional: if phone is between 90-120 degrees
  const isBetween90And120 = (
    (tiltDeg >= (90 - TILT_EPSILON) && tiltDeg <= (120 + TILT_EPSILON)) ||
    (rawTiltDeg >= (90 - TILT_EPSILON) && rawTiltDeg <= (120 + TILT_EPSILON)) ||
    (Math.abs(e.gamma) >= (90 - TILT_EPSILON) && Math.abs(e.gamma) <= (120 + TILT_EPSILON)) ||
    (Math.abs(e.beta) >= (90 - TILT_EPSILON) && Math.abs(e.beta) <= (120 + TILT_EPSILON))
  );

  // Gimbal lock / quadrant check for landscape mode:
  // When held in landscape, the front-to-back tilt is fundamentally (90 - |gamma|)
  if (isLandscape) {
    if (!isBetween90And120 && (Math.abs(tiltDeg - 180) < 45 || Math.abs(tiltDeg) > 85)) {
      tiltDeg = 90 - Math.abs(e.gamma);
    }
  }

  let gyroPitch = 0;
  if (isLandscape) {
    // Conditional 1: Primary vertical holding between 0 and 25 degrees (reverted last change)
    const MIN_VERTICAL_TILT = 0;
    const MAX_VERTICAL_TILT = 25;
    const isPrimaryTiltCentered = (tiltDeg >= (MIN_VERTICAL_TILT - TILT_EPSILON) && tiltDeg <= (MAX_VERTICAL_TILT + TILT_EPSILON));

    // Conditional 2: If phone is between 90-120 degrees, the wormhole is in the center of the screen
    const isSecondaryTiltCentered = isBetween90And120;

    if (isPrimaryTiltCentered || isSecondaryTiltCentered) {
      gyroPitch = 0;
    } else if (tiltDeg > (120 + TILT_EPSILON)) {
      // Tilting past 120 degrees pitches upward
      gyroPitch = THREE.MathUtils.degToRad(tiltDeg - (120 + TILT_EPSILON));
    } else if (tiltDeg > (MAX_VERTICAL_TILT + TILT_EPSILON) && tiltDeg < (90 - TILT_EPSILON)) {
      // Tilting back past 25 degrees smoothly pitches the view upward
      gyroPitch = THREE.MathUtils.degToRad(tiltDeg - (MAX_VERTICAL_TILT + TILT_EPSILON));
    } else if (tiltDeg < (MIN_VERTICAL_TILT - TILT_EPSILON)) {
      // Tilting forward past 0 degrees smoothly pitches the view downward
      gyroPitch = THREE.MathUtils.degToRad(tiltDeg - (MIN_VERTICAL_TILT - TILT_EPSILON));
    }
  } else {
    // Portrait mode fallback
    gyroPitch = rawTiltRad;
  }
  gyroPitch = Math.max(-Math.PI * 0.47, Math.min(Math.PI * 0.47, gyroPitch));

  // Yaw relative to calibrated reference heading
  let gyroYaw = 0;
  if (baseAlpha !== null && e.alpha !== null && e.alpha !== undefined) {
    let deltaAlpha = e.alpha - baseAlpha;
    while (deltaAlpha < -180) deltaAlpha += 360;
    while (deltaAlpha > 180) deltaAlpha -= 360;
    gyroYaw = THREE.MathUtils.degToRad(deltaAlpha);
  }

  lastGyroYaw = gyroYaw;
  lastGyroPitch = gyroPitch;

  // Apply to camera view when not animating in alignToWormhole
  if (!state.isAligningToWormhole) {
    state.pitch = gyroPitch + touchLookPitch;
    state.yaw = gyroYaw + touchLookYaw;
    state.pitch = Math.max(-Math.PI * 0.48, Math.min(Math.PI * 0.48, state.pitch));
  }
}

// =============================================================================
// GAMEPAD CONTROLLER API INTEGRATION
// =============================================================================
const gamepadPill = document.getElementById('gamepad-status-pill');
const gamepadNameText = document.getElementById('gamepad-name-text');
const btnToggleController = document.getElementById('btn-toggle-controller');

if (btnToggleController) {
  btnToggleController.setAttribute('tabindex', '-1');
  btnToggleController.addEventListener('focus', () => {
    btnToggleController.blur();
  });
  btnToggleController.addEventListener('click', () => {
    if (state.gamepadMode === 'auto') state.gamepadMode = 'enabled';
    else if (state.gamepadMode === 'enabled') state.gamepadMode = 'disabled';
    else state.gamepadMode = 'auto';

    btnToggleController.textContent = `🎮 Controller: ${state.gamepadMode.toUpperCase()}`;
    updateGamepadUI();
    btnToggleController.blur();
  });
}

window.addEventListener('gamepadconnected', (e) => {
  console.log('[Gamepad] Controller connected:', e.gamepad.id);
  state.gamepadIndex = e.gamepad.index;
  updateGamepadUI(e.gamepad);
  if (!audioMgr.isInitialized) audioMgr.init();
});

window.addEventListener('gamepaddisconnected', (e) => {
  console.log('[Gamepad] Controller disconnected:', e.gamepad.id);
  if (state.gamepadIndex === e.gamepad.index) {
    state.gamepadIndex = null;
  }
  updateGamepadUI(null);
});

function updateGamepadUI(pad = null) {
  if (!pad && state.gamepadIndex !== null) {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    pad = pads[state.gamepadIndex];
  }

  if (pad && state.gamepadMode !== 'disabled') {
    if (gamepadPill) gamepadPill.classList.add('connected');
    const simpleName = pad.id.includes('Xbox') ? 'XBOX' : (pad.id.includes('Dual') ? 'PS5/4' : 'PAD');
    if (gamepadNameText) gamepadNameText.textContent = `${simpleName}: ON`;
  } else {
    if (gamepadPill) gamepadPill.classList.remove('connected');
    if (gamepadNameText) gamepadNameText.textContent = `PAD: ${state.gamepadMode === 'disabled' ? 'OFF' : 'AUTO'}`;
  }
}

function checkGamepadPauseOnly() {
  pollGamepad(0);
}

function pollGamepad(delta) {
  if (state.gamepadMode === 'disabled') return;
  const gamepads = navigator.getGamepads ? navigator.getGamepads() : [];
  if (!gamepads) return;

  for (let i = 0; i < gamepads.length; i++) {
    const pad = gamepads[i];
    if (!pad) continue;

    const isWheelOpen = typeof isWeaponWheelOpen === 'function' && isWeaponWheelOpen();

    // Start / Select button: Toggle pause or close weapon wheel
    const btnStart = pad.buttons[9] ? pad.buttons[9].pressed : false;
    const btnSelect = pad.buttons[8] ? pad.buttons[8].pressed : false;
    if ((btnStart && !state.lastPadButtons[9]) || (btnSelect && !state.lastPadButtons[8])) {
      if (isWheelOpen) {
        closeWeaponWheel();
      } else {
        setGamePaused(!state.isPaused);
      }
      vibratePad(pad, 100);
      state.lastPadButtons[9] = btnStart;
      state.lastPadButtons[8] = btnSelect;
      break;
    }

    if (state.isPaused) {
      if (isWheelOpen) {
        // When weapons arsenal is open:
        // Left Button (LB - Button 4): Select segments (cycle next segment)
        const btnLB = pad.buttons[4] ? pad.buttons[4].pressed : false;
        if (btnLB && !state.lastPadButtons[4]) {
          cycleWheelSegment();
          vibratePad(pad, 70);
        }

        // A Button (Button 0): Select / Equip the highlighted segment
        const btnA = pad.buttons[0] ? (pad.buttons[0].pressed || pad.buttons[0].value > 0.4) : false;
        if (btnA && !state.lastPadButtons[0]) {
          selectHighlightedWheelSegment();
          vibratePad(pad, 120);
        }

        // B Button (Button 1): Close / Cancel Arsenal
        const btnB = pad.buttons[1] ? pad.buttons[1].pressed : false;
        if (btnB && !state.lastPadButtons[1]) {
          closeWeaponWheel();
          vibratePad(pad, 70);
        }

        state.lastPadButtons = {
          0: btnA,
          1: btnB,
          2: pad.buttons[2] ? pad.buttons[2].pressed : false,
          3: pad.buttons[3] ? pad.buttons[3].pressed : false,
          4: btnLB,
          5: pad.buttons[5] ? pad.buttons[5].pressed : false,
          6: pad.buttons[6] ? (pad.buttons[6].pressed || pad.buttons[6].value > 0.4) : false,
          7: pad.buttons[7] ? (pad.buttons[7].pressed || pad.buttons[7].value > 0.4) : false,
          8: btnSelect,
          9: btnStart
        };
      } else {
        state.lastPadButtons = {
          0: pad.buttons[0] ? (pad.buttons[0].pressed || pad.buttons[0].value > 0.4) : false,
          1: pad.buttons[1] ? pad.buttons[1].pressed : false,
          2: pad.buttons[2] ? pad.buttons[2].pressed : false,
          3: pad.buttons[3] ? pad.buttons[3].pressed : false,
          4: pad.buttons[4] ? pad.buttons[4].pressed : false,
          5: pad.buttons[5] ? pad.buttons[5].pressed : false,
          6: pad.buttons[6] ? (pad.buttons[6].pressed || pad.buttons[6].value > 0.4) : false,
          7: pad.buttons[7] ? (pad.buttons[7].pressed || pad.buttons[7].value > 0.4) : false,
          8: btnSelect,
          9: btnStart
        };
      }
      break; // Lock out analog flight sticks & combat buttons while paused
    }

    const lx = Math.abs(pad.axes[0]) > CONFIG.gamepadDeadzone ? pad.axes[0] : 0;
    const ly = Math.abs(pad.axes[1]) > CONFIG.gamepadDeadzone ? pad.axes[1] : 0;
    const rx = Math.abs(pad.axes[2]) > CONFIG.gamepadDeadzone ? pad.axes[2] : 0;
    const ry = Math.abs(pad.axes[3]) > CONFIG.gamepadDeadzone ? pad.axes[3] : 0;

    // Crosshair joystick (Left stick): ONLY controls crosshair - NO flight control
    if (lx !== 0 || ly !== 0) {
      if (!aimTouchId && !isMouseAim) {
        state.aimMove.x = lx;
        state.aimMove.y = ly;
        state.aimActive = true;
      }
      handleLeftJoystickFocus();
    } else if (!aimTouchId && !isMouseAim) {
      if (state.aimActive) {
        state.aimActive = false;
        state.aimMove.x = 0;
        state.aimMove.y = 0;
      }
    }

    // Right stick (rx, ry): Pitch & Yaw Look
    state.yaw -= rx * CONFIG.yawSpeed * 22.0;
    state.pitch -= ry * CONFIG.pitchSpeed * 22.0;

    // D-Pad flight steering (Pitch & Yaw)
    if (pad.buttons[14] && pad.buttons[14].pressed) state.yaw += CONFIG.yawSpeed * 22.0 * delta * 60;
    if (pad.buttons[15] && pad.buttons[15].pressed) state.yaw -= CONFIG.yawSpeed * 22.0 * delta * 60;
    if (pad.buttons[12] && pad.buttons[12].pressed) state.pitch += CONFIG.pitchSpeed * 22.0 * delta * 60;
    if (pad.buttons[13] && pad.buttons[13].pressed) state.pitch -= CONFIG.pitchSpeed * 22.0 * delta * 60;
    state.pitch = Math.max(-Math.PI * 0.48, Math.min(Math.PI * 0.48, state.pitch));

    // Left Trigger (LT - Button 6): Sub-light brake / reverse deceleration
    const l2 = pad.buttons[6] ? pad.buttons[6].value : 0;
    if (l2 > 0.1) state.velocity.multiplyScalar(0.85);

    // Left Button (LB - Button 4): Open The Weapons (Arsenal)
    const btnLB = pad.buttons[4] ? pad.buttons[4].pressed : false;
    if (btnLB && !state.lastPadButtons[4]) {
      openWeaponWheel();
      vibratePad(pad, 120);
    }

    // Right Button (RB - Button 5): Cycle the weapons
    const btnRB = pad.buttons[5] ? pad.buttons[5].pressed : false;
    if (btnRB && !state.lastPadButtons[5]) {
      weaponsSystem.cycleWeapon();
      vibratePad(pad, 80);
    }

    // Right Trigger (RT - Button 7) or A Button (Button 0): Fire weapon ONE SHOT at a time
    const btnRT = pad.buttons[7] ? (pad.buttons[7].pressed || pad.buttons[7].value > 0.4) : false;
    const btnA = pad.buttons[0] ? (pad.buttons[0].pressed || pad.buttons[0].value > 0.4) : false;

    if ((btnRT && !state.lastPadButtons[7]) || (btnA && !state.lastPadButtons[0])) {
      fireLaserBeam();
      state.flightLockoutUntil = performance.now() + 2000;
      vibratePad(pad, 100);
    }

    // B Button (Button 1): Rapid fire weapon continuously while held
    const btnB = pad.buttons[1] ? pad.buttons[1].pressed : false;
    if (btnB) {
      fireLaserBeam();
    }

    // X Button (Button 2): Calibrate Warp Coils
    if (pad.buttons[2] && pad.buttons[2].pressed && !state.lastPadButtons[2]) {
      const uncalibrated = state.coils.findIndex(c => !c);
      if (uncalibrated !== -1) {
        const cBtn = document.getElementById(`btn-coil-${uncalibrated + 1}`);
        if (cBtn) cBtn.click();
        vibratePad(pad, 200);
      }
    }

    // Y Button (Button 3): Warp Jump Trigger
    if (pad.buttons[3] && pad.buttons[3].pressed && !state.lastPadButtons[3]) {
      triggerWarpJump();
      vibratePad(pad, 400);
    }

    state.lastPadButtons = {
      0: btnA,
      1: btnB,
      2: pad.buttons[2] ? pad.buttons[2].pressed : false,
      3: pad.buttons[3] ? pad.buttons[3].pressed : false,
      4: btnLB,
      5: btnRB,
      6: pad.buttons[6] ? (pad.buttons[6].pressed || pad.buttons[6].value > 0.4) : false,
      7: btnRT,
      8: btnSelect,
      9: btnStart
    };

    break;
  }
}

function vibratePad(pad, durationMs) {
  if (pad && pad.vibrationActuator && typeof pad.vibrationActuator.playEffect === 'function') {
    pad.vibrationActuator.playEffect('dual-rumble', {
      startDelay: 0,
      duration: durationMs,
      weakMagnitude: 0.6,
      strongMagnitude: 0.9
    }).catch(() => {});
  }
}

// =============================================================================
// MOBILE TOUCH VIRTUAL JOYSTICKS (LEFT: CROSSHAIR AIM ONLY, RIGHT: FIRE & FLIGHT)
// =============================================================================
const touchStickZone = document.getElementById('touch-stick-zone');
const touchStickKnob = document.getElementById('touch-stick-knob');
const aimStickZone = document.getElementById('aim-stick-zone');
const aimStickKnob = document.getElementById('aim-stick-knob');
const touchBtnScan = document.getElementById('touch-btn-scan');
const touchBtnWarp = document.getElementById('touch-btn-warp');
const throttleSliderContainer = document.getElementById('throttle-slider-container');
const throttleSliderWrapper = document.getElementById('throttle-slider-wrapper');
const customThrottleSlider = document.getElementById('custom-throttle-slider');
const throttleValueBadge = document.getElementById('throttle-value-badge');
const btnThrottleStop = document.getElementById('btn-throttle-stop');
const btnThrottleRev = document.getElementById('btn-throttle-rev');
const btnThrottleFwd = document.getElementById('btn-throttle-fwd');

function setThrottleLockout(locked) {
  const isTimeLocked = performance.now() < state.throttleLockoutUntil;
  const shouldBeLocked = !!locked || isTimeLocked;
  state.throttleLocked = shouldBeLocked;
  if (customThrottleSlider) {
    customThrottleSlider.disabled = shouldBeLocked;
  }
  if (btnThrottleRev) {
    btnThrottleRev.disabled = shouldBeLocked;
  }
  if (btnThrottleFwd) {
    btnThrottleFwd.disabled = shouldBeLocked;
  }
  if (btnThrottleStop) {
    btnThrottleStop.disabled = shouldBeLocked;
  }
  if (throttleSliderContainer) {
    throttleSliderContainer.classList.toggle('throttle-locked', shouldBeLocked);
  }
}

function stopThrottle(reason = null) {
  if (customThrottleSlider) {
    customThrottleSlider.value = 0;
  }
  state.throttleValue = 0;
  state.velocity.set(0, 0, 0); // Immediate all stop
  if (throttleValueBadge) {
    throttleValueBadge.classList.remove('forward', 'reverse');
    throttleValueBadge.textContent = '0% [STOP]';
  }
  if (btnThrottleRev) btnThrottleRev.classList.remove('active');
  if (btnThrottleFwd) btnThrottleFwd.classList.remove('active');
  handleFlightActivity();
}

let stickCenter = { x: 0, y: 0 };
let aimStickCenter = { x: 0, y: 0 };
const maxStickRadius = 38;

let flightTouchId = null;
let aimTouchId = null;
let flightTouchStartX = 0;
let flightTouchStartY = 0;
let flightTapStartTime = 0;
let isMouseFlight = false;
let mouseFlightStartX = 0;
let mouseFlightStartY = 0;
let mouseFlightStartTime = 0;
let isMouseAim = false;
let lastFireTapTime = 0;
let lastAimCenterTapTime = 0;
const AIM_STICK_DEADZONE_PX = 6;

// 1. RIGHT THUMB JOYSTICK (TAP TO FIRE LASER / HOLD FOR FLIGHT NAVIGATION)
if (touchStickZone) {
  touchStickZone.setAttribute('tabindex', '0');
  ['focus', 'focusin', 'pointerdown'].forEach(evt => {
    touchStickZone.addEventListener(evt, () => {
      handleFlightActivity();
    });
  });
  if (touchStickKnob) {
    touchStickKnob.setAttribute('tabindex', '0');
    ['focus', 'focusin', 'pointerdown'].forEach(evt => {
      touchStickKnob.addEventListener(evt, () => {
        handleFlightActivity();
      });
    });
  }

  touchStickZone.addEventListener('touchstart', (e) => {
    e.preventDefault();
    e.stopPropagation();
    const rect = touchStickZone.getBoundingClientRect();
    stickCenter = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };

    for (let i = 0; i < e.changedTouches.length; i++) {
      const touch = e.changedTouches[i];
      if (touch.target === touchStickZone || touchStickZone.contains(touch.target)) {
        flightTouchId = touch.identifier;
        flightTouchStartX = touch.clientX;
        flightTouchStartY = touch.clientY;
        flightTapStartTime = performance.now();
        state.touchActive = true;
        setThrottleLockout(true);
        // Wait 2 seconds before flight navigation (was 3 seconds)
        state.flightLockoutUntil = performance.now() + 2000;
        updateStickPos(touch.clientX, touch.clientY);
        handleFlightActivity(); // Closes panels if open
        break;
      }
    }
    if (!audioMgr.isInitialized) audioMgr.init();
    lockLandscape();
  }, { passive: false });

  window.addEventListener('touchmove', (e) => {
    if (!state.touchActive) return;
    const touchList = (e.touches && e.touches.length > 0) ? e.touches : e.changedTouches;
    if (touchList) {
      for (let i = 0; i < touchList.length; i++) {
        const touch = touchList[i];
        if (touch.identifier === flightTouchId || touch.target === touchStickZone || touchStickZone.contains(touch.target)) {
          updateStickPos(touch.clientX, touch.clientY);
          handleFlightActivity();
          break;
        }
      }
    }
  }, { passive: true });

  const endFlightTouch = (e) => {
    if (!state.touchActive) return;
    let ended = false;
    let endClientX = flightTouchStartX;
    let endClientY = flightTouchStartY;

    if (e.changedTouches) {
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === flightTouchId || (e.touches && e.touches.length === 0)) {
          ended = true;
          endClientX = e.changedTouches[i].clientX;
          endClientY = e.changedTouches[i].clientY;
          break;
        }
      }
    } else {
      ended = true;
    }

    if (ended) {
      const duration = performance.now() - flightTapStartTime;
      const dragDelta = Math.hypot(endClientX - flightTouchStartX, endClientY - flightTouchStartY);
      const wasTap = (duration < 550 && dragDelta < 35);

      state.touchActive = false;
      setThrottleLockout(false);
      flightTouchId = null;
      state.touchMove.x = 0;
      state.touchMove.y = 0;
      if (touchStickKnob) touchStickKnob.style.transform = 'translate(0px, 0px)';

      // Switched fire button to right hand joystick:
      // Each time fire button is tapped, fire laser and reset the 2-second lockout timer
      if (wasTap) {
        lastFireTapTime = performance.now();
        fireLaserBeam();
        state.flightLockoutUntil = performance.now() + 2000;
      }
    }
  };

  window.addEventListener('touchend', endFlightTouch);
  window.addEventListener('touchcancel', endFlightTouch);

  // Mouse interaction for right joystick
  touchStickZone.addEventListener('mousedown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    const rect = touchStickZone.getBoundingClientRect();
    stickCenter = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    isMouseFlight = true;
    state.touchActive = true;
    setThrottleLockout(true);
    mouseFlightStartX = e.clientX;
    mouseFlightStartY = e.clientY;
    mouseFlightStartTime = performance.now();
    // Wait 2 seconds before flight navigation (was 3 seconds)
    state.flightLockoutUntil = performance.now() + 2000;
    updateStickPos(e.clientX, e.clientY);
    handleFlightActivity();
  });

  window.addEventListener('mousemove', (e) => {
    if (isMouseFlight) {
      updateStickPos(e.clientX, e.clientY);
      handleFlightActivity();
    }
  });

  window.addEventListener('mouseup', (e) => {
    if (isMouseFlight) {
      const duration = performance.now() - mouseFlightStartTime;
      const dragDelta = Math.hypot(e.clientX - mouseFlightStartX, e.clientY - mouseFlightStartY);
      const wasTap = (duration < 550 && dragDelta < 30);
      isMouseFlight = false;
      state.touchActive = false;
      setThrottleLockout(false);
      state.touchMove.x = 0;
      state.touchMove.y = 0;
      if (touchStickKnob) touchStickKnob.style.transform = 'translate(0px, 0px)';
      if (wasTap) {
        lastFireTapTime = performance.now();
        fireLaserBeam();
        state.flightLockoutUntil = performance.now() + 2000;
      }
    }
  });

  // Direct click / tap backup on right stick to fire laser and lockout for 2s
  touchStickZone.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (performance.now() - lastFireTapTime < 250) return;
    lastFireTapTime = performance.now();
    handleFlightActivity();
    fireLaserBeam();
    state.flightLockoutUntil = performance.now() + 2000;
  });
}

function updateStickPos(clientX, clientY) {
  const dx = clientX - stickCenter.x;
  const dy = clientY - stickCenter.y;
  const dist = Math.hypot(dx, dy);
  const angle = Math.atan2(dy, dx);
  const clampedDist = Math.min(dist, maxStickRadius);

  const knobX = Math.cos(angle) * clampedDist;
  const knobY = Math.sin(angle) * clampedDist;

  if (touchStickKnob) {
    touchStickKnob.style.transform = `translate(${knobX}px, ${knobY}px)`;
  }

  // Dead zone
  if (clampedDist < 8) {
    state.touchMove.x = 0;
    state.touchMove.y = 0;
  } else {
    state.touchMove.x = (knobX / maxStickRadius);
    state.touchMove.y = (knobY / maxStickRadius);
  }
}

// 2. LEFT THUMB AIM JOYSTICK (RAPIDLY MOVES CROSSHAIR RETICLE - NO FLIGHT CONTROL)
if (aimStickZone) {
  aimStickZone.setAttribute('tabindex', '0');
  ['focus', 'focusin', 'pointerdown'].forEach(evt => {
    aimStickZone.addEventListener(evt, (e) => {
      handleLeftJoystickFocus(e);
    });
  });
  if (aimStickKnob) {
    aimStickKnob.setAttribute('tabindex', '0');
    ['focus', 'focusin', 'pointerdown'].forEach(evt => {
      aimStickKnob.addEventListener(evt, (e) => {
        handleLeftJoystickFocus(e);
      });
    });
  }

  aimStickZone.addEventListener('touchstart', (e) => {
    e.preventDefault();
    e.stopPropagation();
    handleLeftJoystickFocus(e);
    const rect = aimStickZone.getBoundingClientRect();
    aimStickCenter = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };

    for (let i = 0; i < e.changedTouches.length; i++) {
      const touch = e.changedTouches[i];
      if (touch.target === aimStickZone || aimStickZone.contains(touch.target)) {
        aimTouchId = touch.identifier;
        state.aimActive = true;
        updateAimStickPos(touch.clientX, touch.clientY);
        break;
      }
    }
    if (!audioMgr.isInitialized) audioMgr.init();
    lockLandscape();
  }, { passive: false });

  window.addEventListener('touchmove', (e) => {
    if (!state.aimActive) return;
    const touchList = (e.touches && e.touches.length > 0) ? e.touches : e.changedTouches;
    if (touchList) {
      for (let i = 0; i < touchList.length; i++) {
        const touch = touchList[i];
        if (touch.identifier === aimTouchId || touch.target === aimStickZone || (aimStickZone && aimStickZone.contains(touch.target))) {
          handleLeftJoystickFocus();
          updateAimStickPos(touch.clientX, touch.clientY);
          break;
        }
      }
    }
  }, { passive: true });

  const endAimTouch = (e) => {
    if (!state.aimActive) return;
    let ended = false;

    if (e && e.changedTouches) {
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === aimTouchId || (e.touches && e.touches.length === 0)) {
          ended = true;
          break;
        }
      }
    } else {
      ended = true;
    }

    if (ended) {
      state.aimActive = false;
      aimTouchId = null;
      state.aimMove.x = 0;
      state.aimMove.y = 0;
      if (aimStickKnob) aimStickKnob.style.transform = 'translate(0px, 0px)';

      // On mobile device type: touching then lifting finger off the lower-left thumb pad
      // ALWAYS snaps the crosshair back to the center aim grid so it never stays stuck at an edge.
      if (isMobileLeftPadTapCenterSnapActive()) {
        lastAimCenterTapTime = performance.now();
        snapCrosshairToCenterAimGrid({ source: 'left-pad-release' });
      } else {
        snapCrosshairToCurrentGridCenter();
      }
      updateMobileControlsVisibility();
    }
  };

  window.addEventListener('touchend', endAimTouch);
  window.addEventListener('touchcancel', endAimTouch);

  // Mouse interaction for Aim stick (mobile emulation & testing - lifting pointer snaps to center on mobile)
  aimStickZone.addEventListener('mousedown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    handleLeftJoystickFocus(e);
    state.isMouseDown = false;
    const rect = aimStickZone.getBoundingClientRect();
    aimStickCenter = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    isMouseAim = true;
    state.aimActive = true;
    updateAimStickPos(e.clientX, e.clientY);
  });

  window.addEventListener('mousemove', (e) => {
    if (isMouseAim) {
      handleLeftJoystickFocus();
      state.isMouseDown = false;
      updateAimStickPos(e.clientX, e.clientY);
    }
  });

  window.addEventListener('mouseup', () => {
    if (isMouseAim) {
      isMouseAim = false;
      state.aimActive = false;
      state.aimMove.x = 0;
      state.aimMove.y = 0;
      if (aimStickKnob) aimStickKnob.style.transform = 'translate(0px, 0px)';

      if (isMobileLeftPadTapCenterSnapActive()) {
        lastAimCenterTapTime = performance.now();
        snapCrosshairToCenterAimGrid({ source: 'left-pad-release' });
      } else {
        snapCrosshairToCurrentGridCenter();
      }
      updateMobileControlsVisibility();
    }
  });

  aimStickZone.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isMobileLeftPadTapCenterSnapActive()) return;
    if (performance.now() - lastAimCenterTapTime < 250) return;
    lastAimCenterTapTime = performance.now();
    handleLeftJoystickFocus(e);
    snapCrosshairToCenterAimGrid({ source: 'left-pad-click' });
  });
}

function updateAimStickPos(clientX, clientY) {
  const dx = clientX - aimStickCenter.x;
  const dy = clientY - aimStickCenter.y;
  const dist = Math.hypot(dx, dy);
  const angle = Math.atan2(dy, dx);
  const clampedDist = Math.min(dist, maxStickRadius);

  const knobX = Math.cos(angle) * clampedDist;
  const knobY = Math.sin(angle) * clampedDist;

  if (aimStickKnob) {
    aimStickKnob.style.transform = `translate(${knobX}px, ${knobY}px)`;
  }

  // Smooth analog deadzone near pad center (6px) so light center touch stays rock-steady
  if (clampedDist < AIM_STICK_DEADZONE_PX) {
    state.aimMove.x = 0;
    state.aimMove.y = 0;
  } else {
    const activeMag = (clampedDist - AIM_STICK_DEADZONE_PX) / Math.max(1, maxStickRadius - AIM_STICK_DEADZONE_PX);
    state.aimMove.x = Math.cos(angle) * activeMag;
    state.aimMove.y = Math.sin(angle) * activeMag;
  }
  updateMobileControlsVisibility();
}

// =============================================================================
// CUSTOM CRUISE THROTTLE SLIDER & REVERSE TOGGLE
// =============================================================================
function updateThrottleFromSlider(rawVal) {
  if (state.throttleLocked || performance.now() < state.throttleLockoutUntil) return;
  const val = parseFloat(rawVal) || 0;
  // Maps -100..100 to -1.0 (reverse) to +1.0 (forward)
  state.throttleValue = val / 100;
  if (Math.abs(state.throttleValue) > 0.005) {
    state.laserEngineHaltNotified = false; // Engines are actively thrusting again
  }

  if (throttleValueBadge) {
    throttleValueBadge.classList.remove('forward', 'reverse');
    if (btnThrottleRev) btnThrottleRev.classList.remove('active');
    if (btnThrottleFwd) btnThrottleFwd.classList.remove('active');

    if (val > 0) {
      throttleValueBadge.textContent = `+${Math.round(val)}% FWD`;
      throttleValueBadge.classList.add('forward');
      if (btnThrottleFwd) btnThrottleFwd.classList.add('active');
    } else if (val < 0) {
      throttleValueBadge.textContent = `${Math.round(val)}% REV`;
      throttleValueBadge.classList.add('reverse');
      if (btnThrottleRev) btnThrottleRev.classList.add('active');
    } else {
      throttleValueBadge.textContent = '0% [STOP]';
    }
  }
  handleFlightActivity();
}

function setSliderFromPointerX(clientX) {
  if (state.throttleLocked || performance.now() < state.throttleLockoutUntil || !customThrottleSlider) return;
  const rect = customThrottleSlider.getBoundingClientRect();
  if (rect.width <= 0) return;
  const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  // Maps 0..1 to -100..100
  let val = Math.round((ratio - 0.5) * 200);
  if (Math.abs(val) < 6) val = 0; // Snap to center Neutral/Stop
  customThrottleSlider.value = val;
  updateThrottleFromSlider(val);
}

function toggleReverseThrottle() {
  if (state.throttleLocked || performance.now() < state.throttleLockoutUntil) return;
  // If moving forward, invert to reverse at the same speed
  if (state.throttleValue > 0.005) {
    const targetVal = -Math.round(state.throttleValue * 100);
    if (customThrottleSlider) customThrottleSlider.value = targetVal;
    updateThrottleFromSlider(targetVal);
  } else if (state.throttleValue < -0.005) {
    // If already in reverse, toggle back to forward
    const targetVal = Math.abs(Math.round(state.throttleValue * 100));
    if (customThrottleSlider) customThrottleSlider.value = targetVal;
    updateThrottleFromSlider(targetVal);
  } else {
    // If currently stopped, engage reverse cruise at -50%
    const targetVal = -50;
    if (customThrottleSlider) customThrottleSlider.value = targetVal;
    updateThrottleFromSlider(targetVal);
  }
}

function toggleForwardThrottle() {
  if (state.throttleLocked || performance.now() < state.throttleLockoutUntil) return;
  if (state.throttleValue < -0.005) {
    const targetVal = Math.abs(Math.round(state.throttleValue * 100));
    if (customThrottleSlider) customThrottleSlider.value = targetVal;
    updateThrottleFromSlider(targetVal);
  } else if (state.throttleValue > 0.005) {
    const targetVal = 100;
    if (customThrottleSlider) customThrottleSlider.value = targetVal;
    updateThrottleFromSlider(targetVal);
  } else {
    const targetVal = 50;
    if (customThrottleSlider) customThrottleSlider.value = targetVal;
    updateThrottleFromSlider(targetVal);
  }
}

let sliderInteracting = false;
let touchTriggeredStop = false;

function onSliderTouchOrPointerDown(e) {
  if (state.isPaused) return;
  if (state.throttleLocked || performance.now() < state.throttleLockoutUntil) {
    if (e.cancelable) e.preventDefault();
    return;
  }
  e.stopPropagation();

  // If engine is actively thrusting, touching the slider immediately stops all thrust and locks out / delays for 0.3 seconds!
  const isCurrentlyThrusting = Math.abs(state.throttleValue) > 0.005;
  if (isCurrentlyThrusting) {
    stopThrottle('CRUISE ENGINES STOPPED (0%)');
    state.throttleLockoutUntil = performance.now() + 300; // 0.3-second lockout / delay
    setThrottleLockout(true);
    touchTriggeredStop = true;
    sliderInteracting = true;
    if (e.cancelable) e.preventDefault();
    return;
  }

  touchTriggeredStop = false;
  sliderInteracting = true;
  const clientX = (e.touches && e.touches.length > 0) ? e.touches[0].clientX : e.clientX;
  if (clientX !== undefined) {
    setSliderFromPointerX(clientX);
  }
  if (e.cancelable) e.preventDefault();
}

function onSliderTouchOrPointerMove(e) {
  if (!sliderInteracting || state.throttleLocked || performance.now() < state.throttleLockoutUntil) return;
  e.stopPropagation();

  // If this touch initiated an emergency stop while thrusting, ignore dragging on the same touch
  if (touchTriggeredStop) {
    if (e.cancelable) e.preventDefault();
    return;
  }

  const clientX = (e.touches && e.touches.length > 0) ? e.touches[0].clientX : e.clientX;
  if (clientX !== undefined) {
    setSliderFromPointerX(clientX);
  }
  if (e.cancelable) e.preventDefault();
}

function onSliderTouchOrPointerUp(e) {
  if (sliderInteracting) {
    sliderInteracting = false;
    touchTriggeredStop = false;
  }
}

if (throttleSliderWrapper) {
  throttleSliderWrapper.addEventListener('pointerdown', onSliderTouchOrPointerDown);
  throttleSliderWrapper.addEventListener('touchstart', onSliderTouchOrPointerDown, { passive: false });
}

if (customThrottleSlider) {
  customThrottleSlider.addEventListener('pointerdown', onSliderTouchOrPointerDown);
  customThrottleSlider.addEventListener('touchstart', onSliderTouchOrPointerDown, { passive: false });
  customThrottleSlider.addEventListener('input', (e) => {
    updateThrottleFromSlider(e.target.value);
  });
  customThrottleSlider.addEventListener('change', (e) => {
    updateThrottleFromSlider(e.target.value);
  });
}

window.addEventListener('pointermove', onSliderTouchOrPointerMove);
window.addEventListener('pointerup', onSliderTouchOrPointerUp);
window.addEventListener('pointercancel', onSliderTouchOrPointerUp);

window.addEventListener('touchmove', onSliderTouchOrPointerMove, { passive: false });
window.addEventListener('touchend', onSliderTouchOrPointerUp, { passive: false });
window.addEventListener('touchcancel', onSliderTouchOrPointerUp, { passive: false });

if (btnThrottleRev) {
  btnThrottleRev.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    toggleReverseThrottle();
  });
  btnThrottleRev.addEventListener('touchstart', (e) => {
    e.preventDefault();
    e.stopPropagation();
    toggleReverseThrottle();
  }, { passive: false });
}

if (btnThrottleFwd) {
  btnThrottleFwd.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    toggleForwardThrottle();
  });
  btnThrottleFwd.addEventListener('touchstart', (e) => {
    e.preventDefault();
    e.stopPropagation();
    toggleForwardThrottle();
  }, { passive: false });
}

if (btnThrottleStop) {
  btnThrottleStop.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    stopThrottle('CRUISE ENGINES STOPPED (0%)');
  });
  btnThrottleStop.addEventListener('touchstart', (e) => {
    e.preventDefault();
    e.stopPropagation();
    stopThrottle('CRUISE ENGINES STOPPED (0%)');
  }, { passive: false });
}

// =============================================================================
// AUTOMATED 180-DEGREE & 360-DEGREE THRUSTER ROTATION
// =============================================================================
const touchBtnSpin180 = document.getElementById('touch-btn-spin-180');
const btnSpin180 = document.getElementById('btn-spin-180');
const touchBtnSpin360 = document.getElementById('touch-btn-spin-360');
const btnSpin360 = document.getElementById('btn-spin-360');

function execute180Turn() {
  if (state.isPaused) return;
  if (state.isExecuting180Turn || state.activeTurnType === '180') {
    cancelTurn();
    return;
  }
  if (state.isExecuting360Turn || state.activeTurnType === '360') {
    cancelTurn();
  }
  touchLookYaw = state.yaw - lastGyroYaw;
  state.isExecuting180Turn = true;
  state.isExecuting360Turn = false;
  state.activeTurnType = '180';
  state.turnRotationAccumulated = 0;
  state.turnRotationTarget = Math.PI; // 180 degrees (π radians)

  if (touchBtnSpin180) touchBtnSpin180.classList.add('active-spin');
  if (btnSpin180) btnSpin180.classList.add('active');

  if (!audioMgr.isInitialized) audioMgr.init();
  audioMgr.playCoil();
  handleFlightActivity();
}

function execute360Turn() {
  if (state.isPaused) return;
  if (state.isExecuting360Turn || state.activeTurnType === '360') {
    cancelTurn();
    return;
  }
  if (state.isExecuting180Turn || state.activeTurnType === '180') {
    cancelTurn();
  }
  touchLookYaw = state.yaw - lastGyroYaw;
  state.isExecuting360Turn = true;
  state.isExecuting180Turn = false;
  state.activeTurnType = '360';
  state.turnRotationAccumulated = 0;
  state.turnRotationTarget = Math.PI * 2; // Full 360 degrees (2π radians)
  state.turn360Accumulated = 0;
  state.turn360Target = Math.PI * 2;

  if (touchBtnSpin360) touchBtnSpin360.classList.add('active-spin');
  if (btnSpin360) btnSpin360.classList.add('active');

  if (!audioMgr.isInitialized) audioMgr.init();
  audioMgr.playCoil();
  handleFlightActivity();
}

function cancelTurn() {
  const previousType = state.activeTurnType || (state.isExecuting180Turn ? '180' : (state.isExecuting360Turn ? '360' : null));
  state.isExecuting360Turn = false;
  state.isExecuting180Turn = false;
  state.activeTurnType = null;
  state.turnRotationAccumulated = 0;
  state.turn360Accumulated = 0;

  if (touchBtnSpin180) touchBtnSpin180.classList.remove('active-spin');
  if (btnSpin180) btnSpin180.classList.remove('active');
  if (touchBtnSpin360) touchBtnSpin360.classList.remove('active-spin');
  if (btnSpin360) btnSpin360.classList.remove('active');
}

function cancel360Turn() {
  cancelTurn();
}

function cancel180Turn() {
  cancelTurn();
}

if (touchBtnSpin180) {
  touchBtnSpin180.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    execute180Turn();
  });
  touchBtnSpin180.addEventListener('touchstart', (e) => {
    e.preventDefault();
    e.stopPropagation();
    execute180Turn();
  }, { passive: false });
}

if (btnSpin180) {
  btnSpin180.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    execute180Turn();
  });
}

if (touchBtnSpin360) {
  touchBtnSpin360.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    execute360Turn();
  });
  touchBtnSpin360.addEventListener('touchstart', (e) => {
    e.preventDefault();
    e.stopPropagation();
    execute360Turn();
  }, { passive: false });
}

if (btnSpin360) {
  btnSpin360.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    execute360Turn();
  });
}

// 3. SELECTABLE LASER CANNON SYSTEM & CROSSHAIR RETICLE TRACKER
const laserBolts = [];

/**
 * Checks whether a given 3D target mesh (enemy or powerup) is within the inside boundaries
 * of the crosshair outside circle (#vector-alignment-ring, default 70px diameter = 35px radius).
 * Supports standard desktop/mobile projection and WebXR camera viewports.
 */
function isTargetInCrosshairOutsideCircle(targetMesh, customRadius3D = null) {
  if (!targetMesh || !scene || !camera) return false;
  const activeCamera = (typeof renderer !== 'undefined' && renderer && renderer.xr && renderer.xr.isPresenting)
    ? renderer.xr.getCamera()
    : camera;
  if (!activeCamera) return false;

  activeCamera.updateMatrixWorld(true);
  const targetWorldPos = new THREE.Vector3();
  targetMesh.getWorldPosition(targetWorldPos);

  const camWorldPos = new THREE.Vector3();
  activeCamera.getWorldPosition(camWorldPos);

  // Vector from camera to target (using world quaternion so XR/VR cameraRig 180° turns are honored)
  const toTarget = new THREE.Vector3().subVectors(targetWorldPos, camWorldPos);
  const camWorldQuat = new THREE.Quaternion();
  activeCamera.getWorldQuaternion(camWorldQuat);
  const camForward = new THREE.Vector3(0, 0, -1).applyQuaternion(camWorldQuat);

  // Target must be in front of the camera plane
  if (camForward.dot(toTarget) <= 0.1) return false;

  // Project target position into normalized device screen coordinates
  const projected = targetWorldPos.clone().project(activeCamera);
  if (projected.z > 1.0) return false; // Beyond far clipping plane

  const screenW = window.innerWidth || 1920;
  const screenH = window.innerHeight || 1080;
  const targetScreenX = (projected.x * 0.5 + 0.5) * screenW;
  const targetScreenY = (-projected.y * 0.5 + 0.5) * screenH;

  const crosshairX = (state.crosshair && typeof state.crosshair.x === 'number') ? state.crosshair.x : (screenW * 0.5);
  const crosshairY = (state.crosshair && typeof state.crosshair.y === 'number') ? state.crosshair.y : (screenH * 0.5);

  const screenDist = Math.hypot(targetScreenX - crosshairX, targetScreenY - crosshairY);

  // Crosshair outside circle radius (#vector-alignment-ring, 70px diameter -> 35px radius)
  const vectorRing = document.getElementById('vector-alignment-ring');
  const ringRadius = (vectorRing && vectorRing.offsetWidth > 0) ? (vectorRing.offsetWidth * 0.5) : 35;

  // Approximate target radius in screen pixels based on 3D dimensions and camera FOV
  const dist3D = toTarget.length();
  let objScreenRadius = 0;
  if (dist3D > 0.1) {
    let r3D = (typeof customRadius3D === 'number' && customRadius3D > 0) ? customRadius3D : 3.0;
    const fov = activeCamera.fov || 65;
    const fovRad = (fov * Math.PI) / 180;
    objScreenRadius = (r3D / (dist3D * Math.tan(fovRad * 0.5))) * (screenH * 0.5);
  }

  // Inside boundaries of the crosshair outside circle
  return screenDist <= (ringRadius + Math.max(0, objScreenRadius * 0.85));
}

/**
 * Destroys an active 3D enemy instance upon laser bolt hit, triggering full explosion,
 * score increment, powerup drop evaluation, warp readiness evaluation, and objectives update.
 */
function destroyEnemyInstance(e, enemyIndex = -1, forceIgnoreRange = false) {
  if (!e || !e.mesh) return false;
  if (!forceIgnoreRange) {
    const playerPos = getActivePlayerPosition();
    const canDestroy = (activeStageModule && typeof activeStageModule.canPlayerDestroyEnemy === 'function')
      ? activeStageModule.canPlayerDestroyEnemy(e, playerPos)
      : canPlayerDestroyEnemy(e, playerPos);
    if (!canDestroy) return false;
  }
  const deathPos = e.mesh.position.clone();
  const deathCfg = e.config || {};
  const shieldWasDeployed = hasEnemyShieldDeployed(e);

  // If a shield is currently deployed on this enemy, trigger the pooled `decimate_decal`
  // alongside the enemy hull's pooled `destruct` decal (replacing legacy destruct particles).
  if (shieldWasDeployed) {
    if (e.mesh.userData && e.mesh.userData.shieldDecalsController) {
      syncEnemyShieldDecals(e.mesh, 0, 0);
    }
    triggerEnemyShieldDecimationPooled(e, null, { loop: false, followEnemy: false });
  }
  triggerEnemyDestructDecal(e, deathCfg, { loop: false });
  if (typeof week5Explosions !== 'undefined' && week5Explosions && typeof week5Explosions.burst === 'function') {
    week5Explosions.burst(deathPos, { scale: Math.max(0.85, (e.baseScale || 1.0) * 1.15), colorHex: e.weaponColor || 0x00f0ff });
  }

  e.isActive = false;
  disableEnemySmoothMotion(e);
  if (e.mesh) {
    e.mesh.userData.inPool = true;
    e.mesh.userData.isActive = false;
    e.mesh.userData.movementActive = false;
    e.mesh.userData.physicsActive = false;
    e.mesh.userData.weaponsActive = false;
    if (e.mesh.userData && e.mesh.userData.shieldDecalsController) {
      syncEnemyShieldDecals(e.mesh, 0, 0);
    }
  }

  if (e.fromPool && currentStageObjectPool) {
    if (e.mesh && e.mesh.userData && e.mesh.userData.fromProceduralEnemyPool && typeof currentStageObjectPool.despawnProceduralEnemy === 'function') {
      currentStageObjectPool.despawnProceduralEnemy(e.mesh, deathCfg);
    } else if (typeof currentStageObjectPool.despawnEnemy === 'function') {
      currentStageObjectPool.despawnEnemy(e.mesh, deathCfg);
    }
  } else {
    if (scene) scene.remove(e.mesh);
    disposeMeshHierarchy(e.mesh);
  }

  if (typeof enemyIndex === 'number' && enemyIndex >= 0 && enemyIndex < active3DEnemies.length) {
    active3DEnemies.splice(enemyIndex, 1);
  } else {
    const idx = active3DEnemies.indexOf(e);
    if (idx !== -1) active3DEnemies.splice(idx, 1);
  }

  state.stageKills++;
  const bounty = parseInt(deathCfg.score_value || deathCfg.score || 100);
  state.score += bounty;

  // Track boss defeat for stage 5 interactive objectives
  if (currentActiveStage === 5 || (deathCfg && (deathCfg.isBoss || deathCfg.is_boss || (deathCfg.name && deathCfg.name.toLowerCase().includes('titan'))))) {
    if (!state.objectiveActionStates) state.objectiveActionStates = {};
    state.objectiveActionStates['target_boss'] = { progress: 1.0, completed: true };
    state.objectiveActionStates['titan_boss'] = { progress: 1.0, completed: true };
  }

  // Check powerup drop on enemy kill (drop_on_enemy_kill, drop_chance_pct, drop_enemy_type)
  if (typeof checkEnemyPowerupDrop === 'function') {
    checkEnemyPowerupDrop(deathCfg, deathPos);
  }

  evaluateWarpReadiness();
  renderStageObjectivesUI();
}

/**
 * Collects an active 3D powerup instance upon laser bolt hit, applying powerup effects,
 * visual collection fx, and cleaning up geometries/materials.
 */
function collectPowerupInstance(p, powerupIndex = -1) {
  if (!p || p.collected || !p.mesh) return;
  p.collected = true;

  if (typeof window !== 'undefined' && typeof window.applyPowerupEffect === 'function') {
    window.applyPowerupEffect(p);
  } else {
    applyPowerupEffect(p);
  }
  triggerPowerupCollectFx(p.mesh.position, p.colorHex);

  if (scene) scene.remove(p.mesh);
  disposeMeshHierarchy(p.mesh);

  if (typeof powerupIndex === 'number' && powerupIndex >= 0 && powerupIndex < active3DPowerups.length) {
    active3DPowerups.splice(powerupIndex, 1);
  } else {
    const idx = active3DPowerups.indexOf(p);
    if (idx !== -1) active3DPowerups.splice(idx, 1);
  }

  if (typeof pruneUncollectedPowerupsByEnergyState === 'function') {
    pruneUncollectedPowerupsByEnergyState();
  }
}

/**
 * Creates a standalone player laser bolt mesh.
 * Used for fallback creation or pre-allocation inside stage object pools.
 */
const sharedPlayerLaserCache = new Map();

function createPlayerLaserMesh(activeWpn) {
  const baseScale = Number(activeWpn.scale ?? 1.0);
  const scaleX = Number(activeWpn.scale_x ?? 1.0);
  const scaleY = Number(activeWpn.scale_y ?? 1.0);
  const scaleZ = Number(activeWpn.scale_z ?? 1.0);
  const sizeX = Number(activeWpn.size_x ?? (activeWpn.dimensions && activeWpn.dimensions.x) ?? 1.0);
  const sizeY = Number(activeWpn.size_y ?? (activeWpn.dimensions && activeWpn.dimensions.y) ?? 1.0);
  const sizeZ = Number(activeWpn.size_z ?? (activeWpn.dimensions && activeWpn.dimensions.z) ?? 1.0);

  const boltLength = (activeWpn.boltLength || 7.5) * sizeZ;
  const boltRadius = (activeWpn.boltRadius || 0.14) * Math.max(sizeX, sizeY);
  const rawColor = activeWpn.color || activeWpn.color_hex || '#ff2244';
  const colorHex = activeWpn.colorHex !== undefined ? activeWpn.colorHex : (parseInt(rawColor.replace('#', '0x'), 16) || 0xff2244);
  const cacheKey = `${activeWpn.id || 'laser'}_${colorHex}_${boltRadius.toFixed(3)}_${boltLength.toFixed(3)}`;

  let cached = sharedPlayerLaserCache.get(cacheKey);
  if (!cached) {
    const geometry = new THREE.CylinderGeometry(boltRadius * 0.35, boltRadius, boltLength, 8);
    geometry.rotateX(Math.PI / 2);
    const material = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending
    });
    const coreGeom = new THREE.CylinderGeometry(boltRadius * 0.15, boltRadius * 0.35, boltLength * 0.92, 6);
    coreGeom.rotateX(Math.PI / 2);
    const coreMat = new THREE.MeshBasicMaterial({
      color: activeWpn.id === 'blue_laser' ? 0xe0ffff : (activeWpn.id === 'tachyon_lance' ? 0xfff4d6 : 0xffffff),
      transparent: true,
      opacity: 0.95
    });
    cached = { geometry, material, coreGeom, coreMat };
    sharedPlayerLaserCache.set(cacheKey, cached);
  }

  const mesh = new THREE.Mesh(cached.geometry, cached.material);
  const coreMesh = new THREE.Mesh(cached.coreGeom, cached.coreMat);
  mesh.add(coreMesh);

  mesh.name = 'laser_bolt';
  mesh.scale.set(baseScale * scaleX, baseScale * scaleY, baseScale * scaleZ);
  mesh.userData.isLaserBolt = true;
  mesh.userData.isWeapon = true;
  mesh.userData.isCombatGraphic = true;
  mesh.userData.scale = baseScale;
  mesh.userData.scale_x = scaleX;
  mesh.userData.scale_y = scaleY;
  mesh.userData.scale_z = scaleZ;
  mesh.userData.size_x = sizeX;
  mesh.userData.size_y = sizeY;
  mesh.userData.size_z = sizeZ;
  mesh.userData.dimensions = { x: sizeX, y: sizeY, z: sizeZ };
  return mesh;
}

const DESKTOP_RMB_BURST_SHOTS = 5;
const DESKTOP_RMB_RAPID_FIRE_INTERVAL_MS = 95;
const OVERHEAT_ALERT_THROTTLE_MS = 450;

function fireLaserBeam(options = {}) {
  if (state.isPaused || state.isGameOver || state.isCountdownActive || !state.hasStarted) return false;
  if (!scene || !camera) return false;

  const now = performance.now();
  const activeWpn = weaponsSystem.getActiveWeapon();
  if (!weaponsSystem.canFire()) {
    if (activeWpn && activeWpn.isOverheated) {
      if (
        audioMgr &&
        audioMgr.playOverheatAlert &&
        (now - (state.lastOverheatAlertTime || 0)) >= OVERHEAT_ALERT_THROTTLE_MS
      ) {
        state.lastOverheatAlertTime = now;
        audioMgr.playOverheatAlert();
      }
    }
    return false;
  }

  const baseShotIntervalMs = (activeWpn && activeWpn.rapidFireIntervalMs)
    ? activeWpn.rapidFireIntervalMs
    : ((options && options.rapidFire) ? DESKTOP_RMB_RAPID_FIRE_INTERVAL_MS : 110);
  const minShotIntervalMs = baseShotIntervalMs;
  if (now - state.lastLaserShotTime < minShotIntervalMs) return false; // Shot rate throttling
  state.lastLaserShotTime = now;

  // Consume weapon energy (Red laser: 10%, Blue laser: 30%; overheats at 0%)
  weaponsSystem.consumeEnergyOnFire();

  // Lock out right-hand flight for 2 seconds when fire is triggered
  state.flightLockoutUntil = now + 2000;

  // If cruise engine is actively thrusting, halt engine and show notification once.
  // Do not show again on subsequent shots until the engine starts thrusting again.
  const isEngineThrusting = Math.abs(state.throttleValue) > 0.005;
  if (isEngineThrusting && !state.laserEngineHaltNotified) {
    state.laserEngineHaltNotified = true;
    stopThrottle('LASER FIRED: ENGINES ALL STOP (0%)');
  } else {
    stopThrottle(null);
  }

  // Cancel any active automated turns on laser fire
  if (state.activeTurnType || state.isExecuting360Turn || state.isExecuting180Turn) {
    cancelTurn();
  }

  // Sound synthesis based on active weapon
  if (!audioMgr.isInitialized) audioMgr.init();
  audioMgr.playLaser(activeWpn.id);

  // Crosshair visual blast animation
  const crosshairEl = document.getElementById('center-crosshair');
  if (crosshairEl) {
    let fireClass = 'laser-firing';
    if (activeWpn.id === 'blue_laser') fireClass = 'laser-firing-blue';
    else if (activeWpn.id === 'tachyon_lance') fireClass = 'laser-firing-amber';
    crosshairEl.classList.remove('laser-firing', 'laser-firing-blue', 'laser-firing-amber');
    void crosshairEl.offsetWidth; // Reflow
    crosshairEl.classList.add(fireClass);
    if (fireLaserBeam._flashTimeout) {
      clearTimeout(fireLaserBeam._flashTimeout);
    }
    fireLaserBeam._flashTimeout = setTimeout(() => {
      crosshairEl.classList.remove('laser-firing', 'laser-firing-blue', 'laser-firing-amber');
      fireLaserBeam._flashTimeout = null;
    }, 180);
  }

  // 3D Direction raycast from dynamic crosshair screen coordinates
  camera.updateMatrixWorld(true);
  const camWorldPos = new THREE.Vector3();
  const camWorldQuat = new THREE.Quaternion();
  camera.getWorldPosition(camWorldPos);
  camera.getWorldQuaternion(camWorldQuat);

  const ndcX = (state.crosshair.x / window.innerWidth) * 2 - 1;
  const ndcY = -(state.crosshair.y / window.innerHeight) * 2 + 1;
  const raycaster = new THREE.Raycaster();
  raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), camera);

  // Target prioritization: If an enemy (within <= 10,000 KM weapon range) or powerup
  // is inside the crosshair outside circle, aim the blaster bolt straight into the target!
  let targetPoint = null;
  let nearestTargetDist = Infinity;
  const playerPosForAim = getActivePlayerPosition();

  if (typeof active3DEnemies !== 'undefined' && Array.isArray(active3DEnemies)) {
    for (let ei = active3DEnemies.length - 1; ei >= 0; ei--) {
      const e = active3DEnemies[ei];
      if (e && e.mesh && isTargetInCrosshairOutsideCircle(e.mesh)) {
        const distFromPlayer = e.mesh.position.distanceTo(playerPosForAim);
        if (distFromPlayer > WEAPON_MAX_RANGE_UNITS) continue;
        const d = camWorldPos.distanceTo(e.mesh.position);
        if (d < nearestTargetDist) {
          nearestTargetDist = d;
          targetPoint = e.mesh.position.clone();
        }
      }
    }
  }

  if (!targetPoint && typeof active3DPowerups !== 'undefined' && Array.isArray(active3DPowerups)) {
    for (let pi = active3DPowerups.length - 1; pi >= 0; pi--) {
      const p = active3DPowerups[pi];
      if (p && !p.collected && p.mesh && isTargetInCrosshairOutsideCircle(p.mesh)) {
        const d = camWorldPos.distanceTo(p.mesh.position);
        if (d < nearestTargetDist) {
          nearestTargetDist = d;
          targetPoint = p.mesh.position.clone();
        }
      }
    }
  }

  // Fallback target point at max weapon range along crosshair ray
  if (!targetPoint) {
    targetPoint = raycaster.ray.origin.clone().add(raycaster.ray.direction.clone().multiplyScalar(1200));
  }

  // Ship blaster cannons (alternating left / right wingtips)
  const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(camWorldQuat).normalize();
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camWorldQuat).normalize();
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camWorldQuat).normalize();

  if (typeof fireLaserBeam.cannonSide === 'undefined') fireLaserBeam.cannonSide = 1;
  fireLaserBeam.cannonSide = -fireLaserBeam.cannonSide;
  const sideOffset = fireLaserBeam.cannonSide * 0.45;

  const spawnOrigin = camWorldPos.clone()
    .addScaledVector(forward, 0.8)
    .addScaledVector(right, sideOffset)
    .addScaledVector(up, -0.25);

  const direction = new THREE.Vector3().subVectors(targetPoint, spawnOrigin).normalize();
  const boltQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), direction);

  let mesh = null;
  let fromPool = false;

  // Attempt to spawn laser bolt from stage object pool
  if (currentStageObjectPool && typeof currentStageObjectPool.spawnPlayerLaser === 'function') {
    mesh = currentStageObjectPool.spawnPlayerLaser(activeWpn, spawnOrigin, boltQuat);
    if (mesh) {
      fromPool = true;
    }
  }

  // Fallback to fresh creation if no pooled instance available
  if (!mesh) {
    mesh = createPlayerLaserMesh(activeWpn);
    mesh.position.copy(spawnOrigin);
    mesh.quaternion.copy(boltQuat);
    scene.add(mesh);
  }

  laserBolts.push({
    mesh,
    fromPool,
    spawnOrigin: spawnOrigin.clone(),
    prevPosition: spawnOrigin.clone(),
    distanceTraveled: 0,
    maxRangeKm: WEAPON_MAX_RANGE_KM,
    maxRangeUnits: WEAPON_MAX_RANGE_UNITS,
    rangeExpired: false,
    direction,
    speed: activeWpn.bulletSpeed || 550, // units per second
    damage: activeWpn.damagePerHit || 1, // Damage hits for weapons from Game Manager
    scale: activeWpn.scale || 1.0,
    scale_x: activeWpn.scale_x || 1.0,
    scale_y: activeWpn.scale_y || 1.0,
    scale_z: activeWpn.scale_z || 1.0,
    size_x: activeWpn.size_x || (activeWpn.dimensions && activeWpn.dimensions.x) || 1.0,
    size_y: activeWpn.size_y || (activeWpn.dimensions && activeWpn.dimensions.y) || 1.0,
    size_z: activeWpn.size_z || (activeWpn.dimensions && activeWpn.dimensions.z) || 1.0,
    dimensions: activeWpn.dimensions || {
      x: activeWpn.size_x || 1.0,
      y: activeWpn.size_y || 1.0,
      z: activeWpn.size_z || 1.0
    },
    weaponId: activeWpn.id,
    canOverheat: activeWpn.canOverheat,
    drainPct: activeWpn.energyCost,
    spawnTime: now,
    lifetime: activeWpn.bulletLifetime || 2.2 // seconds
  });
  if (typeof week5Synergy !== 'undefined' && week5Synergy && typeof week5Synergy.onWeaponFired === 'function') {
    week5Synergy.onWeaponFired(activeWpn, spawnOrigin, direction);
  }
  return true;
}

function updateLaserBolts(delta) {
  const now = performance.now();
  for (let i = laserBolts.length - 1; i >= 0; i--) {
    if (i >= laserBolts.length) continue;
    const bolt = laserBolts[i];
    if (!bolt || !bolt.mesh) {
      if (i < laserBolts.length && laserBolts[i] === bolt) laserBolts.splice(i, 1);
      continue;
    }
    bolt.prevPosition = bolt.mesh.position.clone();
    const maxRangeUnits = (typeof bolt.maxRangeUnits === 'number' && bolt.maxRangeUnits > 0)
      ? bolt.maxRangeUnits
      : WEAPON_MAX_RANGE_UNITS;
    const remainingRange = Math.max(0, maxRangeUnits - (bolt.distanceTraveled || 0));
    const desiredStep = bolt.speed * delta;
    const actualStep = Math.min(desiredStep, remainingRange);
    bolt.mesh.position.addScaledVector(bolt.direction, actualStep);
    bolt.distanceTraveled = (bolt.distanceTraveled || 0) + actualStep;
    if (bolt.distanceTraveled >= maxRangeUnits - 1e-4) {
      bolt.rangeExpired = true;
    }

    // Requirement: Allow collecting powerups on laser bolt hit (in 3D or within crosshair outside circle)!
    let boltConsumed = false;
    if (typeof active3DPowerups !== 'undefined' && Array.isArray(active3DPowerups) && active3DPowerups.length > 0) {
      for (let pi = active3DPowerups.length - 1; pi >= 0; pi--) {
        const p = active3DPowerups[pi];
        if (!p || p.collected || !p.mesh) continue;

        const hitRadius = Math.max(4.2, (p.config && p.config.scale ? p.config.scale * 3.8 : 4.2));
        const dist = bolt.mesh.position.distanceTo(p.mesh.position);
        const insideCrosshair = isTargetInCrosshairOutsideCircle(p.mesh, hitRadius);

        if (dist < hitRadius || insideCrosshair) {
          boltConsumed = true;
          collectPowerupInstance(p, pi);
          break;
        }
      }
    }

    if (boltConsumed) {
      if (bolt.fromPool && currentStageObjectPool && typeof currentStageObjectPool.despawnPlayerLaser === 'function') {
        currentStageObjectPool.despawnPlayerLaser(bolt.mesh, bolt.weaponId);
      } else {
        scene.remove(bolt.mesh);
        if (bolt.geometry) bolt.geometry.dispose();
        if (bolt.material) bolt.material.dispose();
        if (bolt.coreGeom) bolt.coreGeom.dispose();
        if (bolt.coreMat) bolt.coreMat.dispose();
        if (bolt.light) bolt.mesh.remove(bolt.light);
      }
      const curBoltIdx = (laserBolts[i] === bolt) ? i : laserBolts.indexOf(bolt);
      if (curBoltIdx !== -1) laserBolts.splice(curBoltIdx, 1);
      continue;
    }

    // When combat is active, defer despawning rangeExpired bolts until updateEnemiesCombat
    // runs swept hit-testing up to the exact 10,000 KM weapon range boundary this frame.
    const expiredByRange = bolt.rangeExpired && (!state.hasStarted || state.isPaused || state.isGameOver);
    if (expiredByRange || (now - bolt.spawnTime) * 0.001 > bolt.lifetime) {
      if (bolt.fromPool && currentStageObjectPool && typeof currentStageObjectPool.despawnPlayerLaser === 'function') {
        currentStageObjectPool.despawnPlayerLaser(bolt.mesh, bolt.weaponId);
      } else {
        scene.remove(bolt.mesh);
        if (bolt.geometry) bolt.geometry.dispose();
        if (bolt.material) bolt.material.dispose();
        if (bolt.coreGeom) bolt.coreGeom.dispose();
        if (bolt.coreMat) bolt.coreMat.dispose();
        if (bolt.light) bolt.mesh.remove(bolt.light);
      }
      const curBoltIdx = (laserBolts[i] === bolt) ? i : laserBolts.indexOf(bolt);
      if (curBoltIdx !== -1) laserBolts.splice(curBoltIdx, 1);
    }
  }
}

// =============================================================================
// MOBILE INVISIBLE FULL-SCREEN SNAP GRID SYSTEM
// =============================================================================
// Calculates snap pause duration based on crosshair speed multiplier.
// At speeds above 4.0x, the delay lowers progressively so the crosshair transitions between grid boxes more quickly.
function calculateSnapPauseDuration(speedMult) {
  const mult = typeof speedMult === 'number' ? speedMult : (state.crosshairSpeedMultiplier || 4.00);
  if (mult <= 4.00) {
    // Scales smoothly from ~280ms at lowest speed down to 180ms at default 4.0x
    const factor = Math.max(0, Math.min(1, (mult - 0.4) / (4.0 - 0.4)));
    return Math.round(280 - factor * (280 - 180));
  } else {
    // Progressively lowers the pause delay at speeds above 4.0x down to 50ms at 10.0x
    const factor = Math.max(0, Math.min(1, (mult - 4.0) / (10.0 - 4.0)));
    return Math.round(180 - factor * (180 - 50));
  }
}

const snapGrid = {
  cols: 15,
  rows: 7,
  targetCellSize: 58.8, // 2% smaller than original 60px (60 * 0.98)
  cellWidth: 0,
  cellHeight: 0,
  currentCol: -1,
  currentRow: -1,
  pauseUntil: 0,
  pauseRemainingMs: 0,
  pauseDuration: 180, // dynamically scaled based on crosshairSpeedMultiplier (180ms at default 4.0x)
  virtualX: 0,
  virtualY: 0,
  lastEdgeFactor: 0,
  lastEffectiveSpeedMult: 4.0,
  lastBoxStepMs: 0,
  lastBoxEnteredAt: 0,
  initialized: false
};

function updateMobileSnapGrid() {
  const w = window.innerWidth;
  const h = window.innerHeight;

  // Compute odd number of columns & rows (target cell size 2% smaller: 58.8px base divisor)
  const targetCellSize = 60 * 0.98; // 58.8px per cell (2% smaller than original 60px)
  let cols = Math.round(w / targetCellSize);
  if (cols % 2 === 0) cols += 1; // Ensure odd count for exact screen-center alignment
  if (cols < 3) cols = 3;

  let rows = Math.round(h / targetCellSize);
  if (rows % 2 === 0) rows += 1; // Ensure odd count for exact screen-center alignment
  if (rows < 3) rows = 3;

  snapGrid.cols = cols;
  snapGrid.rows = rows;
  snapGrid.cellWidth = w / cols;
  snapGrid.cellHeight = h / rows;

  const gridEl = document.getElementById('mobile-fullscreen-grid');
  if (gridEl) {
    gridEl.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
    gridEl.style.gridTemplateRows = `repeat(${rows}, 1fr)`;

    // Only rebuild DOM grid boxes if count changed
    if (gridEl.children.length !== cols * rows) {
      gridEl.innerHTML = '';
      const fragment = document.createDocumentFragment();
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const box = document.createElement('div');
          box.className = 'grid-box';
          box.dataset.col = String(c);
          box.dataset.row = String(r);
          fragment.appendChild(box);
        }
      }
      gridEl.appendChild(fragment);
    }
  }

  // If not initialized, initialize center box and virtual position
  if (!snapGrid.initialized) {
    snapGrid.currentCol = Math.floor(cols / 2);
    snapGrid.currentRow = Math.floor(rows / 2);
    snapGrid.virtualX = (snapGrid.currentCol + 0.5) * snapGrid.cellWidth;
    snapGrid.virtualY = (snapGrid.currentRow + 0.5) * snapGrid.cellHeight;
    state.crosshair.x = snapGrid.virtualX;
    state.crosshair.y = snapGrid.virtualY;
    snapGrid.initialized = true;
    highlightActiveGridBox(snapGrid.currentCol, snapGrid.currentRow);
  } else {
    // Keep col/row within bounds on resize and align
    snapGrid.currentCol = Math.min(cols - 1, Math.max(0, snapGrid.currentCol));
    snapGrid.currentRow = Math.min(rows - 1, Math.max(0, snapGrid.currentRow));
    const boxCenterX = (snapGrid.currentCol + 0.5) * snapGrid.cellWidth;
    const boxCenterY = (snapGrid.currentRow + 0.5) * snapGrid.cellHeight;
    snapGrid.virtualX = boxCenterX;
    snapGrid.virtualY = boxCenterY;
    state.crosshair.x = boxCenterX;
    state.crosshair.y = boxCenterY;
    highlightActiveGridBox(snapGrid.currentCol, snapGrid.currentRow);
  }
}

function highlightActiveGridBox(col, row) {
  const gridEl = document.getElementById('mobile-fullscreen-grid');
  if (!gridEl) return;
  const prevActive = gridEl.querySelector('.grid-box.active-snap');
  if (prevActive) prevActive.classList.remove('active-snap');
  const targetIndex = row * snapGrid.cols + col;
  if (gridEl.children[targetIndex]) {
    gridEl.children[targetIndex].classList.add('active-snap');
  }
}

function snapCrosshairToCurrentGridCenter() {
  if (snapGrid.cellWidth > 0 && snapGrid.cellHeight > 0) {
    if (snapGrid.currentCol >= 0 && snapGrid.currentRow >= 0) {
      const boxCenterX = (snapGrid.currentCol + 0.5) * snapGrid.cellWidth;
      const boxCenterY = (snapGrid.currentRow + 0.5) * snapGrid.cellHeight;
      state.crosshair.x = boxCenterX;
      state.crosshair.y = boxCenterY;
      snapGrid.virtualX = boxCenterX;
      snapGrid.virtualY = boxCenterY;
      highlightActiveGridBox(snapGrid.currentCol, snapGrid.currentRow);
    }
  }
}

function isMobileLeftPadTapCenterSnapActive() {
  if (state.mobileLeftPadTapCenterSnapEnabled === true) return true;
  if (state.mobileLeftPadTapCenterSnapEnabled === false) return false;
  return currentActiveDeviceType === 'mobile' || state.xrMode === 'mobile-xr';
}

function setMobileLeftPadTapCenterSnap(enabled) {
  state.mobileLeftPadTapCenterSnapEnabled = !!enabled;
  return state.mobileLeftPadTapCenterSnapEnabled;
}

function setMobileAimGridSpeedCurve(curve) {
  if (!curve || typeof curve !== 'object') return state.mobileAimGridSpeedCurve;
  const centerM = Math.max(1.0, Number(curve.centerMultiplier) || 4.0);
  const midM = Math.max(0.5, Number(curve.midMultiplier) || 2.0);
  const edgeM = Math.max(0.5, Number(curve.edgeMultiplier) || 1.0);
  state.mobileAimGridSpeedCurve = {
    centerMultiplier: centerM,
    midMultiplier: midM,
    edgeMultiplier: edgeM
  };
  return state.mobileAimGridSpeedCurve;
}

/**
 * Computes mobile center-to-edge tapered aim grid speed metrics.
 * - Center aim grid box (edgeFactor = 0.0): 4.0x speed
 * - Midway toward any edge (edgeFactor = 0.5): 2.0x speed
 * - Approaching / at any edge (edgeFactor -> 1.0): 2.0x tapering down to 1.0x speed
 * Both pixel glide velocity and inter-box snap pause scale cleanly with effectiveSpeedMult
 * so 120fps and 60fps devices share identical, smooth box-to-box deceleration toward every edge.
 */
function computeMobileEdgeTaperedAimMetrics(posX, posY, baseSpeedMult = null) {
  const w = window.innerWidth || 844;
  const h = window.innerHeight || 390;
  const cols = Math.max(3, snapGrid.cols || 15);
  const rows = Math.max(3, snapGrid.rows || 7);
  const cellW = snapGrid.cellWidth > 0 ? snapGrid.cellWidth : (w / cols);
  const cellH = snapGrid.cellHeight > 0 ? snapGrid.cellHeight : (h / rows);
  const centerCol = Math.floor(cols / 2);
  const centerRow = Math.floor(rows / 2);
  const centerX = (centerCol + 0.5) * cellW;
  const centerY = (centerRow + 0.5) * cellH;

  const maxSpanX = Math.max(cellW, centerCol * cellW);
  const maxSpanY = Math.max(cellH, centerRow * cellH);

  // Chebyshev distance toward ANY screen edge (left, right, top, bottom, or corner)
  const normX = Math.min(1, Math.abs(posX - centerX) / maxSpanX);
  const normY = Math.min(1, Math.abs(posY - centerY) / maxSpanY);
  const edgeFactor = Math.max(normX, normY);

  const curve = (state.mobileAimGridSpeedCurve && typeof state.mobileAimGridSpeedCurve === 'object')
    ? state.mobileAimGridSpeedCurve
    : { centerMultiplier: 4.0, midMultiplier: 2.0, edgeMultiplier: 1.0 };
  const centerM = Math.max(1.0, Number(curve.centerMultiplier) || 4.0);
  const edgeM = Math.max(0.5, Number(curve.edgeMultiplier) || 1.0);

  // Exact smooth exponential curve: 4.0x at edgeFactor=0 -> 2.0x at edgeFactor=0.5 -> 1.0x at edgeFactor=1.0
  const curveMult = centerM * Math.pow(edgeM / centerM, edgeFactor);

  // Respect user Crosshair Speed slider proportionally around its 4.0x default
  const sliderMult = typeof baseSpeedMult === 'number' ? baseSpeedMult : (state.crosshairSpeedMultiplier || 4.0);
  const sliderScale = Math.max(0.25, sliderMult / 4.0);
  const effectiveSpeedMult = curveMult * sliderScale;

  // Cell-relative travel speed & snap hold (exact 4:2:1 box-to-box cadence at 120fps):
  //   - 4.0x center: ~52ms half-cell glide + 35ms snap pause = ~87ms/box (~11.5 boxes/sec)
  //   - 2.0x mid:    ~104ms half-cell glide + 70ms snap pause = ~174ms/box (~5.75 boxes/sec)
  //   - 1.0x edge:   ~208ms half-cell glide + 140ms snap pause = ~348ms/box (~2.87 boxes/sec)
  const cellSize = (cellW + cellH) * 0.5;
  const pixelsPerSec = cellSize * 2.4 * effectiveSpeedMult;
  const snapPauseMs = Math.round(140 / Math.max(0.5, effectiveSpeedMult));

  return {
    edgeFactor,
    normX,
    normY,
    curveMult,
    effectiveSpeedMult,
    pixelsPerSec,
    snapPauseMs
  };
}

function snapCrosshairToCenterAimGrid(options = {}) {
  if (snapGrid.cellWidth === 0 || snapGrid.cellHeight === 0) {
    updateMobileSnapGrid();
  }
  const centerCol = Math.floor(snapGrid.cols / 2);
  const centerRow = Math.floor(snapGrid.rows / 2);
  const centerX = (snapGrid.cellWidth > 0) ? (centerCol + 0.5) * snapGrid.cellWidth : (window.innerWidth * 0.5);
  const centerY = (snapGrid.cellHeight > 0) ? (centerRow + 0.5) * snapGrid.cellHeight : (window.innerHeight * 0.5);

  snapGrid.currentCol = centerCol;
  snapGrid.currentRow = centerRow;
  snapGrid.virtualX = centerX;
  snapGrid.virtualY = centerY;
  snapGrid.pauseUntil = 0; // Ready immediately for subsequent steering
  snapGrid.pauseRemainingMs = 0;
  snapGrid.lastEdgeFactor = 0;
  snapGrid.lastEffectiveSpeedMult = (state.mobileAimGridSpeedCurve && state.mobileAimGridSpeedCurve.centerMultiplier) || 4.0;
  snapGrid.lastBoxEnteredAt = performance.now();
  state.crosshair.x = centerX;
  state.crosshair.y = centerY;
  state.lastCenterSnapTime = performance.now();

  highlightActiveGridBox(centerCol, centerRow);

  const crosshairEl = document.getElementById('center-crosshair');
  if (crosshairEl) {
    crosshairEl.style.left = `${centerX}px`;
    crosshairEl.style.top = `${centerY}px`;
    crosshairEl.classList.remove('center-snap-pulse');
    void crosshairEl.offsetWidth;
    crosshairEl.classList.add('center-snap-pulse');
    clearTimeout(crosshairEl._centerSnapPulseTimer);
    crosshairEl._centerSnapPulseTimer = setTimeout(() => {
      crosshairEl.classList.remove('center-snap-pulse');
    }, 240);
  }
  const vectorRing = document.getElementById('vector-alignment-ring');
  if (vectorRing) {
    vectorRing.style.left = `${centerX}px`;
    vectorRing.style.top = `${centerY}px`;
  }

  if (options && (options.source === 'left-pad-release' || options.source === 'left-pad-tap' || options.source === 'left-pad-click') && aimStickZone) {
    aimStickZone.classList.remove('center-snap-pulse');
    void aimStickZone.offsetWidth;
    aimStickZone.classList.add('center-snap-pulse');
    clearTimeout(aimStickZone._centerSnapPulseTimer);
    aimStickZone._centerSnapPulseTimer = setTimeout(() => {
      aimStickZone.classList.remove('center-snap-pulse');
    }, 240);
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(12);
      }
    } catch (_) {}
  }

  updateMobileControlsVisibility();
  return { col: centerCol, row: centerRow, x: centerX, y: centerY };
}

function setShowTargetGrid(val) {
  state.showTargetGrid = !!val;
  const gridEl = document.getElementById('mobile-fullscreen-grid');
  if (gridEl) {
    gridEl.classList.toggle('show-debug-grid', state.showTargetGrid);
  }
  document.querySelectorAll('.chk-show-grid').forEach(chk => {
    chk.checked = state.showTargetGrid;
  });
}

// =============================================================================
// MOBILE CONTROLS AUTO-HIDING & DEFENSE HIT MONITOR
// Requirements:
// 1. Only hide controls if mobile is in use!
// 2. When mobile is in use, if crosshair is moving, hide all controls except:
//    - Left crosshair controller (#aim-stick-zone)
//    - Right fire and flight controller (#touch-stick-zone)
//    - Pause button (#btn-quick-pause)
// 3. If pause button is pressed and hidden controls are hidden, unhide those
//    controls but keep usual pause logic that locks out controls.
// 4. If crosshair stops moving, unhide all the hidden controls.
// 5. Make shield and health appear for 1 second each time player takes a hit.
// =============================================================================
let shieldHealthHitTimer = null;

function isMobileInUse() {
  if (currentActiveDeviceType === 'mobile' || currentActiveDeviceType === 'arcore') return true;
  if (state.xrMode === 'mobile-xr' || state.xrMode === 'mobile-ar') return true;
  if (detectedHardware && (detectedHardware.type === 'mobile' || detectedHardware.type === 'tablet')) return true;
  if (typeof window !== 'undefined') {
    if (window.matchMedia && window.matchMedia('(max-width: 1024px), (pointer: coarse), (hover: none)').matches) {
      return true;
    }
    const touchControls = document.getElementById('mobile-touch-controls');
    if (touchControls && window.getComputedStyle(touchControls).display !== 'none') {
      return true;
    }
  }
  return false;
}

function updateMobileControlsVisibility() {
  // Requirement: ONLY hide the controls if mobile is in use
  if (!isMobileInUse()) {
    if (state.mobileControlsHidden || document.body.classList.contains('mobile-crosshair-moving')) {
      state.mobileControlsHidden = false;
      document.body.classList.remove('mobile-crosshair-moving');
    }
    return;
  }

  // Requirement: If pause button is pressed and controls are hidden, unhide them (keeping usual pause lockout)
  if (state.isPaused) {
    if (state.mobileControlsHidden || document.body.classList.contains('mobile-crosshair-moving')) {
      state.mobileControlsHidden = false;
      document.body.classList.remove('mobile-crosshair-moving');
    }
    return;
  }

  // Check if crosshair is actively moving (virtual joystick active & deflected)
  const isMoving = !!(state.aimActive && (Math.abs(state.aimMove.x) > 0.02 || Math.abs(state.aimMove.y) > 0.02));

  if (isMoving) {
    if (!state.mobileControlsHidden) {
      state.mobileControlsHidden = true;
      document.body.classList.add('mobile-crosshair-moving');
    }
  } else {
    // Requirement: If the crosshair stops moving then unhide all the hidden controls
    if (state.mobileControlsHidden) {
      state.mobileControlsHidden = false;
      document.body.classList.remove('mobile-crosshair-moving');
    }
  }
}

function showShieldAndHealthOnHit(durationMs = 1000) {
  const defenseIndicator = document.getElementById('hud-defense-indicator');
  const badgeWrap = document.getElementById('laser-pct-badge-wrap');
  if (!defenseIndicator) return;

  defenseIndicator.classList.add('hit-showing');
  if (badgeWrap) badgeWrap.classList.add('hit-showing-defense');

  if (shieldHealthHitTimer) {
    clearTimeout(shieldHealthHitTimer);
    shieldHealthHitTimer = null;
  }

  shieldHealthHitTimer = setTimeout(() => {
    defenseIndicator.classList.remove('hit-showing');
    if (badgeWrap) badgeWrap.classList.remove('hit-showing-defense');
    shieldHealthHitTimer = null;
  }, durationMs);
}

function updateCrosshairPosition(delta) {
  const now = performance.now();
  const dt = Math.min(0.05, Math.max(0.0005, typeof delta === 'number' && isFinite(delta) ? delta : (1 / 120)));
  const w = window.innerWidth;
  const h = window.innerHeight;

  if (snapGrid.cellWidth === 0 || snapGrid.cellHeight === 0) {
    updateMobileSnapGrid();
  }

  // Move crosshair when aim stick or gamepad is tilted
  if (state.aimActive && (state.aimMove.x !== 0 || state.aimMove.y !== 0)) {
    const mobileTaperedMode = isMobileLeftPadTapCenterSnapActive();

    if (mobileTaperedMode) {
      // Frame-rate-independent delta-driven pause countdown (silky smooth at 120fps & 60fps alike)
      let moveDt = dt;
      if (snapGrid.pauseRemainingMs > 0) {
        const dtMs = dt * 1000;
        if (dtMs < snapGrid.pauseRemainingMs) {
          snapGrid.pauseRemainingMs -= dtMs;
          snapGrid.pauseUntil = now + snapGrid.pauseRemainingMs;
          moveDt = 0;
          if (snapGrid.currentCol >= 0 && snapGrid.currentRow >= 0) {
            state.crosshair.x = (snapGrid.currentCol + 0.5) * snapGrid.cellWidth;
            state.crosshair.y = (snapGrid.currentRow + 0.5) * snapGrid.cellHeight;
            snapGrid.virtualX = state.crosshair.x;
            snapGrid.virtualY = state.crosshair.y;
          }
        } else {
          // Carry over fractional remaining frame time into glide motion so 120fps steps stay exact
          moveDt = (dtMs - snapGrid.pauseRemainingMs) * 0.001;
          snapGrid.pauseRemainingMs = 0;
          snapGrid.pauseUntil = 0;
        }
      }

      if (moveDt > 0) {
        const metrics = computeMobileEdgeTaperedAimMetrics(snapGrid.virtualX, snapGrid.virtualY, state.crosshairSpeedMultiplier);
        snapGrid.lastEdgeFactor = metrics.edgeFactor;
        snapGrid.lastEffectiveSpeedMult = metrics.effectiveSpeedMult;

        // Clamp per-frame displacement below 1 full cell so even dropped frames never skip an aim grid box
        const rawStepX = state.aimMove.x * metrics.pixelsPerSec * moveDt;
        const rawStepY = state.aimMove.y * metrics.pixelsPerSec * moveDt;
        const maxStepX = Math.max(8, snapGrid.cellWidth * 0.85);
        const maxStepY = Math.max(8, snapGrid.cellHeight * 0.85);
        snapGrid.virtualX += Math.max(-maxStepX, Math.min(maxStepX, rawStepX));
        snapGrid.virtualY += Math.max(-maxStepY, Math.min(maxStepY, rawStepY));

        const minX = snapGrid.cellWidth * 0.5;
        const maxX = w - snapGrid.cellWidth * 0.5;
        const minY = snapGrid.cellHeight * 0.5;
        const maxY = h - snapGrid.cellHeight * 0.5;
        snapGrid.virtualX = Math.max(minX, Math.min(maxX, snapGrid.virtualX));
        snapGrid.virtualY = Math.max(minY, Math.min(maxY, snapGrid.virtualY));

        const newCol = Math.min(snapGrid.cols - 1, Math.max(0, Math.floor(snapGrid.virtualX / snapGrid.cellWidth)));
        const newRow = Math.min(snapGrid.rows - 1, Math.max(0, Math.floor(snapGrid.virtualY / snapGrid.cellHeight)));

        if (newCol !== snapGrid.currentCol || newRow !== snapGrid.currentRow) {
          snapGrid.currentCol = newCol;
          snapGrid.currentRow = newRow;

          const boxCenterX = (newCol + 0.5) * snapGrid.cellWidth;
          const boxCenterY = (newRow + 0.5) * snapGrid.cellHeight;

          state.crosshair.x = boxCenterX;
          state.crosshair.y = boxCenterY;
          snapGrid.virtualX = boxCenterX;
          snapGrid.virtualY = boxCenterY;

          // Re-evaluate metrics at the newly entered grid box center so the snap pause slows
          // smoothly as the crosshair gets closer to any edge (4x center -> 2x mid -> 1x edge)
          const boxMetrics = computeMobileEdgeTaperedAimMetrics(boxCenterX, boxCenterY, state.crosshairSpeedMultiplier);
          snapGrid.lastEdgeFactor = boxMetrics.edgeFactor;
          snapGrid.lastEffectiveSpeedMult = boxMetrics.effectiveSpeedMult;
          snapGrid.pauseRemainingMs = boxMetrics.snapPauseMs;
          snapGrid.pauseUntil = now + boxMetrics.snapPauseMs;
          if (snapGrid.lastBoxEnteredAt > 0) {
            snapGrid.lastBoxStepMs = now - snapGrid.lastBoxEnteredAt;
          }
          snapGrid.lastBoxEnteredAt = now;

          highlightActiveGridBox(newCol, newRow);
        } else {
          state.crosshair.x = snapGrid.virtualX;
          state.crosshair.y = snapGrid.virtualY;
        }
      }
    } else {
      // Non-mobile legacy behavior
      if (now < snapGrid.pauseUntil) {
        if (snapGrid.currentCol >= 0 && snapGrid.currentRow >= 0) {
          state.crosshair.x = (snapGrid.currentCol + 0.5) * snapGrid.cellWidth;
          state.crosshair.y = (snapGrid.currentRow + 0.5) * snapGrid.cellHeight;
          snapGrid.virtualX = state.crosshair.x;
          snapGrid.virtualY = state.crosshair.y;
        }
      } else {
        const baseSpeed = Math.max(w, h);
        const speed = baseSpeed * (state.crosshairSpeedMultiplier || 4.00);

        // Move virtual coordinate across the screen
        snapGrid.virtualX += state.aimMove.x * speed * dt;
        snapGrid.virtualY += state.aimMove.y * speed * dt;

        const margin = 10;
        snapGrid.virtualX = Math.max(margin, Math.min(w - margin, snapGrid.virtualX));
        snapGrid.virtualY = Math.max(margin, Math.min(h - margin, snapGrid.virtualY));

        // Calculate which box of the grid the center is entering
        const newCol = Math.min(snapGrid.cols - 1, Math.max(0, Math.floor(snapGrid.virtualX / snapGrid.cellWidth)));
        const newRow = Math.min(snapGrid.rows - 1, Math.max(0, Math.floor(snapGrid.virtualY / snapGrid.cellHeight)));

        // When the center of the crosshair crosses into each box of the grid:
        // The crosshair snaps to the center of the grid box and pauses
        if (newCol !== snapGrid.currentCol || newRow !== snapGrid.currentRow) {
          snapGrid.currentCol = newCol;
          snapGrid.currentRow = newRow;

          const boxCenterX = (newCol + 0.5) * snapGrid.cellWidth;
          const boxCenterY = (newRow + 0.5) * snapGrid.cellHeight;

          state.crosshair.x = boxCenterX;
          state.crosshair.y = boxCenterY;

          // Sync virtual coordinate to snapped box center
          snapGrid.virtualX = boxCenterX;
          snapGrid.virtualY = boxCenterY;

          // Pause duration scales with speed: lowered delay at speeds above 4.0x allows rapid box transitions
          const snapPause = typeof snapGrid.pauseDuration === 'number' ? snapGrid.pauseDuration : calculateSnapPauseDuration(state.crosshairSpeedMultiplier);
          snapGrid.pauseUntil = now + snapPause;

          highlightActiveGridBox(newCol, newRow);
        } else {
          state.crosshair.x = snapGrid.virtualX;
          state.crosshair.y = snapGrid.virtualY;
        }
      }
    }
  }

  const crosshairEl = document.getElementById('center-crosshair');
  if (crosshairEl) {
    crosshairEl.style.left = `${state.crosshair.x}px`;
    crosshairEl.style.top = `${state.crosshair.y}px`;
  }
  const vectorRing = document.getElementById('vector-alignment-ring');
  if (vectorRing) {
    vectorRing.style.left = `${state.crosshair.x}px`;
    vectorRing.style.top = `${state.crosshair.y}px`;
  }

  // Monitor mobile crosshair movement and auto-hide/unhide controls
  updateMobileControlsVisibility();
}

if (touchBtnScan) {
  touchBtnScan.addEventListener('touchstart', (e) => {
    e.preventDefault();
    const btnScan = document.getElementById('btn-do-scan');
    if (btnScan) btnScan.click();
  });
}

if (touchBtnWarp) {
  touchBtnWarp.addEventListener('touchstart', (e) => {
    e.preventDefault();
    triggerWarpJump();
  });
}

function lockLandscape() {
  if (screen.orientation && typeof screen.orientation.lock === 'function') {
    screen.orientation.lock('landscape').catch(() => {});
  }
}

// =============================================================================
// MOBILE AUTO-FULLSCREEN CONTROLLER (CHROME BORDER & CONTROLS AUTO-HIDE)
// Applies exclusively to the Mobile device type (all 6 mobile stage modules):
// 1. Automatically enters fullscreen (navigationUI: 'hide') at the initial
//    splash screen AND upon launching the game so Chrome borders & controls hide.
// 2. Swiping left on the viewport (outside virtual sticks/sliders/panels)
//    toggles fullscreen ON and OFF.
// 3. Pressing the X button (#btn-splash-exit / #btn-countdown-exit-fullscreen /
//    #btn-quick-exit) undoes fullscreen and returns to https://calmchessgames.com.
// =============================================================================
const CALMCHESS_HOME_URL = 'https://calmchessgames.com';

function isMobileDeviceTypeActive() {
  if (currentActiveDeviceType === 'mobile') return true;
  if (state.xrMode === 'mobile-xr') return true;
  return false;
}

function isMobileAutoFullscreenEnabled() {
  if (!isMobileDeviceTypeActive()) return false;
  if (state.mobileAutoFullscreenEnabled === false) return false;
  return true;
}

function getNativeFullscreenElement() {
  if (typeof document === 'undefined') return null;
  return document.fullscreenElement
    || document.webkitFullscreenElement
    || document.mozFullScreenElement
    || document.msFullscreenElement
    || null;
}

function isMobileFullscreenActive() {
  if (!isMobileDeviceTypeActive()) return false;
  return !!(getNativeFullscreenElement() || state.mobileImmersiveFallbackActive);
}

function syncMobileFullscreenUIState(triggerResize = false) {
  const active = isMobileFullscreenActive();
  const prevActive = !!state.mobileFullscreenActive;
  state.mobileFullscreenActive = active;

  if (typeof document !== 'undefined' && document.body) {
    document.body.classList.toggle('mobile-fullscreen-active', active);
    document.body.classList.toggle(
      'mobile-immersive-fullscreen',
      !!(isMobileDeviceTypeActive() && state.mobileImmersiveFallbackActive)
    );
  }

  const exitTitle = active
    ? 'Exit Fullscreen & Return to CalmChessGames.com'
    : 'Exit Game & Return to CalmChessGames.com';
  const exitAria = active
    ? 'Exit Fullscreen and Return to CalmChessGames.com'
    : 'Exit Game to CalmChessGames.com';

  if (typeof document !== 'undefined') {
    for (const id of ['btn-quick-exit', 'btn-countdown-exit-fullscreen', 'btn-splash-exit']) {
      const btnEl = document.getElementById(id);
      if (!btnEl) continue;
      btnEl.title = exitTitle;
      btnEl.setAttribute('aria-label', exitAria);
      if (active) {
        btnEl.dataset.fullscreenExitMode = 'true';
      } else {
        delete btnEl.dataset.fullscreenExitMode;
      }
    }
  }

  if (triggerResize || prevActive !== active) {
    try {
      if (typeof updateMobileSnapGrid === 'function') updateMobileSnapGrid();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('resize'));
        setTimeout(() => {
          try {
            if (typeof updateMobileSnapGrid === 'function') updateMobileSnapGrid();
            window.dispatchEvent(new Event('resize'));
          } catch (_) {}
        }, 120);
      }
    } catch (_) {}
  }

  return active;
}

function setMobileAutoFullscreenConfig(cfg = {}) {
  if (typeof cfg === 'boolean') {
    state.mobileAutoFullscreenEnabled = cfg;
  } else if (cfg && typeof cfg === 'object') {
    if (cfg.enabled !== undefined) state.mobileAutoFullscreenEnabled = !!cfg.enabled;
    if (cfg.autoFullscreenOnLaunch !== undefined) state.mobileAutoFullscreenEnabled = !!cfg.autoFullscreenOnLaunch;
    if (cfg.autoFullscreenOnSplash !== undefined) state.mobileAutoFullscreenOnSplash = !!cfg.autoFullscreenOnSplash;
    if (cfg.exitOnX !== undefined) state.mobileExitFullscreenOnX = !!cfg.exitOnX;
    if (cfg.exitFullscreenOnXButton !== undefined) state.mobileExitFullscreenOnX = !!cfg.exitFullscreenOnXButton;
    if (cfg.xButtonReturnsHome !== undefined) state.mobileXButtonReturnsHome = !!cfg.xButtonReturnsHome;
    if (cfg.xButtonExitsFullscreenAndReturnsHome !== undefined) state.mobileXButtonReturnsHome = !!cfg.xButtonExitsFullscreenAndReturnsHome;
    if (cfg.exitOnSwipeLeft !== undefined) state.mobileExitFullscreenOnSwipeLeft = !!cfg.exitOnSwipeLeft;
    if (cfg.exitFullscreenOnSwipeLeft !== undefined) state.mobileExitFullscreenOnSwipeLeft = !!cfg.exitFullscreenOnSwipeLeft;
    if (cfg.swipeLeftTogglesFullscreen !== undefined) state.mobileSwipeLeftTogglesFullscreen = !!cfg.swipeLeftTogglesFullscreen;
  }
  if (!isMobileDeviceTypeActive() || state.mobileAutoFullscreenEnabled === false) {
    state.mobileImmersiveFallbackActive = false;
  }
  syncMobileFullscreenUIState(false);
  return {
    enabled: isMobileAutoFullscreenEnabled(),
    autoFullscreenOnSplash: state.mobileAutoFullscreenOnSplash !== false,
    exitOnX: state.mobileExitFullscreenOnX !== false,
    xButtonReturnsHome: state.mobileXButtonReturnsHome !== false,
    swipeLeftTogglesFullscreen: state.mobileSwipeLeftTogglesFullscreen !== false && state.mobileExitFullscreenOnSwipeLeft !== false,
    active: isMobileFullscreenActive()
  };
}

function requestMobileAutoFullscreen(reason = 'splash-launch', options = {}) {
  if (!isMobileAutoFullscreenEnabled()) {
    return Promise.resolve({ entered: false, native: false, fallback: false, reason: 'not-mobile-or-disabled' });
  }
  if (typeof document === 'undefined') {
    return Promise.resolve({ entered: false, native: false, fallback: false, reason: 'no-document' });
  }

  state.mobileFullscreenUserExited = false;
  state.mobileImmersiveFallbackActive = true;
  syncMobileFullscreenUIState(true);

  const notifyEntered = () => {
    if (options && options.showToast && typeof showToast === 'function') {
      const msg = reason === 'swipe-left'
        ? 'FULLSCREEN ENABLED (SWIPE LEFT TO EXIT)'
        : 'FULLSCREEN ENABLED';
      showToast(msg, 2000);
    }
  };

  // Subtle mobile address-bar collapse nudge for browsers without native Fullscreen API
  try {
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo(0, 1);
    }
  } catch (_) {}

  if (getNativeFullscreenElement()) {
    if (reason !== 'splash-init' && reason !== 'splash-gesture') {
      lockLandscape();
    }
    syncMobileFullscreenUIState(true);
    notifyEntered();
    return Promise.resolve({ entered: true, native: true, fallback: false, reason });
  }

  const docEl = document.documentElement;
  let fsPromise = null;
  try {
    if (docEl && typeof docEl.requestFullscreen === 'function') {
      try {
        fsPromise = docEl.requestFullscreen({ navigationUI: 'hide' });
      } catch (optErr) {
        fsPromise = docEl.requestFullscreen();
      }
    } else if (docEl && typeof docEl.webkitRequestFullscreen === 'function') {
      fsPromise = docEl.webkitRequestFullscreen();
    } else if (docEl && typeof docEl.mozRequestFullScreen === 'function') {
      fsPromise = docEl.mozRequestFullScreen();
    } else if (docEl && typeof docEl.msRequestFullscreen === 'function') {
      fsPromise = docEl.msRequestFullscreen();
    }
  } catch (syncErr) {
    fsPromise = null;
  }

  if (fsPromise && typeof fsPromise.then === 'function') {
    return fsPromise.then(() => {
      if (reason !== 'splash-init' && reason !== 'splash-gesture') {
        lockLandscape();
      }
      syncMobileFullscreenUIState(true);
      notifyEntered();
      return { entered: true, native: true, fallback: false, reason };
    }).catch((err) => {
      // Retry once without navigationUI option if browser rejected the options object
      if (docEl && typeof docEl.requestFullscreen === 'function' && err && err.name === 'TypeError') {
        try {
          const retryP = docEl.requestFullscreen();
          if (retryP && typeof retryP.then === 'function') {
            return retryP.then(() => {
              if (reason !== 'splash-init' && reason !== 'splash-gesture') {
                lockLandscape();
              }
              syncMobileFullscreenUIState(true);
              notifyEntered();
              return { entered: true, native: true, fallback: false, reason };
            }).catch(() => {
              syncMobileFullscreenUIState(true);
              notifyEntered();
              return { entered: true, native: false, fallback: true, reason };
            });
          }
        } catch (_) {}
      }
      syncMobileFullscreenUIState(true);
      notifyEntered();
      return { entered: true, native: false, fallback: true, reason };
    });
  }

  if (reason !== 'splash-init' && reason !== 'splash-gesture') {
    lockLandscape();
  }
  syncMobileFullscreenUIState(true);
  notifyEntered();
  return Promise.resolve({
    entered: true,
    native: !!getNativeFullscreenElement(),
    fallback: !getNativeFullscreenElement(),
    reason
  });
}

function exitMobileFullscreen(reason = 'user', options = {}) {
  const wasActive = isMobileFullscreenActive();
  const nativeEl = getNativeFullscreenElement();

  state.mobileFullscreenUserExited = true;
  state.mobileImmersiveFallbackActive = false;

  const finalizeExit = () => {
    syncMobileFullscreenUIState(true);
    if (wasActive && !(options && options.silent) && typeof showToast === 'function') {
      const msg = reason === 'swipe-left'
        ? 'EXITED FULLSCREEN (SWIPE LEFT TO RE-ENTER)'
        : 'EXITED FULLSCREEN';
      showToast(msg, 2200);
    }
    return { exited: wasActive || !!nativeEl, reason };
  };

  if (!nativeEl) {
    return Promise.resolve(finalizeExit());
  }

  let exitPromise = null;
  try {
    if (typeof document.exitFullscreen === 'function') {
      exitPromise = document.exitFullscreen();
    } else if (typeof document.webkitExitFullscreen === 'function') {
      exitPromise = document.webkitExitFullscreen();
    } else if (typeof document.mozCancelFullScreen === 'function') {
      exitPromise = document.mozCancelFullScreen();
    } else if (typeof document.msExitFullscreen === 'function') {
      exitPromise = document.msExitFullscreen();
    }
  } catch (_) {
    exitPromise = null;
  }

  if (exitPromise && typeof exitPromise.then === 'function') {
    return exitPromise.then(finalizeExit).catch(finalizeExit);
  }
  return Promise.resolve(finalizeExit());
}

function toggleMobileFullscreen(reason = 'swipe-left') {
  if (!isMobileAutoFullscreenEnabled()) {
    return Promise.resolve({ toggled: false, active: false, reason: 'not-mobile-or-disabled' });
  }
  if (isMobileFullscreenActive()) {
    return exitMobileFullscreen(reason).then((res) => ({
      toggled: true,
      active: false,
      action: 'exited',
      reason,
      detail: res
    }));
  }
  return requestMobileAutoFullscreen(reason, { showToast: true }).then((res) => ({
    toggled: true,
    active: isMobileFullscreenActive(),
    action: 'entered',
    reason,
    detail: res
  }));
}

let isExitingToHome = false;
function exitFullscreenAndQuitGame(reason = 'x-button') {
  if (isExitingToHome) return Promise.resolve({ exitedFullscreen: false, navigated: false });
  isExitingToHome = true;

  const hadFullscreen = !!(isMobileFullscreenActive() || getNativeFullscreenElement());
  const finishNavigation = () => {
    quitGame();
    return { exitedFullscreen: hadFullscreen, navigated: true, url: CALMCHESS_HOME_URL, reason };
  };

  if (!hadFullscreen) {
    return Promise.resolve(finishNavigation());
  }

  // Undo fullscreen cleanly before returning to https://calmchessgames.com (bounded timeout so navigation never stalls)
  return Promise.race([
    exitMobileFullscreen(reason, { silent: true }),
    new Promise((resolve) => setTimeout(resolve, 180))
  ]).then(finishNavigation, finishNavigation);
}

// Arm initial splash screen fullscreen on mobile:
// 1. Immediately requests fullscreen + immersive edge-to-edge layout on startup.
// 2. If Chrome requires a first user gesture to promote native fullscreen on the splash screen,
//    promotes native fullscreen synchronously on the first touch/click anywhere on the splash screen
//    (excluding the X exit button, and respecting if the user intentionally swiped left to exit).
let splashFullscreenGestureBound = false;
function activateSplashMobileFullscreen() {
  if (!isMobileAutoFullscreenEnabled() || state.mobileAutoFullscreenOnSplash === false) return false;
  if (state.mobileFullscreenUserExited) return false;
  const splashEl = typeof document !== 'undefined' ? document.getElementById('wormhole-splash-screen') : null;
  if (!splashEl || !splashEl.parentNode || splashEl.classList.contains('splash-fade-out')) return false;

  requestMobileAutoFullscreen('splash-init');

  if (!splashFullscreenGestureBound) {
    splashFullscreenGestureBound = true;
    const onSplashFirstGesture = (e) => {
      const activeSplash = document.getElementById('wormhole-splash-screen');
      if (!activeSplash || !activeSplash.parentNode || activeSplash.classList.contains('splash-fade-out')) {
        window.removeEventListener('touchstart', onSplashFirstGesture, true);
        window.removeEventListener('pointerdown', onSplashFirstGesture, true);
        splashFullscreenGestureBound = false;
        return;
      }
      if (!isMobileAutoFullscreenEnabled() || state.mobileAutoFullscreenOnSplash === false || state.mobileFullscreenUserExited) {
        return;
      }
      if (e && e.target && typeof e.target.closest === 'function' && e.target.closest('#btn-splash-exit')) {
        return;
      }
      if (!getNativeFullscreenElement()) {
        requestMobileAutoFullscreen('splash-gesture');
      }
    };
    window.addEventListener('touchstart', onSplashFirstGesture, { capture: true, passive: true });
    window.addEventListener('pointerdown', onSplashFirstGesture, { capture: true, passive: true });
  }
  return true;
}

// Keep UI synchronized if browser exits native fullscreen externally (system back / swipe / Esc)
if (typeof document !== 'undefined') {
  const onFullscreenChange = () => {
    const inNative = !!getNativeFullscreenElement();
    if (!inNative && state.mobileFullscreenActive) {
      state.mobileImmersiveFallbackActive = false;
      state.mobileFullscreenUserExited = true;
    }
    syncMobileFullscreenUIState(true);
  };
  document.addEventListener('fullscreenchange', onFullscreenChange);
  document.addEventListener('webkitfullscreenchange', onFullscreenChange);
}

// Global Mobile Swipe-Left Gesture to Toggle Fullscreen ON/OFF (Works on Splash & In-Game; Non-interfering with joysticks/sliders/buttons)
if (typeof window !== 'undefined') {
  const SWIPE_TOGGLE_IGNORE_SELECTOR = [
    '#aim-stick-zone',
    '#touch-stick-zone',
    '.virtual-stick-zone',
    '#throttle-slider-container',
    '#custom-throttle-slider',
    '.mobile-touch-actions',
    '.drawer-content',
    '.drawer-strip-handle',
    '.top-strip-handle',
    '.bottom-strip-handle',
    '#weapon-wheel-overlay',
    '#btn-quick-exit',
    '#btn-countdown-exit-fullscreen',
    '#btn-splash-exit',
    '#btn-quick-pause',
    'button',
    'a',
    'input',
    'select',
    'textarea',
    'label'
  ].join(', ');

  let swipeToggleTrack = null;

  window.addEventListener('touchstart', (e) => {
    if (!isMobileAutoFullscreenEnabled() || state.mobileSwipeLeftTogglesFullscreen === false || state.mobileExitFullscreenOnSwipeLeft === false) {
      swipeToggleTrack = null;
      return;
    }
    if (!e.touches || e.touches.length !== 1) {
      swipeToggleTrack = null;
      return;
    }
    const t = e.changedTouches && e.changedTouches[0] ? e.changedTouches[0] : e.touches[0];
    if (!t) return;
    if (t.target && typeof t.target.closest === 'function' && t.target.closest(SWIPE_TOGGLE_IGNORE_SELECTOR)) {
      swipeToggleTrack = null;
      return;
    }
    swipeToggleTrack = {
      id: t.identifier,
      startX: t.clientX,
      startY: t.clientY,
      lastX: t.clientX,
      lastY: t.clientY,
      startTime: performance.now()
    };
  }, { passive: true });

  window.addEventListener('touchmove', (e) => {
    if (!swipeToggleTrack) return;
    if (e.touches && e.touches.length > 1) {
      swipeToggleTrack = null;
      return;
    }
    for (const t of Array.from(e.changedTouches || [])) {
      if (t.identifier === swipeToggleTrack.id) {
        swipeToggleTrack.lastX = t.clientX;
        swipeToggleTrack.lastY = t.clientY;
        break;
      }
    }
  }, { passive: true });

  const finishSwipeLeftToggleCheck = (e) => {
    if (!swipeToggleTrack) return;
    const tracked = swipeToggleTrack;
    let matched = null;
    for (const t of Array.from(e.changedTouches || [])) {
      if (t.identifier === tracked.id) {
        matched = t;
        break;
      }
    }
    if (!matched) return;
    swipeToggleTrack = null;

    if (!isMobileAutoFullscreenEnabled() || state.mobileSwipeLeftTogglesFullscreen === false || state.mobileExitFullscreenOnSwipeLeft === false) {
      return;
    }

    const dx = matched.clientX - tracked.startX;
    const dy = matched.clientY - tracked.startY;
    const elapsedMs = performance.now() - tracked.startTime;
    const minSwipePx = Math.max(60, Math.min(100, (window.innerWidth || 844) * 0.11));

    // Deliberate leftward horizontal swipe toggles fullscreen ON and OFF
    if (dx <= -minSwipePx && Math.abs(dx) >= Math.abs(dy) * 1.45 && Math.abs(dy) <= 115 && elapsedMs <= 750) {
      const now = performance.now();
      state.lastSwipeLeftFullscreenToggleAt = now;
      state.lastSwipeLeftFullscreenExitAt = now;
      toggleMobileFullscreen('swipe-left');
    }
  };

  window.addEventListener('touchend', finishSwipeLeftToggleCheck, { passive: true });
  window.addEventListener('touchcancel', () => { swipeToggleTrack = null; }, { passive: true });
}

// =============================================================================
// DESKTOP 6-DOF FLIGHT CONTROLS & POINTER LOCK
// =============================================================================
window.addEventListener('keydown', (e) => {
  // If game is paused or game over, lock out all flight, combat, and weapon controls!
  if (state.isPaused || state.isGameOver) return;

  // Desktop-only (all stages): Q strictly cycles weapons and must never pan/strafe left
  if (e.code === 'KeyQ' && isDesktopDeviceActive()) {
    keys['KeyQ'] = false;
    if (!audioMgr.isInitialized) audioMgr.init();
    if (!e.repeat) {
      weaponsSystem.cycleWeapon();
    }
    return;
  }

  keys[e.code] = true;
  if (!audioMgr.isInitialized) audioMgr.init();

  // Weapon Selection Hotkeys: 1 (Red Laser), 2 (Blue Laser), Q (Cycle Weapons)
  if (e.code === 'Digit1') {
    weaponsSystem.selectWeapon('red_laser');
    return;
  }
  if (e.code === 'Digit2') {
    weaponsSystem.selectWeapon('blue_laser');
    return;
  }
  if (e.code === 'Digit3') {
    weaponsSystem.selectWeapon('tachyon_lance');
    return;
  }
  if (e.code === 'KeyQ') {
    weaponsSystem.cycleWeapon();
    return;
  }

  if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'ShiftRight', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
    handleFlightActivity();
  }

  if (e.code === 'KeyF') {
    triggerWarpJump();
  }
  if (e.code === 'KeyT') {
    e.preventDefault();
    execute180Turn();
  }
  if (e.code === 'KeyR') {
    e.preventDefault();
    execute360Turn();
  }
  if (e.code === 'KeyX') {
    fireLaserBeam();
    state.flightLockoutUntil = performance.now() + 2000;
  }
  if (e.code === 'KeyZ' || e.code === 'KeyN') {
    alignToWormhole();
  }
  if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE'].includes(e.code)) {
    state.isAligningToWormhole = false;
  }
});

window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
});

let pointerLockRequestPending = false;
let pointerLockRequestStartedAt = 0;

function parseControlBoolean(val, fallback = false) {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'string') {
    const lower = val.trim().toLowerCase();
    if (lower === 'true' || lower === '1' || lower === 'yes') return true;
    if (lower === 'false' || lower === '0' || lower === 'no' || lower === '') return false;
  }
  if (typeof val === 'number') return val !== 0;
  return fallback;
}

function isContainerPointerLocked() {
  if (!document.pointerLockElement || !container) return false;
  return document.pointerLockElement === container || container.contains(document.pointerLockElement);
}

function clearCrosshairUiHover() {
  if (state.crosshairHoverEl && state.crosshairHoverEl.classList) {
    state.crosshairHoverEl.classList.remove('crosshair-hover');
  }
  state.crosshairHoverEl = null;
  const crosshairEl = document.getElementById('center-crosshair');
  if (crosshairEl) {
    crosshairEl.classList.remove('crosshair-over-ui');
  }
}

function getCrosshairInteractiveTarget(x, y) {
  if (typeof document === 'undefined') return { clickable: null, panelContainer: null };
  const clampedX = Math.max(0, Math.min(window.innerWidth - 1, x));
  const clampedY = Math.max(0, Math.min(window.innerHeight - 1, y));
  let stack = [];
  if (typeof document.elementsFromPoint === 'function') {
    stack = document.elementsFromPoint(clampedX, clampedY) || [];
  } else if (typeof document.elementFromPoint === 'function') {
    const topEl = document.elementFromPoint(clampedX, clampedY);
    if (topEl) stack = [topEl];
  }

  const clickableSelector =
    '#drawer-tab, #top-drawer-tab, #bottom-drawer-tab, ' +
    '.drawer-strip-handle, .top-strip-handle, .bottom-strip-handle, ' +
    '.drawer-tab-btn, [role="tab"], #wormhole-distance-badge, ' +
    '.hud-weapon-pill, .hud-btn, .drawer-pause-btn, .hud-pause-icon-btn, .hud-exit-icon-btn, ' +
    '.objective-item, .weapon-wheel-close-btn, .weapon-wheel-backdrop, .weapon-segment, ' +
    'button, a, input, select, textarea, label, [role="button"]';
  const panelContainerSelector =
    '.drawer-content, .hud-header, .hud-footer, .weapon-wheel-container, ' +
    '#game-over-modal, #unsupported-device-modal, .device-modal-overlay';

  let clickable = null;
  let panelContainer = null;

  for (let i = 0; i < stack.length; i++) {
    const el = stack[i];
    if (!el || el === document.documentElement || el === document.body) continue;
    if (
      el.id === 'center-crosshair' ||
      el.id === 'vector-alignment-ring' ||
      el.id === 'crosshair-overlay' ||
      el.id === 'cockpit-overlay-3d-container' ||
      el.id === 'cockpit-overlay-3d-canvas' ||
      el.id === 'cockpit-fx-container' ||
      el.id === 'cockpit-cracks-overlay' ||
      el.id === 'cockpit-edges-red' ||
      el.id === 'cockpit-fx-canvas' ||
      el.id === 'damage-vignette' ||
      el.id === 'hud-layer' ||
      el.id === 'mobile-fullscreen-grid' ||
      el.id === 'webgl-container' ||
      el.tagName === 'CANVAS'
    ) {
      continue;
    }
    if (el.closest && el.closest('#center-crosshair, #crosshair-overlay, #cockpit-overlay-3d-container, #cockpit-fx-container')) {
      continue;
    }
    const style = window.getComputedStyle ? window.getComputedStyle(el) : null;
    if (style && (style.pointerEvents === 'none' || style.visibility === 'hidden' || style.display === 'none' || style.opacity === '0')) {
      continue;
    }

    if (!clickable && el.closest) {
      const matchedClickable = el.closest(clickableSelector);
      if (matchedClickable) {
        clickable = matchedClickable;
      }
    }
    if (!panelContainer && el.closest) {
      const matchedPanel = el.closest(panelContainerSelector);
      if (matchedPanel) {
        panelContainer = matchedPanel;
      }
    }
    if (clickable) break;
  }

  return { clickable, panelContainer };
}

function updateCrosshairUiHover(x, y) {
  if (!state.isPointerLocked || !isDesktopDeviceActive()) {
    clearCrosshairUiHover();
    return;
  }
  const { clickable } = getCrosshairInteractiveTarget(x, y);
  if (state.crosshairHoverEl !== clickable) {
    if (state.crosshairHoverEl && state.crosshairHoverEl.classList) {
      state.crosshairHoverEl.classList.remove('crosshair-hover');
    }
    state.crosshairHoverEl = clickable || null;
    if (state.crosshairHoverEl && state.crosshairHoverEl.classList) {
      state.crosshairHoverEl.classList.add('crosshair-hover');
    }
  }
  const crosshairEl = document.getElementById('center-crosshair');
  if (crosshairEl) {
    crosshairEl.classList.toggle('crosshair-over-ui', Boolean(clickable));
  }
}

function activateElementWithCrosshair(clickable, x, y) {
  if (!clickable) return false;
  state.lastCrosshairUiClickAt = performance.now();
  const tag = (clickable.tagName || '').toUpperCase();
  const inputType = tag === 'INPUT' ? (clickable.type || '').toLowerCase() : '';

  // Range sliders: update proportionally to crosshair X inside the slider track
  if (tag === 'INPUT' && inputType === 'range') {
    const rect = clickable.getBoundingClientRect();
    if (rect.width > 0) {
      const ratio = Math.max(0, Math.min(1, (x - rect.left) / rect.width));
      const min = Number.isFinite(parseFloat(clickable.min)) ? parseFloat(clickable.min) : 0;
      const max = Number.isFinite(parseFloat(clickable.max)) ? parseFloat(clickable.max) : 100;
      const step = Number.isFinite(parseFloat(clickable.step)) && parseFloat(clickable.step) > 0 ? parseFloat(clickable.step) : 0;
      let val = min + ratio * (max - min);
      if (step > 0) {
        val = Math.round((val - min) / step) * step + min;
      }
      val = Math.max(min, Math.min(max, val));
      clickable.value = String(val);
      clickable.dispatchEvent(new Event('input', { bubbles: true }));
      clickable.dispatchEvent(new Event('change', { bubbles: true }));
    }
    return true;
  }

  // Native select dropdowns / text inputs need OS pointer so the browser menu can be selected
  if (tag === 'SELECT' || tag === 'TEXTAREA' || (tag === 'INPUT' && inputType !== 'checkbox' && inputType !== 'radio' && inputType !== 'button' && inputType !== 'submit')) {
    releaseCrosshairCapture('native-ui-control');
    try {
      clickable.focus();
      clickable.click();
    } catch (err) {}
    return true;
  }

  // Tabs, panel pull handles, buttons, badges, checkboxes, labels, links: click directly via crosshair
  try {
    clickable.click();
  } catch (err) {
    try {
      clickable.dispatchEvent(new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
        clientX: x,
        clientY: y,
        button: 0
      }));
    } catch (err2) {}
  }
  // Refresh hover state after panel open/close or tab change
  requestAnimationFrame(() => updateCrosshairUiHover(state.crosshair.x, state.crosshair.y));
  return true;
}

function syncPointerLockUI(locked) {
  const isLocked = !!locked;
  const wasLocked = state.isPointerLocked;
  state.isPointerLocked = isLocked;
  if (isLocked) {
    state.awaitingDesktopPointerCapture = false;
    state.crosshairReleased = false;
    if (!wasLocked) {
      state.lastPointerLockEnterTime = performance.now();
    }
  } else {
    clearCrosshairUiHover();
  }
  if (document.body) {
    document.body.classList.toggle('crosshair-captured', isLocked);
    if (!isLocked) {
      document.body.style.cursor = '';
    }
  }
  if (container) {
    container.style.cursor = isLocked ? 'none' : 'default';
  }
  if (typeof renderer !== 'undefined' && renderer && renderer.domElement) {
    renderer.domElement.style.cursor = isLocked ? 'none' : 'default';
  }
  const crosshairEl = document.getElementById('center-crosshair');
  if (crosshairEl) {
    crosshairEl.classList.toggle('crosshair-released', !isLocked && isDesktopDeviceActive());
  }
  const btn = document.getElementById('btn-mouse-lock');
  if (btn) {
    btn.classList.toggle('active', isLocked);
    btn.textContent = isLocked ? '🎯 CROSSHAIR CAPTURED (ESC)' : '🎯 Capture Crosshair';
  }
}

function isDesktopPointerCaptureAllowed(forceInXr = false) {
  if (!container) return false;
  if (state.isPaused || state.isGameOver || state.isCountdownActive) return false;
  if (state.isXR && !forceInXr) return false;
  if (isMobileInUse()) return false;
  if (state.desktopPointerLockEnabled === false) return false;
  const splashEl = document.getElementById('wormhole-splash-screen');
  if (splashEl && splashEl.parentNode && window.getComputedStyle(splashEl).display !== 'none' && !splashEl.classList.contains('splash-fade-out')) {
    return false;
  }
  if (typeof isWeaponWheelOpen === 'function' && isWeaponWheelOpen()) {
    return false;
  }
  const unsupportedModal = document.getElementById('unsupported-device-modal');
  if (unsupportedModal && unsupportedModal.style.display === 'flex') {
    return false;
  }
  return true;
}

function releaseCrosshairCapture(reason = 'manual') {
  pointerLockRequestPending = false;
  const wasLocked = state.isPointerLocked || isContainerPointerLocked() || !!document.pointerLockElement;
  if (document.pointerLockElement && typeof document.exitPointerLock === 'function') {
    try {
      document.exitPointerLock();
    } catch (e) {}
  }
  if (wasLocked || reason === 'escape' || reason === 'screen-edge') {
    state.lastPointerLockExitTime = performance.now();
  }
  state.isLeftMouseDown = false;
  const preserveRecentRmb =
    reason === 'screen-edge' &&
    (state.isRightMouseDown || (performance.now() - (state.lastRightMouseDownTime || 0)) < 350);
  if (!preserveRecentRmb) {
    state.isRightMouseDown = false;
    state.desktopRapidFireBurstRemaining = 0;
  }
  state.isMouseDown = state.isLeftMouseDown || state.isRightMouseDown;
  state.awaitingDesktopPointerCapture = true;
  state.crosshairReleased = true;
  clearCrosshairUiHover();
  syncPointerLockUI(false);
}

const mouseLockBtn = document.getElementById('btn-mouse-lock');
if (mouseLockBtn) {
  mouseLockBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!audioMgr.isInitialized) audioMgr.init();
    if (isContainerPointerLocked() || state.isPointerLocked) {
      releaseCrosshairCapture('button');
    } else {
      requestCrosshairCapture(true, { fromUserGesture: true, source: 'hud-button' });
    }
  });
}

document.addEventListener('pointerlockchange', () => {
  pointerLockRequestPending = false;
  if ((state.isGameOver || state.isPaused) && document.pointerLockElement) {
    releaseCrosshairCapture(state.isGameOver ? 'game-over' : 'paused');
    return;
  }
  const wasLocked = state.isPointerLocked;
  const nowLocked = isContainerPointerLocked();
  syncPointerLockUI(nowLocked);
  if (wasLocked && !nowLocked) {
    const now = performance.now();
    state.lastPointerLockExitTime = now;
    state.isLeftMouseDown = false;
    const recentRmbPress = (now - (state.lastRightMouseDownTime || 0)) < 350;
    if (!recentRmbPress) {
      state.isRightMouseDown = false;
      state.desktopRapidFireBurstRemaining = 0;
    }
    state.isMouseDown = state.isLeftMouseDown || state.isRightMouseDown;
    state.awaitingDesktopPointerCapture = true;
    state.crosshairReleased = true;
    clearCrosshairUiHover();
  }
});

document.addEventListener('pointerlockerror', () => {
  pointerLockRequestPending = false;
  const nowLocked = isContainerPointerLocked();
  syncPointerLockUI(nowLocked);
  if (!nowLocked) {
    state.awaitingDesktopPointerCapture = true;
  }
});

function isInteractiveUiElement(target, event = null) {
  const selector =
    '#game-over-modal, #game-countdown-overlay, .device-modal-overlay, ' +
    '#left-drawer-container, #top-drawer-container, #bottom-drawer-container, ' +
    '#drawer-tab, #top-drawer-tab, #bottom-drawer-tab, ' +
    '.drawer-strip-handle, .top-strip-handle, .bottom-strip-handle, ' +
    '.drawer-tab-btn, #wormhole-distance-badge, ' +
    '#mobile-touch-controls, #unsupported-device-modal, .weapon-wheel-overlay, ' +
    '#wormhole-splash-screen, ' +
    '.hud-weapon-pill, .hud-btn, .drawer-pause-btn, .hud-pause-icon-btn, .hud-exit-icon-btn, ' +
    'button, input, select, textarea, label, a, [role="button"], [role="tab"]';

  if (event && typeof event.composedPath === 'function') {
    const path = event.composedPath();
    for (let i = 0; i < path.length; i++) {
      const node = path[i];
      if (!node || node === window || node === document || node === document.documentElement || node === document.body) {
        continue;
      }
      if (node.shadowRoot && typeof node.matches === 'function' && (node.matches('[data-webxr_runtime]') || node.matches(selector))) {
        return true;
      }
      if (typeof node.matches === 'function' && node.matches(selector)) {
        return true;
      }
    }
  }
  if (!target) return false;
  if (target.shadowRoot && typeof target.matches === 'function' && (target.matches('[data-webxr_runtime]') || target.matches(selector))) {
    return true;
  }
  if (target.closest && target.closest('[data-webxr_runtime]') && target.tagName !== 'CANVAS') {
    return true;
  }
  return !!(target.closest && target.closest(selector));
}

function requestCrosshairCapture(forceInXr = false, options = {}) {
  if (!isDesktopPointerCaptureAllowed(forceInXr)) {
    if (isContainerPointerLocked()) {
      releaseCrosshairCapture('capture-disallowed');
    }
    return false;
  }
  // If browser already holds pointer lock on container, immediately resync JS/UI state
  if (isContainerPointerLocked()) {
    pointerLockRequestPending = false;
    syncPointerLockUI(true);
    return true;
  }
  if (typeof container.requestPointerLock !== 'function') {
    return false;
  }
  const now = performance.now();
  if (pointerLockRequestPending && (now - pointerLockRequestStartedAt) < 600) {
    return false;
  }
  try {
    pointerLockRequestPending = true;
    pointerLockRequestStartedAt = now;
    const p = container.requestPointerLock();
    if (p && typeof p.then === 'function') {
      p.then(() => {
        pointerLockRequestPending = false;
        syncPointerLockUI(isContainerPointerLocked());
      }).catch(() => {
        pointerLockRequestPending = false;
        const lockedNow = isContainerPointerLocked();
        syncPointerLockUI(lockedNow);
        if (!lockedNow) {
          state.awaitingDesktopPointerCapture = true;
        }
      });
    } else {
      // Fallback for browsers where requestPointerLock() does not return a Promise
      setTimeout(() => {
        pointerLockRequestPending = false;
        syncPointerLockUI(isContainerPointerLocked());
      }, 150);
    }
    return true;
  } catch (err) {
    pointerLockRequestPending = false;
    state.awaitingDesktopPointerCapture = true;
    return false;
  }
}

function armDesktopPointerCaptureForStage(reason = 'stage-enter') {
  if (isMobileInUse() || state.isXR || state.desktopPointerLockEnabled === false) {
    return false;
  }
  const alreadyLocked = isContainerPointerLocked();
  if (alreadyLocked) {
    syncPointerLockUI(true);
    return true;
  }
  syncPointerLockUI(false);
  state.awaitingDesktopPointerCapture = true;
  if (state.hasStarted && !state.isPaused && !state.isGameOver && !state.isCountdownActive) {
    requestCrosshairCapture(false, { source: reason });
  }
  return true;
}

// Window focus event synchronizes pointer lock state without forcefully recapturing if user explicitly released crosshair
window.addEventListener('focus', () => {
  const lockedNow = isContainerPointerLocked();
  if (lockedNow !== state.isPointerLocked) {
    syncPointerLockUI(lockedNow);
  }
  if (
    state.hasStarted &&
    !state.crosshairReleased &&
    !isMobileInUse() &&
    !state.isXR &&
    !state.isGameOver &&
    !state.isPaused &&
    !state.isCountdownActive &&
    !lockedNow
  ) {
    requestCrosshairCapture(false, { source: 'window-focus' });
  }
});

function snapCrosshairToClientPoint(clientX, clientY) {
  const safeMargin = 16;
  state.crosshair.x = Math.max(safeMargin, Math.min(window.innerWidth - safeMargin, clientX));
  state.crosshair.y = Math.max(safeMargin, Math.min(window.innerHeight - safeMargin, clientY));
  if (typeof snapGrid !== 'undefined' && snapGrid.cellWidth > 0 && snapGrid.cellHeight > 0) {
    snapGrid.virtualX = state.crosshair.x;
    snapGrid.virtualY = state.crosshair.y;
    snapGrid.currentCol = Math.min(snapGrid.cols - 1, Math.max(0, Math.floor(state.crosshair.x / snapGrid.cellWidth)));
    snapGrid.currentRow = Math.min(snapGrid.rows - 1, Math.max(0, Math.floor(state.crosshair.y / snapGrid.cellHeight)));
    highlightActiveGridBox(snapGrid.currentCol, snapGrid.currentRow);
  }
  const crosshairEl = document.getElementById('center-crosshair');
  if (crosshairEl) {
    crosshairEl.style.left = `${state.crosshair.x}px`;
    crosshairEl.style.top = `${state.crosshair.y}px`;
  }
  const vectorRing = document.getElementById('vector-alignment-ring');
  if (vectorRing) {
    vectorRing.style.left = `${state.crosshair.x}px`;
    vectorRing.style.top = `${state.crosshair.y}px`;
  }
}

function isDesktopMouseRapidFireEligible() {
  if (state.isXR) return false;
  if (isDesktopDeviceActive()) return true;
  const activeDev = (currentActiveDeviceType || '').toLowerCase();
  const effType = (detectedHardware && (detectedHardware.activeDeviceType || detectedHardware.type)) || 'desktop';
  return effType === 'desktop' && activeDev !== 'mobile' && activeDev !== 'arcore';
}

function triggerDesktopRightMouseDown(e, source = 'mousedown') {
  if (state.isGameOver) return false;
  if (e.pointerType === 'touch' || (e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents)) return false;

  const actuallyLocked = isContainerPointerLocked();
  if (actuallyLocked && !state.isPointerLocked) {
    syncPointerLockUI(true);
  }

  // When pointer lock is NOT engaged, respect interactive UI controls (buttons/inputs/drawers)
  if (!actuallyLocked && !state.isPointerLocked && isInteractiveUiElement(e.target, e)) {
    return false;
  }

  if (state.isPaused || state.isCountdownActive) return false;
  if (state.isXR && !state.isPointerLocked) return false;

  const now = performance.now();
  // Deduplicate paired pointerdown + mousedown fired for the exact same physical right-click
  if (source === 'mousedown' && state.isRightMouseDown && (now - (state.lastRightMouseDownTime || 0)) < 75) {
    if (e.cancelable) e.preventDefault();
    return true;
  }
  if (source === 'pointerdown' && state.isRightMouseDown && (now - (state.lastRightMouseDownTime || 0)) < 75) {
    if (e.cancelable) e.preventDefault();
    return true;
  }

  if (!audioMgr.isInitialized) audioMgr.init();

  // Snap crosshair to click position when not pointer-locked; avoid calling requestPointerLock()
  // on right-click so Chrome/PWA/extension contextmenu/pointer-lock races cannot cancel rapid fire.
  if (!actuallyLocked && !state.isPointerLocked && typeof e.clientX === 'number' && typeof e.clientY === 'number') {
    snapCrosshairToClientPoint(e.clientX, e.clientY);
  }

  if (e.cancelable) e.preventDefault();
  state.isRightMouseDown = true;
  state.isMouseDown = true;
  state.lastRightMouseDownTime = now;
  if (typeof e.clientX === 'number') state.lastMouseX = e.clientX;
  if (typeof e.clientY === 'number') state.lastMouseY = e.clientY;

  if (isDesktopMouseRapidFireEligible()) {
    state.desktopRapidFireBurstRemaining = DESKTOP_RMB_BURST_SHOTS;
    const firedNow = fireLaserBeam({ rapidFire: true });
    if (firedNow) {
      state.desktopRapidFireBurstRemaining = Math.max(0, state.desktopRapidFireBurstRemaining - 1);
    } else if (!weaponsSystem.canFire()) {
      state.desktopRapidFireBurstRemaining = 0;
    }
  } else {
    fireLaserBeam({ rapidFire: true });
  }
  state.flightLockoutUntil = now + 2000;
  return true;
}

function releaseDesktopRightMouse(e) {
  if (!state.isRightMouseDown) return;
  if (e && typeof e.button === 'number' && e.button !== 2 && typeof e.buttons === 'number' && (e.buttons & 2) !== 0) {
    return;
  }
  state.isRightMouseDown = false;
  state.isMouseDown = state.isLeftMouseDown || state.isRightMouseDown;
}

// Capture-phase pointerdown/pointerup backup for desktop RMB rapid fire so Chrome extensions
// or PWA wrappers intercepting bubble-phase mouse events cannot swallow right-click rapid fire.
window.addEventListener('pointerdown', (e) => {
  if (e.button !== 2) return;
  if (e.pointerType === 'touch') return;
  triggerDesktopRightMouseDown(e, 'pointerdown');
}, true);

window.addEventListener('pointerup', (e) => {
  if (e.button === 2 || (state.isRightMouseDown && typeof e.buttons === 'number' && (e.buttons & 2) === 0)) {
    releaseDesktopRightMouse(e);
  }
}, true);

window.addEventListener('pointercancel', (e) => {
  if (e.pointerType !== 'touch' && state.isRightMouseDown) {
    releaseDesktopRightMouse(e);
  }
}, true);

// Window mouse interaction (capture phase): crosshair can click tabs/panels on desktop; otherwise captures crosshair & fires active weapon
window.addEventListener('mousedown', (e) => {
  if (state.isGameOver) return;
  if (e.pointerType === 'touch' || (e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents)) return;

  // Middle mouse wheel click (button 1): Open weapons arsenal
  if (e.button === 1) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) {
      return;
    }
    const splashEl = document.getElementById('wormhole-splash-screen');
    if (splashEl && splashEl.parentNode && splashEl.style.display !== 'none') {
      return;
    }
    e.preventDefault();
    if (!audioMgr.isInitialized) audioMgr.init();
    if (typeof isWeaponWheelOpen === 'function' && isWeaponWheelOpen()) {
      closeWeaponWheel();
    } else if (typeof openWeaponWheel === 'function') {
      openWeaponWheel();
    }
    return;
  }

  // Right mouse button (button 2): Desktop rapid-fire burst and hold across all stages
  if (e.button === 2) {
    triggerDesktopRightMouseDown(e, 'mousedown');
    return;
  }

  // Keep state synced with actual browser pointer lock element before deciding to interact or fire
  const actuallyLocked = isContainerPointerLocked();
  if (actuallyLocked && !state.isPointerLocked) {
    syncPointerLockUI(true);
  }

  // Desktop crosshair interaction while captured: allow aiming crosshair onto tabs/panels/buttons and left-clicking to open or interact
  if ((actuallyLocked || state.isPointerLocked) && isDesktopDeviceActive() && e.button === 0) {
    const hit = getCrosshairInteractiveTarget(state.crosshair.x, state.crosshair.y);
    if (hit.clickable) {
      e.preventDefault();
      if (!audioMgr.isInitialized) audioMgr.init();
      activateElementWithCrosshair(hit.clickable, state.crosshair.x, state.crosshair.y);
      return;
    }
    if (hit.panelContainer) {
      // Clicking non-button background inside an open panel should not fire lasers through the panel
      state.lastCrosshairUiClickAt = performance.now();
      return;
    }
  }

  // If clicking on an interactive UI element with the normal OS mouse pointer, let it handle the event natively
  if (isInteractiveUiElement(e.target, e)) return;

  // Do not capture or fire while paused or during mission countdown
  if (state.isPaused || state.isCountdownActive) return;

  // In WebXR / Immersive Web Emulator mode, let clicks on the emulator gizmo canvas pass through without moving the centered crosshair
  if (state.isXR && !state.isPointerLocked) return;

  if (!audioMgr.isInitialized) audioMgr.init();

  // If crosshair is not currently captured, capture it on canvas click and snap crosshair to click
  if (!actuallyLocked) {
    snapCrosshairToClientPoint(e.clientX, e.clientY);
    state.crosshairReleased = false;
    requestCrosshairCapture(false, { fromUserGesture: true, source: 'mousedown' });
  }

  // When left mouse button is pressed, fire active weapon ONE SHOT at a time
  if (e.button === 0) {
    state.isLeftMouseDown = true;
    state.isMouseDown = true;
    state.lastMouseX = e.clientX;
    state.lastMouseY = e.clientY;
    fireLaserBeam();
    state.flightLockoutUntil = performance.now() + 2000;
  }
}, true);

// Secondary click-gesture guarantee for desktop pointer capture (covers browsers/states where mousedown request was deferred or rejected)
window.addEventListener('click', (e) => {
  if (e.button !== 0) return;
  if (e.pointerType === 'touch' || (e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents)) return;
  if (performance.now() - (state.lastCrosshairUiClickAt || 0) < 400) return;
  if (isInteractiveUiElement(e.target, e)) return;
  if (!isDesktopPointerCaptureAllowed(false)) return;
  const actuallyLocked = isContainerPointerLocked();
  if (actuallyLocked) {
    if (!state.isPointerLocked) syncPointerLockUI(true);
    return;
  }
  snapCrosshairToClientPoint(e.clientX, e.clientY);
  state.crosshairReleased = false;
  requestCrosshairCapture(false, { fromUserGesture: true, source: 'click' });
});

window.addEventListener('mouseup', (e) => {
  if (e.button === 0) {
    state.isLeftMouseDown = false;
  }
  if (e.button === 1) {
    e.preventDefault();
  }
  if (e.button === 2) {
    state.isRightMouseDown = false;
  }
  state.isMouseDown = state.isLeftMouseDown || state.isRightMouseDown;
}, true);

// Prevent middle click autoscroll icon and desktop right-click aux actions during gameplay (capture phase)
window.addEventListener('auxclick', (e) => {
  if (e.button === 1) {
    e.preventDefault();
  } else if (e.button === 2 && isDesktopMouseRapidFireEligible() && (state.isPointerLocked || !isInteractiveUiElement(e.target, e))) {
    e.preventDefault();
    e.stopPropagation();
  }
}, true);

// Prevent context menu on right click during gameplay (capture phase on window & document) to allow RMB rapid fire
const suppressGameplayContextMenu = (e) => {
  const isTextField = e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA');
  const activeDesktopGameplay = isDesktopMouseRapidFireEligible() && state.hasStarted && !state.isPaused && !state.isGameOver;
  if (!isTextField && (
    activeDesktopGameplay ||
    state.isRightMouseDown ||
    state.desktopRapidFireBurstRemaining > 0 ||
    !isInteractiveUiElement(e.target, e)
  )) {
    e.preventDefault();
    if (activeDesktopGameplay || state.isPointerLocked) {
      e.stopPropagation();
    }
  }
};
window.addEventListener('contextmenu', suppressGameplayContextMenu, true);
document.addEventListener('contextmenu', suppressGameplayContextMenu, true);

window.addEventListener('blur', () => {
  state.isLeftMouseDown = false;
  state.isRightMouseDown = false;
  state.desktopRapidFireBurstRemaining = 0;
  state.isMouseDown = false;
  Object.keys(keys).forEach(k => { keys[k] = false; });
});

function isDesktopDeviceActive() {
  if (state.isXR) return false;
  const activeDev = (currentActiveDeviceType || '').toLowerCase();
  if (activeDev && activeDev !== 'desktop') return false;
  if (state.xrMode && state.xrMode !== 'desktop-xr') return false;
  const effType = (detectedHardware && (detectedHardware.activeDeviceType || detectedHardware.type)) || 'desktop';
  if (effType !== 'desktop') return false;
  return true;
}

function isPlayerMovingForwardOrBackward() {
  if (keys['KeyW'] || keys['ArrowUp'] || keys['KeyS'] || keys['ArrowDown']) {
    return true;
  }
  if (Math.abs(state.throttleValue || 0) > 0.005) {
    return true;
  }
  return false;
}

function isSpin180Or360Active() {
  return Boolean(state.activeTurnType || state.isExecuting180Turn || state.isExecuting360Turn);
}

function canDesktopMousePanCamera() {
  // Desktop-only restriction across all stages: mouse only pans camera left/right/up/down
  // while moving forward/backward or while the 180° or 360° button/turn is active.
  if (!isDesktopDeviceActive()) return true;
  if (state.isPaused || state.isGameOver || state.isCountdownActive) return false;
  if (isPlayerMovingForwardOrBackward()) return true;
  if (isSpin180Or360Active()) return true;
  return false;
}

// Full 360-degree Touch Screen Swipe Look on Background Canvas
let canvasLookTouchId = null;
let lastCanvasTouchX = 0;
let lastCanvasTouchY = 0;

if (container) {
  container.addEventListener('touchstart', (e) => {
    if (!audioMgr.isInitialized) audioMgr.init();
    if (canvasLookTouchId !== null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      const targetEl = document.elementFromPoint(t.clientX, t.clientY);
      if (!targetEl || targetEl === container || targetEl.id === 'hud-layer' || targetEl.tagName === 'CANVAS') {
        canvasLookTouchId = t.identifier;
        lastCanvasTouchX = t.clientX;
        lastCanvasTouchY = t.clientY;
        break;
      }
    }
  }, { passive: true });

  window.addEventListener('touchmove', (e) => {
    if (canvasLookTouchId === null) return;
    for (let i = 0; i < e.touches.length; i++) {
      const t = e.touches[i];
      if (t.identifier === canvasLookTouchId) {
        const dx = t.clientX - lastCanvasTouchX;
        const dy = t.clientY - lastCanvasTouchY;
        lastCanvasTouchX = t.clientX;
        lastCanvasTouchY = t.clientY;

        touchLookYaw -= dx * CONFIG.yawSpeed * 1.6;
        touchLookPitch -= dy * CONFIG.pitchSpeed * 1.6;
        touchLookPitch = Math.max(-Math.PI * 0.48, Math.min(Math.PI * 0.48, touchLookPitch));
        state.yaw = lastGyroYaw + touchLookYaw;
        state.pitch = lastGyroPitch + touchLookPitch;
        state.pitch = Math.max(-Math.PI * 0.48, Math.min(Math.PI * 0.48, state.pitch));
        break;
      }
    }
  }, { passive: true });

  const endCanvasLookTouch = (e) => {
    if (canvasLookTouchId === null) return;
    if (e.changedTouches) {
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === canvasLookTouchId) {
          canvasLookTouchId = null;
          break;
        }
      }
    } else {
      canvasLookTouchId = null;
    }
  };
  window.addEventListener('touchend', endCanvasLookTouch, { passive: true });
  window.addEventListener('touchcancel', endCanvasLookTouch, { passive: true });
}

// Auto-Align View to Wormhole Singularity (Smooth shortest-arc alignment with zero swinging)
function alignToWormhole() {
  if (state.isPaused) return;
  if (!camera) return;

  // If inside or dangerously close to event horizon, place safely at observation distance
  if (state.position.length() < 15.0) {
    state.position.set(0, 0, CONFIG.wormholeDistance);
    if (!state.isXR) {
      camera.position.copy(state.position);
    } else if (cameraRig) {
      cameraRig.position.copy(state.position);
    }
  }

  // Dampen translation drift so view stabilization doesn't fight centrifugal motion
  state.velocity.multiplyScalar(0.25);

  const toWormhole = new THREE.Vector3(0, 0, 0).sub(state.position);
  if (toWormhole.lengthSq() < 0.001) {
    toWormhole.set(0, 0, -1);
  } else {
    toWormhole.normalize();
  }

  let rawTargetYaw = Math.atan2(-toWormhole.x, -toWormhole.z);
  let rawTargetPitch = Math.asin(Math.max(-0.95, Math.min(0.95, toWormhole.y)));

  if (state.isXR && camera) {
    const hmdEuler = new THREE.Euler(0, 0, 0, 'YXZ').setFromQuaternion(camera.quaternion, 'YXZ');
    rawTargetYaw -= hmdEuler.y;
    rawTargetPitch = Math.max(-Math.PI * 0.48, Math.min(Math.PI * 0.48, rawTargetPitch - hmdEuler.x));
  }

  // Calculate shortest angular path from current state.yaw (avoids 360-degree swing / modulo glitches)
  let diff = (rawTargetYaw - state.yaw) % (Math.PI * 2);
  while (diff < -Math.PI) diff += Math.PI * 2;
  while (diff > Math.PI) diff -= Math.PI * 2;

  state.targetYaw = state.yaw + diff;
  state.targetPitch = rawTargetPitch;
  state.isAligningToWormhole = true;

  // Recalibrate orientation reference so current phone pose locks onto the wormhole
  if (lastDeviceAlpha !== null) {
    baseAlpha = lastDeviceAlpha;
  }
  touchLookYaw = 0;
  touchLookPitch = 0;
}

// Prevent browser viewport scrolling/bouncing unless inside a dedicated scrollable panel
window.addEventListener('touchmove', (e) => {
  if (!e.target.closest('.drawer-content, .hud-header, .hud-footer, #landscape-rotate-prompt, .throttle-slider-container, #game-over-modal')) {
    if (e.cancelable) e.preventDefault();
  }
}, { passive: false });

// Isolate Cockpit Controls & Missions drawer scroll so dragging inside never moves the screen or leaks touch events
const missionDrawerContent = document.getElementById('mission-panel');
if (missionDrawerContent) {
  missionDrawerContent.addEventListener('touchstart', (e) => {
    e.stopPropagation();
  }, { passive: true });
  missionDrawerContent.addEventListener('touchmove', (e) => {
    e.stopPropagation();
  }, { passive: true });
}
const leftDrawerTabHandle = document.getElementById('left-drawer-tab');
if (leftDrawerTabHandle) {
  leftDrawerTabHandle.addEventListener('touchstart', (e) => {
    e.stopPropagation();
  }, { passive: true });
}

window.addEventListener('mousemove', (e) => {
  if (
    state.isRightMouseDown &&
    e.isTrusted &&
    typeof e.buttons === 'number' &&
    (e.buttons & 2) === 0 &&
    (performance.now() - (state.lastRightMouseDownTime || 0)) > 140
  ) {
    state.isRightMouseDown = false;
    state.isMouseDown = state.isLeftMouseDown;
  }
  const lockedNow = isContainerPointerLocked();
  if (lockedNow !== state.isPointerLocked) {
    syncPointerLockUI(lockedNow);
  }
  if (state.isPointerLocked) {
    const speedScale = (state.crosshairSpeedMultiplier || 4.00) / 4.00;
    const rawX = state.crosshair.x + e.movementX * speedScale;
    const rawY = state.crosshair.y + e.movementY * speedScale;

    // Smoothly turn/aim ship when crosshair is captured
    // On desktop devices (all stages), only pan camera left/right/up/down when moving forward/backward or during 180°/360° turn
    if (canDesktopMousePanCamera()) {
      touchLookYaw -= e.movementX * CONFIG.yawSpeed * 0.9;
      touchLookPitch -= e.movementY * CONFIG.pitchSpeed * 0.9;
      touchLookPitch = Math.max(-Math.PI * 0.48, Math.min(Math.PI * 0.48, touchLookPitch));
      state.yaw = lastGyroYaw + touchLookYaw;
      state.pitch = lastGyroPitch + touchLookPitch;
      state.pitch = Math.max(-Math.PI * 0.48, Math.min(Math.PI * 0.48, state.pitch));
    }

    // Release desktop crosshair capture when mouse reaches the very edge of the screen
    const edgeThreshold = 1;
    const hitScreenEdge = (
      rawX <= edgeThreshold ||
      rawX >= window.innerWidth - edgeThreshold ||
      rawY <= edgeThreshold ||
      rawY >= window.innerHeight - edgeThreshold
    );
    if (
      isDesktopDeviceActive() &&
      hitScreenEdge &&
      (performance.now() - (state.lastPointerLockEnterTime || 0)) > 160
    ) {
      state.crosshair.x = Math.max(0, Math.min(window.innerWidth, rawX));
      state.crosshair.y = Math.max(0, Math.min(window.innerHeight, rawY));
      const crosshairElEdge = document.getElementById('center-crosshair');
      if (crosshairElEdge) {
        crosshairElEdge.style.left = `${state.crosshair.x}px`;
        crosshairElEdge.style.top = `${state.crosshair.y}px`;
      }
      const vectorRingEdge = document.getElementById('vector-alignment-ring');
      if (vectorRingEdge) {
        vectorRingEdge.style.left = `${state.crosshair.x}px`;
        vectorRingEdge.style.top = `${state.crosshair.y}px`;
      }
      releaseCrosshairCapture('screen-edge');
      return;
    }

    // Clamp crosshair cleanly inside full viewport bounds (so crosshair reaches 28px/36px edge tabs smoothly)
    state.crosshair.x = Math.max(0, Math.min(window.innerWidth, rawX));
    state.crosshair.y = Math.max(0, Math.min(window.innerHeight, rawY));

    // Update snap grid position and active box
    if (typeof snapGrid !== 'undefined' && snapGrid.cellWidth > 0 && snapGrid.cellHeight > 0) {
      snapGrid.virtualX = state.crosshair.x;
      snapGrid.virtualY = state.crosshair.y;
      const newCol = Math.min(snapGrid.cols - 1, Math.max(0, Math.floor(state.crosshair.x / snapGrid.cellWidth)));
      const newRow = Math.min(snapGrid.rows - 1, Math.max(0, Math.floor(state.crosshair.y / snapGrid.cellHeight)));
      if (newCol !== snapGrid.currentCol || newRow !== snapGrid.currentRow) {
        snapGrid.currentCol = newCol;
        snapGrid.currentRow = newRow;
        highlightActiveGridBox(newCol, newRow);
      }
    }

    // Update DOM crosshair element immediately
    const crosshairEl = document.getElementById('center-crosshair');
    if (crosshairEl) {
      crosshairEl.style.left = `${state.crosshair.x}px`;
      crosshairEl.style.top = `${state.crosshair.y}px`;
    }
    const vectorRing = document.getElementById('vector-alignment-ring');
    if (vectorRing) {
      vectorRing.style.left = `${state.crosshair.x}px`;
      vectorRing.style.top = `${state.crosshair.y}px`;
    }

    // Provide hover feedback when desktop crosshair is over clickable tabs/panels/buttons
    updateCrosshairUiHover(state.crosshair.x, state.crosshair.y);
  } else {
    // When crosshair is released on desktop, keep OS mouse pointer free without dragging the crosshair
    if (isDesktopDeviceActive()) {
      const edgeThreshold = 1;
      const atEdge = (
        e.clientX <= edgeThreshold ||
        e.clientX >= window.innerWidth - edgeThreshold ||
        e.clientY <= edgeThreshold ||
        e.clientY >= window.innerHeight - edgeThreshold
      );
      if (atEdge && !state.crosshairReleased) {
        releaseCrosshairCapture('screen-edge');
      }
      if (state.crosshairReleased || state.awaitingDesktopPointerCapture) {
        return;
      }
    }

    // Non-desktop / active non-locked fallback: allow mouse cursor to drive crosshair so reticle is never frozen
    if (!state.isGameOver && !isMouseAim) {
      const margin = 10;
      state.crosshair.x = Math.max(margin, Math.min(window.innerWidth - margin, e.clientX));
      state.crosshair.y = Math.max(margin, Math.min(window.innerHeight - margin, e.clientY));

      if (typeof snapGrid !== 'undefined' && snapGrid.cellWidth > 0 && snapGrid.cellHeight > 0) {
        snapGrid.virtualX = state.crosshair.x;
        snapGrid.virtualY = state.crosshair.y;
        const newCol = Math.min(snapGrid.cols - 1, Math.max(0, Math.floor(state.crosshair.x / snapGrid.cellWidth)));
        const newRow = Math.min(snapGrid.rows - 1, Math.max(0, Math.floor(state.crosshair.y / snapGrid.cellHeight)));
        if (newCol !== snapGrid.currentCol || newRow !== snapGrid.currentRow) {
          snapGrid.currentCol = newCol;
          snapGrid.currentRow = newRow;
          highlightActiveGridBox(newCol, newRow);
        }
      }

      const crosshairEl = document.getElementById('center-crosshair');
      if (crosshairEl) {
        crosshairEl.style.left = `${state.crosshair.x}px`;
        crosshairEl.style.top = `${state.crosshair.y}px`;
      }
      const vectorRing = document.getElementById('vector-alignment-ring');
      if (vectorRing) {
        vectorRing.style.left = `${state.crosshair.x}px`;
        vectorRing.style.top = `${state.crosshair.y}px`;
      }

      if (state.isMouseDown || state.isLeftMouseDown) {
        const deltaX = e.clientX - (state.lastMouseX !== undefined ? state.lastMouseX : e.clientX);
        const deltaY = e.clientY - (state.lastMouseY !== undefined ? state.lastMouseY : e.clientY);
        state.lastMouseX = e.clientX;
        state.lastMouseY = e.clientY;

        if (canDesktopMousePanCamera()) {
          touchLookYaw -= deltaX * CONFIG.yawSpeed;
          touchLookPitch -= deltaY * CONFIG.pitchSpeed;
          touchLookPitch = Math.max(-Math.PI * 0.48, Math.min(Math.PI * 0.48, touchLookPitch));
          state.yaw = lastGyroYaw + touchLookYaw;
          state.pitch = lastGyroPitch + touchLookPitch;
          state.pitch = Math.max(-Math.PI * 0.48, Math.min(Math.PI * 0.48, state.pitch));
        }
      }
    }
  }
});

if (document.documentElement) {
  document.documentElement.addEventListener('mouseleave', () => {
    if (state.isRightMouseDown || (performance.now() - (state.lastRightMouseDownTime || 0)) < 350) {
      return;
    }
    if (isDesktopDeviceActive() && (state.isPointerLocked || !state.crosshairReleased)) {
      releaseCrosshairCapture('screen-edge');
    }
  });
}

// =============================================================================
// MISSION OBJECTIVES & INTERACTIVE CALIBRATION SYSTEM
// =============================================================================
const hudDistEl = document.getElementById('hud-distance');
const hudVectorEl = document.getElementById('hud-vector');

function getWormholeDistanceKm() {
  const curPos = state.isXR ? state.position : ((camera && camera.position) ? camera.position : state.position);
  return Math.round(curPos.length() * 420);
}

function updateWormholeDistanceBadge(distKm) {
  if (typeof distKm !== 'number') {
    distKm = getWormholeDistanceKm();
  }
  const formatted = `${distKm.toLocaleString()} KM`;
  if (hudDistEl) hudDistEl.textContent = formatted;

  if (wormholeDistBadge) {
    if (distKm < 6000) {
      wormholeDistBadge.classList.add('proximity-critical');
      wormholeDistBadge.classList.remove('proximity-close');
    } else if (distKm < 20000) {
      wormholeDistBadge.classList.add('proximity-close');
      wormholeDistBadge.classList.remove('proximity-critical');
    } else {
      wormholeDistBadge.classList.remove('proximity-close', 'proximity-critical');
    }
  }
}
updateWormholeDistanceBadge();
const hudFluxEl = document.getElementById('hud-flux');
const hudFpsEl = document.getElementById('hud-fps');
const toastEl = document.getElementById('toast-msg');
const vectorRingEl = document.getElementById('vector-alignment-ring');
const warpBtn = document.getElementById('btn-warp');
const objTotalProgressEl = document.getElementById('obj-total-progress');

let toastTimer = null;
function showToast(msg, duration = 2500) {
  // Strictly suppress all informational toasts/banners; only the dedicated WARP AVAILABLE banner is shown when warp is ready.
  if (toastEl) toastEl.style.display = 'none';
  if (toastTimer) { clearTimeout(toastTimer); toastTimer = null; }
}

// =============================================================================
// 3D POWER UP PICKUP SYSTEM (HEALTH & SHIELD BOOSTERS, MULTI-EVENTS, ENEMY DROPS)
// =============================================================================
const active3DPowerups = [];
const triggeredPowerupEventSet = new Set();

function createPowerupSprite(icon, boostPct, colorHex, restoreBoth = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  // Radial glow background
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, colorHex || '#00f0ff');
  grad.addColorStop(0.55, 'rgba(0, 240, 255, 0.28)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(64, 64, 60, 0, Math.PI * 2);
  ctx.fill();

  // Draw Emoji icon
  ctx.font = '52px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(icon || '⚡', 64, 56);

  // Boost percentage badge
  ctx.font = 'bold 18px monospace';
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = colorHex || '#00f0ff';
  ctx.shadowBlur = 8;
  if (restoreBoth) {
    ctx.fillText('100% DUAL', 64, 106);
  } else if (boostPct) {
    ctx.fillText(`+${Math.round(boostPct)}%`, 64, 106);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;

  const mat = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(10, 10, 1);
  return sprite;
}

function create3DPowerupMesh(pConfig) {
  const group = new THREE.Group();
  const isHealth = (pConfig.powerup_type || '').toLowerCase() === 'health';
  const boostPct = parseFloat(pConfig.boost_pct !== undefined ? pConfig.boost_pct : pConfig.boost_percentage) || 25.0;
  const colorHexStr = pConfig.color_hex || (isHealth ? '#10b981' : '#00f0ff');
  const colorHexInt = parseInt(colorHexStr.replace('#', '0x'), 16) || (isHealth ? 0x10b981 : 0x00f0ff);
  const icon = pConfig.icon || (isHealth ? '💖' : '🛡️');
  const modelType = (pConfig.model_3d_type || (isHealth ? 'capsule' : 'octahedron')).toLowerCase();

  // Sizing & Dimensions
  const userScale = Math.max(0.1, Math.min(20.0, parseFloat(pConfig.scale !== undefined && pConfig.scale !== null ? pConfig.scale : 1.0) || 1.0));
  const userLength = Math.max(0.2, Math.min(50.0, parseFloat(pConfig.length !== undefined && pConfig.length !== null ? pConfig.length : 2.5) || 2.5));
  const userHeight = Math.max(0.2, Math.min(50.0, parseFloat(pConfig.height !== undefined && pConfig.height !== null ? pConfig.height : 2.5) || 2.5));
  const userDepth = Math.max(0.2, Math.min(50.0, parseFloat(pConfig.depth !== undefined && pConfig.depth !== null ? pConfig.depth : 2.5) || 2.5));
  const userCircumference = Math.max(0.5, Math.min(100.0, parseFloat(pConfig.circumference !== undefined && pConfig.circumference !== null ? pConfig.circumference : 6.0) || 6.0));
  const userRadius = Math.max(0.1, userCircumference / (2 * Math.PI));

  const wireMat = new THREE.MeshBasicMaterial({
    color: colorHexInt,
    wireframe: true,
    transparent: true,
    opacity: 0.85
  });

  const solidMat = new THREE.MeshStandardMaterial({
    color: colorHexInt,
    metalness: 0.8,
    roughness: 0.2,
    emissive: colorHexInt,
    emissiveIntensity: 0.4
  });

  const coreGlowMat = new THREE.MeshBasicMaterial({
    color: colorHexInt,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending
  });

  let meshBody = null;
  let coreMesh = null;
  let spinRing = null;

  const customModelUrl = (pConfig.model_3d_url || '').trim();
  const isCustomModel = customModelUrl !== '' ||
    modelType.startsWith('custom') ||
    modelType === 'glb' ||
    modelType === 'gltf' ||
    modelType === 'obj';

  if (isCustomModel && customModelUrl) {
    load3DAssetModel(
      customModelUrl,
      (loadedModel) => {
        try {
          for (let ci = group.children.length - 1; ci >= 0; ci--) {
            const c = group.children[ci];
            if (c && !c.isLight && c !== loadedModel) {
              group.remove(c);
              try { disposeMeshHierarchy(c); } catch (e) {}
            }
          }
          const box = new THREE.Box3().setFromObject(loadedModel);
          const center = new THREE.Vector3();
          box.getCenter(center);
          loadedModel.position.sub(center);
          const size = new THREE.Vector3();
          box.getSize(size);
          const maxDim = Math.max(size.x, size.y, size.z, 0.001);
          const targetSpan = (userRadius * 2.2) * userScale;
          const autoScale = targetSpan / maxDim;
          loadedModel.scale.set(autoScale, autoScale, autoScale);
          loadedModel.traverse((child) => {
            if (child.isMesh) {
              child.castShadow = true;
              child.receiveShadow = true;
              if (child.material) {
                const mats = Array.isArray(child.material) ? child.material : [child.material];
                mats.forEach(m => {
                  if (m) {
                    m.wireframe = false;
                    m.needsUpdate = true;
                  }
                });
              }
            } else if (child.isLine || child.isLineSegments) {
              child.visible = false;
            }
          });
          group.add(loadedModel);
          group.userData.loadedAsset = loadedModel;
        } catch (e) {
          console.warn('[PowerUp] Error processing 3D asset model:', e);
        }
      },
      (err) => {
        console.warn('[PowerUp] 3D Asset loading failed for:', customModelUrl, err);
        const fb = new THREE.Mesh(new THREE.OctahedronGeometry(userRadius, 0), solidMat);
        group.add(fb);
      }
    );
  } else if (modelType === 'icosahedron') {
    meshBody = new THREE.Mesh(new THREE.IcosahedronGeometry(userRadius, 0), wireMat);
    coreMesh = new THREE.Mesh(new THREE.DodecahedronGeometry(userRadius * 0.5), coreGlowMat);
    group.add(meshBody);
    group.add(coreMesh);
  } else if (modelType === 'dodecahedron') {
    meshBody = new THREE.Mesh(new THREE.DodecahedronGeometry(userRadius), solidMat);
    const wireCage = new THREE.Mesh(new THREE.DodecahedronGeometry(userRadius * 1.25), wireMat);
    coreMesh = new THREE.Mesh(new THREE.SphereGeometry(userRadius * 0.4, 12, 12), coreGlowMat);
    group.add(meshBody);
    group.add(wireCage);
    group.add(coreMesh);
  } else if (modelType === 'torus') {
    meshBody = new THREE.Mesh(new THREE.TorusGeometry(userRadius, Math.max(0.15, userRadius * 0.25), 12, 32), solidMat);
    spinRing = new THREE.Mesh(new THREE.TorusGeometry(userRadius * 1.35, Math.max(0.05, userRadius * 0.08), 8, 24), wireMat);
    coreMesh = new THREE.Mesh(new THREE.SphereGeometry(userRadius * 0.5, 16, 16), coreGlowMat);
    group.add(meshBody);
    group.add(spinRing);
    group.add(coreMesh);
  } else if (modelType === 'sphere') {
    meshBody = new THREE.Mesh(new THREE.SphereGeometry(userRadius, 16, 16), coreGlowMat);
    spinRing = new THREE.Mesh(new THREE.TorusGeometry(userRadius * 1.4, Math.max(0.05, userRadius * 0.08), 8, 24), wireMat);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(userRadius * 1.4, Math.max(0.05, userRadius * 0.08), 8, 24), wireMat);
    ring2.rotation.x = Math.PI / 2;
    spinRing.add(ring2);
    group.add(meshBody);
    group.add(spinRing);
  } else if (modelType === 'capsule') {
    // Bio-nanite cylinder capsule with rounded ends
    const capHeight = Math.max(0.6, userHeight);
    const capRadius = Math.max(0.3, userRadius * 0.6);
    meshBody = new THREE.Mesh(new THREE.CylinderGeometry(capRadius, capRadius, capHeight, 16), solidMat);
    const topCap = new THREE.Mesh(new THREE.SphereGeometry(capRadius, 12, 12), solidMat);
    topCap.position.y = capHeight * 0.5;
    const botCap = new THREE.Mesh(new THREE.SphereGeometry(capRadius, 12, 12), solidMat);
    botCap.position.y = -capHeight * 0.5;
    meshBody.add(topCap);
    meshBody.add(botCap);

    coreMesh = new THREE.Mesh(new THREE.CylinderGeometry(capRadius * 0.45, capRadius * 0.45, capHeight * 0.85, 8), coreGlowMat);
    group.add(meshBody);
    group.add(coreMesh);
  } else if (modelType.startsWith('custom') || modelType === 'gltf' || modelType === 'glb' || modelType === 'obj') {
    meshBody = new THREE.Mesh(new THREE.OctahedronGeometry(userRadius, 0), solidMat);
    coreMesh = new THREE.Mesh(new THREE.SphereGeometry(userRadius * 0.4, 12, 12), coreGlowMat);
    group.add(meshBody);
    group.add(coreMesh);
  } else if (modelType === 'icon_sprite') {
    // Icon sprite billboard only
  } else {
    // Default: 'octahedron' Diamond Energy Cage
    meshBody = new THREE.Mesh(new THREE.OctahedronGeometry(userRadius, 0), wireMat);
    const innerCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(userRadius * 0.65, 0), solidMat);
    coreMesh = new THREE.Mesh(new THREE.SphereGeometry(userRadius * 0.35, 12, 12), coreGlowMat);
    group.add(meshBody);
    group.add(innerCrystal);
    group.add(coreMesh);
  }

  // Scale the whole group by userScale
  group.scale.set(userScale, userScale, userScale);

  const isDual = pConfig.restore_both == 1 || pConfig.restoreBoth == 1;

  // 2D Billboard Sprite showing the Power Up Icon and boost percentage
  const sprite = createPowerupSprite(icon, boostPct, colorHexStr, isDual);
  sprite.position.y = (modelType === 'icon_sprite') ? 0 : (userRadius * 1.35 + 1.2);
  group.add(sprite);

  // Point light for spatial glow
  const light = new THREE.PointLight(colorHexInt, 2.5, 28);
  group.add(light);

  return {
    group,
    meshBody,
    coreMesh,
    spinRing,
    sprite
  };
}

function spawn3DPowerUp(pConfig, spawnPos = null, spawnOptions = {}) {
  if (!scene || !pConfig) return null;

  const bypassEnergyGates = Boolean(spawnOptions && spawnOptions.bypassEnergyGates);
  const fromCombatDrop = Boolean(spawnOptions && spawnOptions.fromCombatDrop);
  const isDualRestore = pConfig.restore_both == 1 || pConfig.restoreBoth == 1;
  const isHealth = (pConfig.powerup_type || '').toLowerCase() === 'health';
  const isShield = (pConfig.powerup_type || '').toLowerCase() === 'shield';

  if (!bypassEnergyGates) {
    if (isDualRestore) {
      // Only spawn dual restore if player is not already at 100% health AND 100% shield
      if ((state.playerHealth || 0) >= (state.maxHealth || 100) && (state.playerShield || 0) >= (state.maxShield || 100)) {
        return null;
      }
    } else {
      // Requirement: Don't make health powerups until shield has depleted to 0%
      if (isHealth && (state.playerShield || 0) > 0) return null;

      // Requirement: Don't make shield power ups if health is not 100%
      if (isShield && (state.playerHealth || 0) < (state.maxHealth || 100)) return null;
    }
  }

  const boostPct = parseFloat(pConfig.boost_pct !== undefined ? pConfig.boost_pct : pConfig.boost_percentage) || 25.0;
  const colorHexStr = pConfig.color_hex || (isDualRestore ? '#f59e0b' : (isHealth ? '#10b981' : '#00f0ff'));

  const { group, meshBody, coreMesh, spinRing, sprite } = create3DPowerupMesh(pConfig);

  // Position within tunnel
  if (spawnPos) {
    group.position.copy(spawnPos);
  } else {
    // Spawn ahead of player along tunnel toward wormhole with proximity detection
    const playerZ = (state.position && state.position.z) ? state.position.z : (CONFIG.wormholeDistance || 220);
    let chosenPos = null;
    let bestClearance = -1;
    for (let attempt = 0; attempt < 24; attempt++) {
      const angle = (attempt / 24) * Math.PI * 2 + Math.random() * 0.2;
      const radius = 10 + Math.random() * 14;
      const candZ = Math.max(18, playerZ - (45 + Math.random() * 55));
      const cand = new THREE.Vector3(Math.cos(angle) * radius, Math.sin(angle) * radius, candZ);

      let minEnemyDist = Infinity;
      if (Array.isArray(active3DEnemies) && active3DEnemies.length > 0) {
        for (let j = 0; j < active3DEnemies.length; j++) {
          const enemy = active3DEnemies[j];
          if (enemy && enemy.mesh) {
            const d = cand.distanceTo(enemy.mesh.position);
            if (d < minEnemyDist) minEnemyDist = d;
          }
        }
      } else {
        minEnemyDist = 999.0;
      }

      if (minEnemyDist >= 16.0) {
        chosenPos = cand;
        break;
      }
      if (minEnemyDist > bestClearance) {
        bestClearance = minEnemyDist;
        chosenPos = cand;
      }
    }
    group.position.copy(chosenPos || new THREE.Vector3(0, 6, Math.max(18, playerZ - 50)));
  }

  scene.add(group);

  const powerupInstance = {
    mesh: group,
    meshBody: meshBody,
    core: coreMesh,
    spinRing: spinRing,
    sprite: sprite,
    config: pConfig,
    powerupType: isHealth ? 'health' : 'shield',
    restore_both: isDualRestore ? 1 : 0,
    boostPct: boostPct,
    colorHex: colorHexStr,
    spawnTime: performance.now(),
    rotSpeedX: (Math.random() - 0.5) * 2.5 + 1.2,
    rotSpeedY: (Math.random() - 0.5) * 2.5 + 1.2,
    rotSpeedZ: (Math.random() - 0.5) * 2.0,
    collected: false,
    fromCombatDrop: fromCombatDrop
  };

  active3DPowerups.push(powerupInstance);
  return powerupInstance;
}

/**
 * Automatically cleans up uncollected powerups based on player's current health and shield status:
 * - If health energy is below 99%, any uncollected shield powerups automatically disappear.
 * - If shield energy is above 1%, any uncollected health powerups automatically disappear.
 * - If both shield and health are at or above 99%, dual restore powerups automatically disappear.
 * Ensures complete disposal of geometries and materials to avoid memory leaks.
 */
function pruneUncollectedPowerupsByEnergyState() {
  if (!scene || !Array.isArray(active3DPowerups) || active3DPowerups.length === 0) return;
  const maxH = state.maxHealth || 100;
  const maxS = state.maxShield || 100;
  const healthPct = ((state.playerHealth || 0) / maxH) * 100;
  const shieldPct = ((state.playerShield || 0) / maxS) * 100;

  for (let i = active3DPowerups.length - 1; i >= 0; i--) {
    const p = active3DPowerups[i];
    if (!p || p.collected || p.fromCombatDrop) continue;

    const isDual = p.restore_both == 1 || (p.config && (p.config.restore_both == 1 || p.config.restoreBoth == 1));

    if (isDual) {
      if (healthPct >= 99.0 && shieldPct >= 99.0) {
        if (p.mesh && scene) scene.remove(p.mesh);
        disposeMeshHierarchy(p.mesh);
        active3DPowerups.splice(i, 1);
      }
      continue;
    }

    // Requirement: if health energy is below 99% then any uncollected shield powerups should automatically disappear
    if (p.powerupType === 'shield' && healthPct < 99.0) {
      if (p.mesh && scene) scene.remove(p.mesh);
      disposeMeshHierarchy(p.mesh);
      active3DPowerups.splice(i, 1);
      continue;
    }

    // Requirement: if shield energy is above 1% then any uncollected health powerups should automatically disappear
    if (p.powerupType === 'health' && shieldPct > 1.0) {
      if (p.mesh && scene) scene.remove(p.mesh);
      disposeMeshHierarchy(p.mesh);
      active3DPowerups.splice(i, 1);
      continue;
    }
  }
}

function update3DPowerups(delta) {
  if (!scene) return;
  if (state.isGameOver) {
    despawnAllActivePowerups();
    return;
  }

  // Requirement: Auto-disappear uncollected shield or health powerups when energy constraints trigger
  pruneUncollectedPowerupsByEnergyState();

  const now = performance.now();
  const playerPos = (state.isXR && cameraRig) ? cameraRig.position : (state.position || new THREE.Vector3(0, 0, CONFIG.wormholeDistance || 220));

  for (let i = active3DPowerups.length - 1; i >= 0; i--) {
    if (i >= active3DPowerups.length) continue;
    const p = active3DPowerups[i];
    if (!p || p.collected || !p.mesh) continue;

    // Rotation and pulsing animation
    if (p.meshBody) {
      p.meshBody.rotation.x += p.rotSpeedX * delta;
      p.meshBody.rotation.y += p.rotSpeedY * delta;
      p.meshBody.rotation.z += (p.rotSpeedZ || 0.8) * delta;
    }
    if (p.spinRing) {
      p.spinRing.rotation.x += 1.8 * delta;
      p.spinRing.rotation.y += 1.2 * delta;
    }
    const pulse = 1.0 + Math.sin((now - p.spawnTime) * 0.005) * 0.12;
    if (p.core) {
      p.core.scale.set(pulse, pulse, pulse);
    }

    // Gentle hovering bob in place
    const hoverOffset = Math.sin((now - p.spawnTime) * 0.003) * 0.08;
    p.mesh.position.y += hoverOffset * delta * 15.0;

    // Requirement: Proximity detection so it doesn't collide with other undestroyed enemies
    if (Array.isArray(active3DEnemies) && active3DEnemies.length > 0) {
      for (let j = 0; j < active3DEnemies.length; j++) {
        const enemy = active3DEnemies[j];
        if (!enemy || !enemy.mesh) continue;
        const sepVec = new THREE.Vector3().subVectors(p.mesh.position, enemy.mesh.position);
        const sepDist = sepVec.length();
        const minSafeSep = Math.max(12.0, (enemy.mesh.scale.x * 3.0) + 4.0);
        if (sepDist < minSafeSep && sepDist > 0.001) {
          // Smoothly repel the powerup away from the undestroyed enemy
          sepVec.normalize().multiplyScalar((minSafeSep - sepDist) * 10.0 * delta);
          p.mesh.position.add(sepVec);
        }
      }
    }

    // Check distance to player
    const distToPlayer = p.mesh.position.distanceTo(playerPos);

    // Magnetic tractor beam homing: when player is within 45 units, pull powerup smoothly toward player
    if (distToPlayer < 45.0) {
      const pullDir = new THREE.Vector3().subVectors(playerPos, p.mesh.position).normalize();
      const pullSpeed = Math.max(35.0, 75.0 * (1.0 - distToPlayer / 45.0));
      p.mesh.position.addScaledVector(pullDir, pullSpeed * delta);
    }

    // Collection check - expanded radius for smooth pickup
    if (distToPlayer < 14.0) {
      collectPowerupInstance(p, i);
      continue;
    }

    // Despawn if passed far away or expired (90 seconds)
    if (distToPlayer > 260 || (now - p.spawnTime) > 90000) {
      scene.remove(p.mesh);
      disposeMeshHierarchy(p.mesh);
      const curPIdx = (active3DPowerups[i] === p) ? i : active3DPowerups.indexOf(p);
      if (curPIdx !== -1) active3DPowerups.splice(curPIdx, 1);
    }
  }
}

function disposeMeshHierarchy(obj) {
  if (!obj) return;
  obj.traverse((child) => {
    if (child.geometry && !(child.geometry.userData && child.geometry.userData._isSharedAsset)) {
      child.geometry.dispose();
    }
    if (child.material) {
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      mats.forEach(m => {
        if (!m || (m.userData && m.userData._isSharedAsset)) return;
        ['map', 'alphaMap', 'lightMap', 'normalMap', 'roughnessMap', 'metalnessMap'].forEach(texKey => {
          const tex = m[texKey];
          if (tex && !(tex.userData && tex.userData._isSharedAsset) && typeof tex.dispose === 'function') {
            tex.dispose();
          }
        });
        if (typeof m.dispose === 'function') m.dispose();
      });
    }
    if (typeof child.dispose === 'function') {
      try { child.dispose(); } catch (e) {}
    }
  });
}

function applyPowerupEffect(powerupInstance) {
  pendingCarryoverSessionForNextOverlay = null;
  const isDualRestore = powerupInstance.restore_both == 1 || (powerupInstance.config && (powerupInstance.config.restore_both == 1 || powerupInstance.config.restoreBoth == 1));

  if (isDualRestore) {
    // 100% restoration for both shield and health simultaneously
    state.playerHealth = 100;
    state.playerShield = 100;
  } else {
    const isHealth = powerupInstance.powerupType === 'health';
    const boost = (powerupInstance.boostPct !== undefined && powerupInstance.boostPct !== null && !isNaN(parseFloat(powerupInstance.boostPct))) ? parseFloat(powerupInstance.boostPct) : 25.0;

    if (isHealth) {
      state.playerHealth = Math.min(state.maxHealth || 100, (state.playerHealth || 0) + boost);
    } else {
      state.playerShield = Math.min(state.maxShield || 100, (state.playerShield || 0) + boost);
    }
  }

  // Flash Defense HUD on hit / gain
  showShieldAndHealthOnHit(1200);
  updatePlayerDefenseHUD();

  // Sync decal threshold baseline with restored shield/health and turn off BrokenSpiderWeb Core decal if shield > 0%
  const maxS = state.maxShield || 100;
  const maxH = state.maxHealth || 100;
  const shieldPct = Math.max(0, Math.min(100, ((state.playerShield || 0) / maxS) * 100));
  const healthPct = Math.max(0, Math.min(100, ((state.playerHealth || 0) / maxH) * 100));

  ensureCockpitOverlayMounted((overlayMesh) => {
    if (typeof window !== 'undefined' && typeof window.syncCockpitDecalThreshold === 'function') {
      window.syncCockpitDecalThreshold(overlayMesh, shieldPct, healthPct);
    } else if (overlayMesh) {
      const t = overlayMesh._cockpitDecalThreshold || (typeof window !== 'undefined' && window.__cockpitDecalThreshold) || {
        anchorShieldPct: 100,
        anchorHealthPct: 100,
        lastObservedShieldPct: 100,
        lastObservedHealthPct: 100
      };
      if (shieldPct > t.lastObservedShieldPct + 1e-6 || shieldPct >= 100 - 1e-6) t.anchorShieldPct = shieldPct;
      if (healthPct > t.lastObservedHealthPct + 1e-6 || healthPct >= 100 - 1e-6) t.anchorHealthPct = healthPct;
      t.lastObservedShieldPct = shieldPct;
      t.lastObservedHealthPct = healthPct;
      overlayMesh._cockpitDecalThreshold = t;
      if (typeof window !== 'undefined') window.__cockpitDecalThreshold = t;
    }

    // When both health and shield reach 100% (restored by powerups or never hit), turn off all active decals
    if (!state.isGameOver && shieldPct >= 100 - 1e-6 && healthPct >= 100 - 1e-6) {
      if (typeof window !== 'undefined' && typeof window.clearCockpitDecalsIfFullDefense === 'function') {
        window.clearCockpitDecalsIfFullDefense(overlayMesh, shieldPct, healthPct);
      } else if (typeof clearCockpitDecalsIfFullDefense === 'function') {
        clearCockpitDecalsIfFullDefense(overlayMesh, shieldPct, healthPct);
      } else if (overlayMesh && typeof resetCockpitOverlayDecals === 'function') {
        resetCockpitOverlayDecals(overlayMesh);
      }
    } else if ((state.playerShield || 0) > 0 && !state.isGameOver) {
      if (overlayMesh && typeof toggleBrokenCoreDecal === 'function') {
        toggleBrokenCoreDecal(overlayMesh, false);
      }
    }
  });

  // Prune any uncollected powerups that become invalid following the energy boost
  pruneUncollectedPowerupsByEnergyState();

  if (audioMgr && typeof audioMgr.playLaserBolt === 'function') {
    audioMgr.playLaserBolt();
  }
}

function triggerPowerupCollectFx(position, colorHexStr) {
  if (!scene) return;
  const colorHexInt = parseInt((colorHexStr || '#00f0ff').replace('#', '0x'), 16) || 0x00f0ff;
  if (typeof week5Explosions !== 'undefined' && week5Explosions && typeof week5Explosions.burst === 'function') {
    week5Explosions.burst(position, { scale: 0.72, colorHex: colorHexInt });
    return;
  }
  const count = 30;
  const geom = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  const velocities = [];

  for (let i = 0; i < count; i++) {
    positions[i * 3] = position.x;
    positions[i * 3 + 1] = position.y;
    positions[i * 3 + 2] = position.z;
    velocities.push(new THREE.Vector3(
      (Math.random() - 0.5) * 35,
      (Math.random() - 0.5) * 35,
      (Math.random() - 0.5) * 35
    ));
  }
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const mat = new THREE.PointsMaterial({
    color: colorHexInt,
    size: 2.8,
    transparent: true,
    opacity: 1.0,
    blending: THREE.AdditiveBlending
  });

  const points = new THREE.Points(geom, mat);
  scene.add(points);

  const startTime = performance.now();
  const interval = setInterval(() => {
    const elapsed = (performance.now() - startTime) * 0.001;
    const posAttr = geom.attributes.position;
    for (let i = 0; i < count; i++) {
      posAttr.setXYZ(
        i,
        posAttr.getX(i) + velocities[i].x * 0.025,
        posAttr.getY(i) + velocities[i].y * 0.025,
        posAttr.getZ(i) + velocities[i].z * 0.025
      );
    }
    posAttr.needsUpdate = true;
    mat.opacity = Math.max(0, 1.0 - elapsed * 2.0);

    if (elapsed > 0.5) {
      clearInterval(interval);
      scene.remove(points);
      geom.dispose();
      mat.dispose();
    }
  }, 25);
}

function despawnAllActivePowerups() {
  for (let i = active3DPowerups.length - 1; i >= 0; i--) {
    const p = active3DPowerups[i];
    if (p.mesh && scene) {
      scene.remove(p.mesh);
      disposeMeshHierarchy(p.mesh);
    }
    active3DPowerups.splice(i, 1);
  }
}

/**
 * Calculates a display/spawn position for dropped powerups that is:
 * 1. Far away from where the enemy was destroyed (deathPos).
 * 2. Positioned with proximity detection so it doesn't collide with any other undestroyed enemies.
 * 3. Safely situated within visible tunnel/corridor flight bounds.
 */
function calculateSafeFarPowerupSpawnPos(deathPos) {
  const dPos = (deathPos && deathPos.isVector3) ? deathPos : new THREE.Vector3(deathPos ? deathPos.x : 0, deathPos ? deathPos.y : 0, deathPos ? deathPos.z : 100);
  const playerZ = (state.position && typeof state.position.z === 'number') ? state.position.z : (CONFIG.wormholeDistance || 220);

  // Target separation distance from where enemy was destroyed (at least 48 to 76 units away)
  const minDistanceFromDeath = 48.0;
  const maxDistanceFromDeath = 76.0;

  let bestPos = null;
  let maxClearance = -1;

  // Undestroyed enemies currently active in scene
  const undestroyedEnemies = Array.isArray(active3DEnemies) ? active3DEnemies : [];

  // Helper to measure distance to closest undestroyed enemy
  const getMinClearanceToEnemies = (pos) => {
    if (!undestroyedEnemies.length) return 999.0;
    let minD = Infinity;
    for (let k = 0; k < undestroyedEnemies.length; k++) {
      const u = undestroyedEnemies[k];
      if (!u || !u.mesh) continue;
      const d = pos.distanceTo(u.mesh.position);
      if (d < minD) minD = d;
    }
    return minD;
  };

  // Generate candidates across radial angles, corridor radii, and forward & rear corridor offsets
  const candidateOffsets = [];
  const angleSteps = 16;
  for (let a = 0; a < angleSteps; a++) {
    const angle = (a / angleSteps) * Math.PI * 2;
    // Radial distance from corridor center axis (between 10 and 22 units)
    const rad = 10.0 + (a % 4) * 3.5;
    const candX = Math.cos(angle) * rad;
    const candY = Math.sin(angle) * (rad * 0.85);

    // Test forward (toward player), backward (toward wormhole), and lateral deep offsets
    const zOffsets = [
      minDistanceFromDeath + Math.random() * (maxDistanceFromDeath - minDistanceFromDeath),
      -(minDistanceFromDeath + Math.random() * (maxDistanceFromDeath - minDistanceFromDeath)),
      (minDistanceFromDeath * 0.75),
      -(minDistanceFromDeath * 0.75)
    ];

    for (const zOff of zOffsets) {
      let candZ = dPos.z + zOff;
      // Clamp candZ inside playable visible flight corridor
      candZ = Math.max(18.0, Math.min(playerZ - 12.0, candZ));

      const cand = new THREE.Vector3(candX, candY, candZ);
      const distFromDeath = cand.distanceTo(dPos);

      // Verify it is indeed far away from the enemy's destruction point
      if (distFromDeath >= minDistanceFromDeath) {
        candidateOffsets.push(cand);
      }
    }
  }

  // Minimum required safe proximity distance to consider a position collision-free from undestroyed enemies
  const minSafeEnemyClearance = 16.0;

  for (let i = 0; i < candidateOffsets.length; i++) {
    const cand = candidateOffsets[i];
    const clearance = getMinClearanceToEnemies(cand);

    // If clearance exceeds safe threshold, this position is collision-free!
    if (clearance >= minSafeEnemyClearance) {
      if (clearance > maxClearance) {
        maxClearance = clearance;
        bestPos = cand;
      }
    } else if (!bestPos && clearance > maxClearance) {
      maxClearance = clearance;
      bestPos = cand;
    }
  }

  // Fallback: If no candidate was accepted, compute safe position away from death point
  if (!bestPos) {
    const fallbackAngle = Math.random() * Math.PI * 2;
    const fallbackZ = Math.max(18.0, Math.min(playerZ - 15.0, dPos.z > 80 ? dPos.z - 52.0 : dPos.z + 52.0));
    bestPos = new THREE.Vector3(Math.cos(fallbackAngle) * 14.0, Math.sin(fallbackAngle) * 12.0, fallbackZ);
  }

  return bestPos;
}

const POWERUP_APPEAR_CHANCE_PCT = 10;
const SHIELD_BREAK_DROP_CHANCE_PCT = POWERUP_APPEAR_CHANCE_PCT;
const ENEMY_KILL_DROP_CHANCE_PCT = POWERUP_APPEAR_CHANCE_PCT;
const SHIELD_PIERCE_WEAPON_ID = 'tachyon_lance';
let lastShieldBlockedToastAt = 0;

function isTachyonLanceWeapon(weaponId) {
  const id = String(weaponId || '').trim().toLowerCase();
  return id === SHIELD_PIERCE_WEAPON_ID || id.includes('tachyon_lance') || id.includes('tachyon');
}

function getStageCombatDropTemplates(currentStage, currentDev) {
  const allSources = [
    ...(Array.isArray(window.activeStagePowerups) ? window.activeStagePowerups : []),
    ...(Array.isArray(state.stagePowerups) ? state.stagePowerups : []),
    ...(Array.isArray(DEFAULT_STAGE_POWERUPS) ? DEFAULT_STAGE_POWERUPS : [])
  ];

  const matchStage = (p) => {
    if (!p) return false;
    if (p.is_active === 0 || p.is_active === '0' || p.is_active === false) return false;
    if (p.is_enabled === 0 || p.is_enabled === '0' || p.is_enabled === false) return false;
    const pStage = parseInt(p.stage_level, 10);
    if (pStage !== currentStage && pStage !== 0) return false;
    const pDev = String(p.device_type || 'all').toLowerCase();
    return pDev === 'all' || pDev === currentDev;
  };

  let healthTpl = allSources.find(p => matchStage(p) && String(p.powerup_type || '').toLowerCase() === 'health');
  let shieldTpl = allSources.find(p => matchStage(p) && String(p.powerup_type || '').toLowerCase() === 'shield');

  if (!healthTpl) {
    healthTpl = {
      powerup_id: `health_pack_s${currentStage}`,
      powerup_name: 'Hull Repair Core',
      powerup_type: 'health',
      icon: '💖',
      model_3d_type: 'icosahedron',
      model_3d_url: '',
      color_hex: '#10b981',
      scale: 1.15,
      stage_level: currentStage,
      device_type: 'all',
      drop_on_enemy_kill: 1,
      drop_chance_pct: ENEMY_KILL_DROP_CHANCE_PCT,
      enemy_id: 'all',
      boost_percentage: 50,
      is_enabled: 1
    };
  }
  if (!shieldTpl) {
    shieldTpl = {
      powerup_id: `shield_cell_s${currentStage}`,
      powerup_name: 'Deflector Shield Cell',
      powerup_type: 'shield',
      icon: '🛡️',
      model_3d_type: 'octahedron',
      model_3d_url: '',
      color_hex: '#00f0ff',
      scale: 1.15,
      stage_level: currentStage,
      device_type: 'all',
      drop_on_enemy_kill: 1,
      drop_chance_pct: ENEMY_KILL_DROP_CHANCE_PCT,
      enemy_id: 'all',
      boost_percentage: 55,
      is_enabled: 1
    };
  }
  return { healthTpl, shieldTpl };
}

/**
 * Combat Powerup Drop Rule:
 * - 10% chance of spawning a Shield or Health powerup every time an enemy shield is destroyed
 * - 10% chance of spawning a Shield or Health powerup every time an enemy is destroyed
 * - 10% chance of spawning a Shield or Health powerup on stage event trigger
 */
function rollCombatPowerupDrop(enemyConfig, position, chancePct = ENEMY_KILL_DROP_CHANCE_PCT, reason = 'enemy_destroyed', forcedRoll = null) {
  if (!position) return null;
  const pct = Math.max(0, Math.min(100, Number(chancePct) || 0));
  const roll = (forcedRoll !== null && forcedRoll !== undefined && Number.isFinite(Number(forcedRoll)))
    ? Number(forcedRoll)
    : (Math.random() * 100);
  if (roll >= pct) return null;

  const currentDev = (currentActiveDeviceType || 'desktop').toLowerCase();
  const currentStage = currentActiveStage || 1;
  const { healthTpl, shieldTpl } = getStageCombatDropTemplates(currentStage, currentDev);

  // 50/50 choice between Shield or Health powerup
  const chosen = (Math.random() < 0.5) ? shieldTpl : healthTpl;
  const dropSpawn = calculateSafeFarPowerupSpawnPos(position);
  const spawned = spawn3DPowerUp(chosen, dropSpawn, { bypassEnergyGates: true, fromCombatDrop: true });
  if (spawned) {
    const label = chosen.powerup_type === 'health' ? '💖 HEALTH POWERUP' : '🛡️ SHIELD POWERUP';
    const srcTag = reason === 'shield_destroyed' ? 'SHIELD BREAK' : 'HOSTILE DESTROYED';
    showToast(`${label} APPEARED (${srcTag})!`);
  }
  return spawned;
}

function checkEnemyPowerupDrop(enemyConfig, position) {
  if (!enemyConfig || !position) return null;
  return rollCombatPowerupDrop(enemyConfig, position, ENEMY_KILL_DROP_CHANCE_PCT, 'enemy_destroyed');
}

if (typeof window !== 'undefined') {
  window.POWERUP_APPEAR_CHANCE_PCT = POWERUP_APPEAR_CHANCE_PCT;
  window.SHIELD_BREAK_DROP_CHANCE_PCT = SHIELD_BREAK_DROP_CHANCE_PCT;
  window.ENEMY_KILL_DROP_CHANCE_PCT = ENEMY_KILL_DROP_CHANCE_PCT;
  window.SHIELD_PIERCE_WEAPON_ID = SHIELD_PIERCE_WEAPON_ID;
  window.isTachyonLanceWeapon = isTachyonLanceWeapon;
  window.rollCombatPowerupDrop = rollCombatPowerupDrop;
}

function checkEventPowerupAppearance(eventName) {
  if (!eventName) return;
  const powerupList = window.activeStagePowerups || state.stagePowerups || DEFAULT_STAGE_POWERUPS || [];
  if (!powerupList.length) return;

  const currentDev = (currentActiveDeviceType || 'desktop').toLowerCase();
  const currentStage = currentActiveStage || 1;
  const normalizedEvent = eventName.trim().toLowerCase();

  for (const p of powerupList) {
    if (p.is_active === 0 || p.is_active === '0' || p.is_active === false) continue;
    if (parseInt(p.stage_level) !== currentStage) continue;

    const pDev = (p.device_type || 'all').toLowerCase();
    if (pDev !== 'all' && pDev !== currentDev) continue;

    const isHealth = (p.powerup_type || '').toLowerCase() === 'health';
    const isShield = (p.powerup_type || '').toLowerCase() === 'shield';

    // Requirement: Don't make health powerups until shield has depleted to 0%
    if (isHealth && (state.playerShield || 0) > 0) continue;

    // Requirement: Don't make shield power ups if health is not 100%
    if (isShield && (state.playerHealth || 0) < (state.maxHealth || 100)) continue;

    const rawEvents = (p.trigger_events || '').toLowerCase().split(',').map(s => s.trim());
    if (rawEvents.includes(normalizedEvent)) {
      // Event matches! Shield or Health powerups only appear 10% of the time.
      const eventKey = `${currentStage}_${p.powerup_id || p.id}_${normalizedEvent}`;
      if (!triggeredPowerupEventSet.has(eventKey)) {
        triggeredPowerupEventSet.add(eventKey);
        if ((Math.random() * 100) < POWERUP_APPEAR_CHANCE_PCT) {
          spawn3DPowerUp(p);
        }
      }
    }
  }
}

let lastCheckedDistMilestone = 100000;
function checkDistanceStageEvents(distKm) {
  if (!state.hasStarted || state.isGameOver) return;
  if (distKm <= 75000 && lastCheckedDistMilestone > 75000) {
    triggerAcquireEvent('stage_quarter_approach');
  }
  if (distKm <= 50000 && lastCheckedDistMilestone > 50000) {
    triggerAcquireEvent('halfway_approach');
    triggerAcquireEvent('resonance_alignment_achieved');
  }
  if (distKm <= 25000 && lastCheckedDistMilestone > 25000) {
    triggerAcquireEvent('singularity_proximity');
    triggerAcquireEvent('singularity_approach');
  }
  if (distKm <= 10000 && lastCheckedDistMilestone > 10000) {
    triggerAcquireEvent('warp_gate_contact');
    triggerAcquireEvent('gravitational_well_ingress');
  }
  lastCheckedDistMilestone = distKm;
}

// =============================================================================
// 3D ENEMY COMBAT SYSTEM (PROCEDURAL 3D GRAPHICS, SCALING WORMHOLE RUSH, WEAPONS)
// =============================================================================
const active3DEnemies = [];
const enemyBolts = [];
let lastEnemySpawnCheckTime = 0;

function despawnAllActiveEnemies() {
  if (currentStageObjectPool && typeof currentStageObjectPool.despawnAllEnemies === 'function') {
    currentStageObjectPool.despawnAllEnemies();
  }
  destroyAllRemainingEnemies(false);
}

function clearActiveEnemyBolts() {
  if (currentStageObjectPool && typeof currentStageObjectPool.despawnAllWeapons === 'function') {
    currentStageObjectPool.despawnAllWeapons();
  }
  for (let i = enemyBolts.length - 1; i >= 0; i--) {
    const b = enemyBolts[i];
    if (b && b.mesh) {
      if (b.fromPool && currentStageObjectPool && typeof currentStageObjectPool.despawnEnemyWeapon === 'function') {
        currentStageObjectPool.despawnEnemyWeapon(b.mesh, b.type);
      } else if (scene) {
        scene.remove(b.mesh);
        if (b.geometryList) b.geometryList.forEach(g => { if (g && g.dispose) g.dispose(); });
        if (b.materialList) b.materialList.forEach(m => { if (m && m.dispose) m.dispose(); });
        if (b.geometry && b.geometry.dispose) b.geometry.dispose();
        if (b.material && b.material.dispose) b.material.dispose();
        disposeMeshHierarchy(b.mesh);
      }
    }
  }
  enemyBolts.length = 0;
}

function destroyAllRemainingEnemies(triggerExplosionFx = false) {
  if (triggerExplosionFx && scene) {
    for (let i = active3DEnemies.length - 1; i >= 0; i--) {
      const e = active3DEnemies[i];
      if (!e || !e.mesh || !e.mesh.visible) continue;
      try {
        if (hasEnemyShieldDeployed(e)) {
          if (e.mesh.userData && e.mesh.userData.shieldDecalsController) {
            syncEnemyShieldDecals(e.mesh, 0, 0);
          }
          triggerEnemyShieldDecimationPooled(e, null, { loop: false, followEnemy: false });
        }
        triggerEnemyDestructDecal(e, e.config || {}, { loop: false });
      } catch (fxErr) {}
    }
  }
  if (currentStageObjectPool && typeof currentStageObjectPool.despawnAllEnemies === 'function') {
    currentStageObjectPool.despawnAllEnemies();
  }
  for (let i = active3DEnemies.length - 1; i >= 0; i--) {
    const e = active3DEnemies[i];
    if (e) {
      e.isActive = false;
      disableEnemySmoothMotion(e);
    }
    if (e && e.mesh) {
      if (e.fromPool && currentStageObjectPool) {
        if (e.mesh && e.mesh.userData && e.mesh.userData.fromProceduralEnemyPool && typeof currentStageObjectPool.despawnProceduralEnemy === 'function') {
          currentStageObjectPool.despawnProceduralEnemy(e.mesh, e.config);
        } else if (typeof currentStageObjectPool.despawnEnemy === 'function') {
          currentStageObjectPool.despawnEnemy(e.mesh, e.config);
        }
      } else if (scene) {
        scene.remove(e.mesh);
        disposeMeshHierarchy(e.mesh);
      }
    }
    active3DEnemies.splice(i, 1);
  }
  clearActiveEnemyBolts();
}

function clearActiveLaserBolts() {
  if (currentStageObjectPool && typeof currentStageObjectPool.despawnAllWeapons === 'function') {
    currentStageObjectPool.despawnAllWeapons();
  }
  for (let i = laserBolts.length - 1; i >= 0; i--) {
    const bolt = laserBolts[i];
    if (bolt && bolt.mesh) {
      if (bolt.fromPool && currentStageObjectPool && typeof currentStageObjectPool.despawnPlayerLaser === 'function') {
        currentStageObjectPool.despawnPlayerLaser(bolt.mesh, bolt.weaponId);
      } else if (scene) {
        scene.remove(bolt.mesh);
        if (bolt.geometry && bolt.geometry.dispose) bolt.geometry.dispose();
        if (bolt.material && bolt.material.dispose) bolt.material.dispose();
        if (bolt.coreGeom && bolt.coreGeom.dispose) bolt.coreGeom.dispose();
        if (bolt.coreMat && bolt.coreMat.dispose) bolt.coreMat.dispose();
        if (bolt.light) bolt.mesh.remove(bolt.light);
        disposeMeshHierarchy(bolt.mesh);
      }
    }
  }
  laserBolts.length = 0;
}

function cleanupAllWeaponsAndCombatGraphics() {
  // 1. Clear active player laser bolts
  clearActiveLaserBolts();

  // 2. Clear active enemy weapon bolts (beams, missiles, and custom models)
  clearActiveEnemyBolts();

  // 3. Clear all explosion intervals and explosion objects (rings, particles, debris)
  if (typeof clearAllActiveExplosions === 'function') {
    clearAllActiveExplosions();
  } else if (typeof clearAllActiveExplosionIntervals === 'function') {
    clearAllActiveExplosionIntervals();
  }

  // 4. Sweep scene directly to purge any residual combat graphics, weapon models, shockwave rings or point clouds
  if (scene && scene.children) {
    for (let i = scene.children.length - 1; i >= 0; i--) {
      const child = scene.children[i];
      if (!child) continue;

      // Keep core engine infrastructure and pooled meshes safe (pools manage their own meshes)
      if (typeof camera !== 'undefined' && child === camera) continue;
      if (typeof cameraRig !== 'undefined' && child === cameraRig) continue;
      if (typeof starfield !== 'undefined' && child === starfield) continue;
      if (typeof particleSystem !== 'undefined' && child === particleSystem) continue;
      if (typeof activeSunGraphic !== 'undefined' && activeSunGraphic && child === activeSunGraphic.rootGroup) continue;
      if (typeof activeWormholeGraphic !== 'undefined' && activeWormholeGraphic && child === activeWormholeGraphic.rootGroup) continue;
      if (child.userData && (child.userData.fromPool || child.userData.isEnemyGraphic || child.userData.pooledEnemyKey)) continue;
      if (child.userData && (child.userData.isWormholeMesh || child.userData.isWormholeGroup || child.userData.isPermanentEnvironment || child.userData.isWormholeRing)) continue;

      let shouldPurge = false;

      // Purge tagged weapon/explosion objects
      if (child.userData && (
        child.userData.isWeapon ||
        child.userData.isEnemyBolt ||
        child.userData.isLaserBolt ||
        child.userData.isExplosion ||
        child.userData.isCombatGraphic ||
        child.userData.isDebris
      )) {
        shouldPurge = true;
      }

      // Purge RingGeometry shockwaves (e.g. cyan #38bdf8 explosion rings) that are not wormhole rings
      if (child.geometry && (child.geometry.type === 'RingGeometry' || child.geometry.type === 'TorusGeometry')) {
        if (!child.userData || !child.userData.isWormholeRing) {
          shouldPurge = true;
        }
      }

      // Purge transient Points particle clouds
      if (child.type === 'Points') {
        const isEnginePoints = (typeof particleSystem !== 'undefined' && child === particleSystem) ||
                               (typeof starfield !== 'undefined' && child === starfield) ||
                               (child.userData && child.userData.isPermanentEnvironment);
        if (!isEnginePoints) {
          shouldPurge = true;
        }
      }

      // Purge by name matching
      const cName = (child.name || '').toLowerCase();
      if (cName.includes('bolt') || cName.includes('missile') || cName.includes('beam') || cName.includes('weapon') || cName.includes('debris') || cName.includes('explosion') || cName.includes('shockwave')) {
        shouldPurge = true;
      }

      if (shouldPurge) {
        scene.remove(child);
        disposeMeshHierarchy(child);
      }
    }
  }

  // 5. Run thorough garbage collection
  runGarbageCollection();
}

function clearActiveSpecialEffects() {
  if (typeof activeSpecialEffects !== 'undefined' && Array.isArray(activeSpecialEffects)) {
    for (let i = activeSpecialEffects.length - 1; i >= 0; i--) {
      const fx = activeSpecialEffects[i];
      if (fx) {
        if (typeof fx.dispose === 'function') {
          try { fx.dispose(); } catch (e) {}
        }
        if (fx.container && fx.parent) {
          try { fx.parent.remove(fx.container); } catch (e) {}
          try { disposeMeshHierarchy(fx.container); } catch (e) {}
        }
      }
      activeSpecialEffects.splice(i, 1);
    }
  }
}

function runGarbageCollection() {
  try {
    if (renderer) {
      if (renderer.renderLists && typeof renderer.renderLists.dispose === 'function') {
        renderer.renderLists.dispose();
      }
      if (renderer.info && typeof renderer.info.reset === 'function') {
        renderer.info.reset();
      }
    }
    if (typeof window !== 'undefined' && typeof window.gc === 'function') {
      window.gc();
    }
    console.log('[Wormhole XR Engine] Garbage collection executed cleanly.');
  } catch (err) {
    console.warn('[Wormhole XR Engine] Garbage collection warning:', err);
  }
}

// Registry of device-local procedural enemy graphic builders loaded from
// respective mobile/desktop/vr/arcore <stage>_images/*.js files.
const deviceProceduralEnemyBuilderCache = new Map();
let activeProceduralEnemyBuilders = {};

async function loadDeviceProceduralEnemyBuilders(deviceType = 'desktop') {
  const dev = ['mobile', 'desktop', 'vr', 'arcore'].includes(String(deviceType || '').toLowerCase())
    ? String(deviceType).toLowerCase()
    : 'desktop';

  if (deviceProceduralEnemyBuilderCache.has(dev)) {
    activeProceduralEnemyBuilders = deviceProceduralEnemyBuilderCache.get(dev);
    return activeProceduralEnemyBuilders;
  }

  const procVer = '20261207_destruct_pool_v2';
  const moduleSpecs = [
    { keys: ['scout_drone', 'default'], rel: `../${dev}/warp_origin_images/scout_drone.js?v=${procVer}`, exportName: 'createScoutDroneMesh', proxyExport: 'createEnemyProxyPlaceholder' },
    { keys: ['interceptor', 'delta_interceptor'], rel: `../${dev}/warp_origin_images/delta_interceptor.js?v=${procVer}`, exportName: 'createDeltaInterceptorMesh' },
    { keys: ['cruiser', 'horizon_cruiser'], rel: `../${dev}/event_horizon_images/horizon_cruiser.js?v=${procVer}`, exportName: 'createHorizonCruiserMesh' },
    { keys: ['singularity_probe'], rel: `../${dev}/singularity_core_images/singularity_probe.js?v=${procVer}`, exportName: 'createSingularityProbeMesh' },
    { keys: ['dreadnought', 'quantum_dreadnought', 'dreadnaught_ripple_hit_0'], rel: `../${dev}/quantum_realm_images/dreadnaught_ripple_hit_0.js?v=${procVer}`, exportName: 'createQuantumOmegaDreadnoughtMesh' },
    { keys: ['final_boss_titan', 'singularity_overlord_00', 'boss_escort_fighter'], rel: `../${dev}/final_boss_stage_images/singularity_overlord_00.js?v=${procVer}`, exportName: 'createSingularityOverlordMesh' },
    { keys: ['stage_6_recon_drone', 'nebula_recon_drone', 'sector6_recon_drone'], rel: `../${dev}/nebula_outpost_images/sector6_recon_drone.js?v=${procVer}`, exportName: 'createSector6ReconDroneMesh' },
    { keys: ['stage_6_interceptor', 'nebula_interceptor', 'sector6_interceptor'], rel: `../${dev}/nebula_outpost_images/sector6_interceptor.js?v=${procVer}`, exportName: 'createSector6InterceptorMesh' }
  ];

  const builders = {};
  await Promise.all(moduleSpecs.map(async (spec) => {
    try {
      const mod = await import(spec.rel);
      const fn = mod && typeof mod[spec.exportName] === 'function' ? mod[spec.exportName] : null;
      if (fn) {
        for (const k of spec.keys) {
          builders[k] = fn;
        }
      }
      if (spec.proxyExport && mod && typeof mod[spec.proxyExport] === 'function') {
        builders.proxy = mod[spec.proxyExport];
      }
    } catch (err) {
      console.warn(`[Wormhole XR Engine] Procedural enemy graphic module load skipped (${spec.rel}):`, err);
    }
  }));

  deviceProceduralEnemyBuilderCache.set(dev, builders);
  activeProceduralEnemyBuilders = builders;
  return builders;
}

function buildProceduralEnemyFromDeviceModule(modelType, config = {}) {
  const key = String(modelType || 'scout_drone').toLowerCase();
  const idKey = String((config && (config.enemy_id || config.id)) || '').toLowerCase();
  const fn = activeProceduralEnemyBuilders[key]
    || activeProceduralEnemyBuilders[idKey]
    || activeProceduralEnemyBuilders.scout_drone
    || activeProceduralEnemyBuilders.default
    || null;
  if (typeof fn === 'function') {
    return fn(config, { THREE });
  }
  return new THREE.Group();
}

function create3DEnemyMesh(config = {}) {
  const modelType = (config.model_3d_type || 'scout_drone').toLowerCase();
  const userScale = Math.max(0.05, Math.min(20.0, parseFloat(config.scale !== undefined && config.scale !== null ? config.scale : 1.0) || 1.0));
  const userLength = Math.max(0.2, Math.min(100.0, parseFloat(config.length !== undefined && config.length !== null ? config.length : 3.0) || 3.0));
  const userHeight = Math.max(0.2, Math.min(100.0, parseFloat(config.height !== undefined && config.height !== null ? config.height : 1.5) || 1.5));
  const userDepth = Math.max(0.2, Math.min(100.0, parseFloat(config.depth !== undefined && config.depth !== null ? config.depth : 3.0) || 3.0));
  const userCircumference = Math.max(0.5, Math.min(200.0, parseFloat(config.circumference !== undefined && config.circumference !== null ? config.circumference : 6.0) || 6.0));
  const userRadius = Math.max(0.1, userCircumference / (2 * Math.PI));

  const stagePrefersProcedural = Boolean(
    (activeStageModule && activeStageModule.stageConfig && activeStageModule.stageConfig.proceduralEnemyPoolConfig && activeStageModule.stageConfig.proceduralEnemyPoolConfig.separatePool) ||
    (currentStageObjectPool && currentStageObjectPool.hasSeparateProceduralEnemyPool)
  );
  const idKey = String((config && (config.enemy_id || config.id)) || '').toLowerCase();
  const hasProceduralIdBuilder = Boolean(activeProceduralEnemyBuilders && (activeProceduralEnemyBuilders[idKey] || activeProceduralEnemyBuilders[modelType]));

  const customModelUrl = (stagePrefersProcedural || hasProceduralIdBuilder) ? '' : (config.model_3d_url || '').trim();
  const isCustomModel = !stagePrefersProcedural && !hasProceduralIdBuilder && (
    customModelUrl !== '' ||
    modelType.startsWith('custom') ||
    modelType === 'glb' ||
    modelType === 'gltf' ||
    modelType === 'obj'
  );

  if (isCustomModel && customModelUrl) {
    const group = new THREE.Group();
    const normUrl = normalizeAssetUrl(customModelUrl);

    const attachLoadedModel = (loadedModel) => {
      try {
        let center = loadedModel.userData && loadedModel.userData.boundingBoxCenter;
        let maxDim = loadedModel.userData && loadedModel.userData.boundingMaxDim;
        if (!center || !maxDim) {
          const box = new THREE.Box3().setFromObject(loadedModel);
          center = box.getCenter(new THREE.Vector3());
          const size = box.getSize(new THREE.Vector3());
          maxDim = Math.max(size.x, size.y, size.z, 0.001);
        }
        loadedModel.position.sub(center);

        const targetRotY = getCustomModelRotationY(normUrl || config.model_3d_url || config.id);
        loadedModel.rotation.y = targetRotY;
        loadedModel.userData = loadedModel.userData || {};
        loadedModel.userData.targetRotY = targetRotY;
        group.userData.modelUrl = normUrl;

        const targetSpan = (userLength || (userRadius * 2.4));
        const autoScale = targetSpan / maxDim;

        const pivot = new THREE.Group();
        pivot.name = 'enemy_model_pivot';
        pivot.add(loadedModel);
        pivot.scale.set(autoScale, autoScale, autoScale);

        for (let ci = group.children.length - 1; ci >= 0; ci--) {
          const c = group.children[ci];
          if (c && !c.isLight && c !== pivot && c !== loadedModel && !(c.userData && c.userData.isEnemyShieldDecalsGroup)) {
            group.remove(c);
            try { disposeMeshHierarchy(c); } catch (e) {}
          }
        }
        group.userData.spinRing = null;

        group.add(pivot);
        group.userData.loadedAsset = loadedModel;
        group.userData.modelPivot = pivot;
        if (Number(currentActiveStage) !== 1 && Number(currentActiveStage) !== 2) {
          ensureEnemyShieldDecals(group);
          refitEnemyShieldDecals(group);
        }
      } catch (procErr) {
        console.warn('[Enemy 3D] Error attaching loaded model:', procErr);
      }
    };

    if (cached3DAssetModels.has(normUrl)) {
      load3DAssetModel(normUrl, attachLoadedModel);
    } else {
      // Attach procedural proxy placeholder loaded from device's warp_origin_images/scout_drone.js
      if (typeof activeProceduralEnemyBuilders.proxy === 'function') {
        const proxyObj = activeProceduralEnemyBuilders.proxy(config, { THREE });
        if (proxyObj) group.add(proxyObj);
      }
      load3DAssetModel(
        normUrl,
        attachLoadedModel,
        (err) => {
          console.warn(`[Enemy 3D] Failed loading asset '${normUrl}', keeping procedural proxy:`, err);
        }
      );
    }

    group.userData.config = config;
    group.userData.dimensions = {
      scale: userScale,
      length: userLength,
      height: userHeight,
      depth: userDepth,
      circumference: userCircumference,
      radius: userRadius
    };
    if (Number(currentActiveStage) !== 1 && Number(currentActiveStage) !== 2) {
      ensureEnemyShieldDecals(group);
    }
    return group;
  }

  // Delegate all procedural enemy graphics to the active stage's or device-local <stage>_images/*.js module
  let group = null;
  if (activeStageModule && typeof activeStageModule.createEnemyMesh === 'function') {
    group = activeStageModule.createEnemyMesh(config);
  }
  if (!group) {
    group = buildProceduralEnemyFromDeviceModule(modelType, config);
  }

  group.userData = group.userData || {};
  group.userData.config = group.userData.config || config;
  group.userData.dimensions = group.userData.dimensions || {
    scale: userScale,
    length: userLength,
    height: userHeight,
    depth: userDepth,
    circumference: userCircumference,
    radius: userRadius
  };

  if (typeof attachQuickEffectsToMesh === 'function' && !isCustomModel) {
    attachQuickEffectsToMesh(group, config);
  }

  if (sharedProceduralPBR && typeof sharedProceduralPBR.applyToObject3D === 'function') {
    sharedProceduralPBR.applyToObject3D(group, { normalScale: 0.75, emissiveIntensity: 0.32 });
  }
  if (Number(currentActiveStage) !== 1 && Number(currentActiveStage) !== 2) {
    ensureEnemyShieldDecals(group);
  }
  return group;
}

// Universal 5-Decal Enemy Shield API (`Decal_QuantumShield_Barrier`, `Decal_QuantumShield_EmitterRing`, `hit_decal`, `ripple_decal`, `decimate_decal`)
if (typeof window !== 'undefined') {
  window.SHIELD_DECAL_NAMES = SHIELD_DECAL_NAMES;
  window.SHIELD_DECIMATE_DECAL_NAME = SHIELD_DECIMATE_DECAL_NAME;
  window.setEnemyShieldDecalVisible = function setEnemyShieldDecalVisible(decalName, visible) {
    let count = 0;
    for (let i = 0; i < active3DEnemies.length; i++) {
      const e = active3DEnemies[i];
      if (!e || !e.mesh) continue;
      const ctrl = ensureEnemyShieldDecals(e.mesh);
      if (ctrl && ctrl.setVisible(decalName, visible)) count++;
    }
    return count;
  };
  window.toggleEnemyShieldDecal = function toggleEnemyShieldDecal(decalName) {
    let lastState = false;
    for (let i = 0; i < active3DEnemies.length; i++) {
      const e = active3DEnemies[i];
      if (!e || !e.mesh) continue;
      const ctrl = ensureEnemyShieldDecals(e.mesh);
      if (ctrl) lastState = ctrl.toggle(decalName);
    }
    return lastState;
  };
  window.setAllEnemyShieldDecalsVisible = function setAllEnemyShieldDecalsVisible(visible) {
    let count = 0;
    for (let i = 0; i < active3DEnemies.length; i++) {
      const e = active3DEnemies[i];
      if (!e || !e.mesh) continue;
      const ctrl = ensureEnemyShieldDecals(e.mesh);
      if (ctrl) {
        ctrl.setShieldEnabled(Boolean(visible));
        count++;
      }
    }
    return count;
  };
  window.triggerEnemyShieldDecimation = function triggerEnemyShieldDecimationAll(impactDir = null, options = { loop: false }) {
    let count = 0;
    for (let i = 0; i < active3DEnemies.length; i++) {
      const e = active3DEnemies[i];
      if (!e || !e.mesh) continue;
      if (triggerEnemyShieldDecimationPooled(e, impactDir, options)) count++;
    }
    return count;
  };
  window.setEnemyDestructDecalVisible = function setEnemyDestructDecalVisible(visible) {
    let count = 0;
    const val = Boolean(visible);
    if (currentStageObjectPool && typeof currentStageObjectPool.setDestructDecalsEnabled === 'function') {
      currentStageObjectPool.setDestructDecalsEnabled(val);
    }
    for (let i = 0; i < active3DEnemies.length; i++) {
      const e = active3DEnemies[i];
      if (!e || !e.mesh || typeof e.mesh.getObjectByName !== 'function') continue;
      const d = e.mesh.getObjectByName('destruct');
      if (d) { d.visible = val; count++; }
    }
    return count;
  };
  window.triggerEnemyDestruct = function triggerEnemyDestructAll(options = { loop: false }) {
    let count = 0;
    for (let i = 0; i < active3DEnemies.length; i++) {
      const e = active3DEnemies[i];
      if (!e || !e.mesh) continue;
      if (triggerEnemyDestructDecal(e, e.config || {}, options)) {
        count++;
      }
    }
    return count;
  };
  window.setEnemyDestructDecalsEnabled = function setEnemyDestructDecalsEnabled(enabled) {
    if (currentStageObjectPool && typeof currentStageObjectPool.setDestructDecalsEnabled === 'function') {
      currentStageObjectPool.setDestructDecalsEnabled(Boolean(enabled));
    }
    if (fallbackSceneDecalPoolsMgr) fallbackSceneDecalPoolsMgr.setDestructEnabled(Boolean(enabled));
  };
  window.setEnemyDecimateDecalsEnabled = function setEnemyDecimateDecalsEnabled(enabled) {
    if (currentStageObjectPool && typeof currentStageObjectPool.setDecimateDecalsEnabled === 'function') {
      currentStageObjectPool.setDecimateDecalsEnabled(Boolean(enabled));
    }
    if (fallbackSceneDecalPoolsMgr) fallbackSceneDecalPoolsMgr.setDecimateEnabled(Boolean(enabled));
  };
  window.setEnemyDecalPoolsOpacity = function setEnemyDecalPoolsOpacity(opacity) {
    if (currentStageObjectPool && typeof currentStageObjectPool.setDecalPoolsOpacity === 'function') {
      currentStageObjectPool.setDecalPoolsOpacity(opacity);
    }
    if (fallbackSceneDecalPoolsMgr) fallbackSceneDecalPoolsMgr.setOpacity(opacity);
  };
  window.getEnemyDecalPoolStats = function getEnemyDecalPoolStats() {
    if (currentStageObjectPool && typeof currentStageObjectPool.getDecalPoolStats === 'function') {
      return currentStageObjectPool.getDecalPoolStats();
    }
    return fallbackSceneDecalPoolsMgr ? fallbackSceneDecalPoolsMgr.getStats() : null;
  };
  window.DESTRUCT_DECAL_NAME = DESTRUCT_DECAL_NAME;
  window.DECIMATE_DECAL_NAME = DECIMATE_DECAL_NAME;
}

function triggerEnemyHitSpark(position, isShieldHit = false) {
  if (!scene || !position) return;
  try {
    if (typeof spawnSparksBurstExplosion === 'function') {
      spawnSparksBurstExplosion(
        position.clone(),
        isShieldHit ? 14 : 18,
        isShieldHit ? 0.48 : 0.42,
        isShieldHit ? 0x00f0ff : 0xff9f1c
      );
    }
  } catch (_) {}
}

function spawnEnemyWaveFromPool(forcedCount = null, waveConfig = null, enemyPoolOverride = null) {
  if (!state.hasStarted || state.isPaused || state.isGameOver || state.isHyperWarping) return [];
  if (!scene || !camera) return [];
  if (state.waveSpawnInProgress) return [];
  state.waveSpawnInProgress = true;

  try {
    const waveNum = waveConfig ? (waveConfig.wave_number || (state.currentWave + 1)) : (state.currentWave + 1);
    const isReinforcementWave = Boolean(waveConfig && waveConfig.isReinforcement);
    if (!isReinforcementWave) {
      state.currentWave = waveNum;
    }
    state.waveStartTime = performance.now();
    state.waveCompleted = false;
    state.wavePlanConsumed = true;

    const rawSwarmCount = (!isReinforcementWave && Number(waveNum) === STAGE_TOTAL_WAVES)
      ? FINAL_WAVE_ENEMY_COUNT
      : (forcedCount !== null && forcedCount !== undefined
          ? forcedCount
          : (waveConfig && waveConfig.enemy_count !== undefined
              ? waveConfig.enemy_count
              : rollRandomIntInclusive(WAVE_ENEMY_COUNT_MIN, WAVE_ENEMY_COUNT_MAX)));
    const swarmCount = (typeof week5Formations !== 'undefined' && week5Formations && typeof week5Formations.getRemainingSpawnBudget === 'function')
      ? week5Formations.getRemainingSpawnBudget(rawSwarmCount)
      : rawSwarmCount;
    if (swarmCount <= 0) {
      return [];
    }

    const isStage6 = Number(currentActiveStage) === 6;
    const isStage6Wave4Front = isStage6 && !isReinforcementWave && Number(waveNum) === 4;
    const isStage6Wave5Behind = isStage6 && !isReinforcementWave && Number(waveNum) === 5;
    const explicitSpawnSide = (waveConfig && (waveConfig.spawnSide || waveConfig.spawn_side))
      ? String(waveConfig.spawnSide || waveConfig.spawn_side).toLowerCase()
      : null;
    const spawnBehindPlayer = isStage6Wave5Behind || Boolean(waveConfig && waveConfig.spawnBehindPlayer) || explicitSpawnSide === 'behind';
    const spawnSide = spawnBehindPlayer ? 'behind' : 'front';

    const activePlayerPos = getActivePlayerPosition();
    const playerFwdHoriz = getPlayerHorizontalForwardVector();
    let waveCombatDir;
    if (spawnBehindPlayer) {
      // Spawn directly 180° behind the player's current facing (or opposite Stage 6 Wave 4 front vector if unchanged)
      waveCombatDir = playerFwdHoriz.clone().negate();
    } else if (isStage6Wave4Front) {
      // Stage 6 Wave 4 spawns directly in front of the player
      waveCombatDir = playerFwdHoriz.clone();
      state.stage6Wave4Forward = waveCombatDir.clone();
      state.stage6Wave4SpawnTime = state.waveStartTime;
    } else {
      waveCombatDir = new THREE.Vector3(0, 0, -1);
    }
    waveCombatDir.y = 0;
    if (waveCombatDir.lengthSq() < 1e-4) {
      waveCombatDir.set(0, 0, spawnBehindPlayer ? 1 : -1);
    } else {
      waveCombatDir.normalize();
    }
    const waveCombatRight = new THREE.Vector3(-waveCombatDir.z, 0, waveCombatDir.x).normalize();

    const stageUsesSeparateProceduralPool = Boolean(
      (currentStageObjectPool && currentStageObjectPool.hasSeparateProceduralEnemyPool) ||
      (activeStageModule && activeStageModule.stageConfig && activeStageModule.stageConfig.proceduralEnemyPoolConfig && activeStageModule.stageConfig.proceduralEnemyPoolConfig.separatePool)
    );
    const hasLiveDbEnemies = (
      !stageUsesSeparateProceduralPool &&
      window.activeStageEnemiesStageLevel === currentActiveStage &&
      Array.isArray(window.activeStageEnemies) &&
      window.activeStageEnemies.length > 0 &&
      window.activeStageEnemies.some(e => e && e.custom_from_db)
    );
    let enemyPool = hasLiveDbEnemies
      ? window.activeStageEnemies
      : ((Array.isArray(enemyPoolOverride) && enemyPoolOverride.length > 0)
        ? enemyPoolOverride
        : (stageUsesSeparateProceduralPool && activeStageModule && activeStageModule.stageConfig && Array.isArray(activeStageModule.stageConfig.enemies) && activeStageModule.stageConfig.enemies.length > 0)
          ? activeStageModule.stageConfig.enemies
          : (Array.isArray(window.activeStageEnemies) && window.activeStageEnemies.length > 0)
            ? window.activeStageEnemies
            : (Array.isArray(state.stageEnemies) && state.stageEnemies.length > 0)
              ? state.stageEnemies
              : []);

    if (enemyPool.length === 0) {
      if (activeStageModule && activeStageModule.stageConfig && Array.isArray(activeStageModule.stageConfig.enemies)) {
        enemyPool = activeStageModule.stageConfig.enemies;
      } else if (currentStageObjectPool && currentStageObjectPool.stageConfig && Array.isArray(currentStageObjectPool.stageConfig.enemies)) {
        enemyPool = currentStageObjectPool.stageConfig.enemies;
      } else {
        enemyPool = [
          {
            id: 'phase_interceptor',
            enemy_id: 'phase_interceptor',
            enemy_name: 'Phase Interceptor',
            model_3d_type: 'custom_glb',
            model_3d_url: 'desktop/warp_origin_images/drone_phase_interceptor_3.glb',
            color: '#38bdf8',
            pool_size: 100
          },
          {
            id: 'void_recon_drone',
            enemy_id: 'void_recon_drone',
            enemy_name: 'Void Recon Drone',
            model_3d_type: 'custom_glb',
            model_3d_url: 'desktop/warp_origin_images/recon_drone_2.8m.glb',
            color: '#ef476f',
            pool_size: 100
          }
        ];
      }
    }

    const swarmId = 'wave_' + waveNum + '_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4);
    const spawnedList = [];

  for (let idx = 0; idx < swarmCount; idx++) {
    const cfg = enemyPool[idx % enemyPool.length];

    // Determine spawn coordinates:
    // - Stage 6 Wave 5 (spawnBehindPlayer): warp in directly behind the player along waveCombatDir
    // - Stage 6 Wave 4 (isStage6Wave4Front): warp in directly in front of the player along waveCombatDir
    // - Standard waves: emerge in formation from the mouth/throat of the wormhole (origin 0,0,0, -Z throat)
    const angle = (idx / swarmCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
    const spawnRad = 1.8 + (idx % 3) * 2.2 + Math.random() * 1.5;
    let spawnX, spawnY, spawnZ;
    if (spawnBehindPlayer || isStage6Wave4Front) {
      const spawnDistFromPlayer = (spawnBehindPlayer ? 34.0 : 38.0) + (idx * 1.6) + Math.random() * 2.5;
      const lateralSpread = Math.cos(angle) * (spawnRad * 1.05);
      const verticalSpread = Math.sin(angle) * (spawnRad * 0.80);
      spawnX = activePlayerPos.x + waveCombatDir.x * spawnDistFromPlayer + waveCombatRight.x * lateralSpread;
      spawnY = activePlayerPos.y + verticalSpread;
      spawnZ = activePlayerPos.z + waveCombatDir.z * spawnDistFromPlayer + waveCombatRight.z * lateralSpread;
    } else {
      spawnX = Math.cos(angle) * spawnRad;
      spawnY = Math.sin(angle) * (spawnRad * 0.75);
      spawnZ = -6.5 - (idx * 1.6) - Math.random() * 2.5;
    }
    const spawnPos = new THREE.Vector3(spawnX, spawnY, spawnZ);

    let mesh = null;
    let fromPool = false;

    // Grab enemy graphic object from stage object pool (preferring dedicated separate procedural enemy pool)
    if (currentStageObjectPool && typeof currentStageObjectPool.spawnProceduralEnemy === 'function') {
      mesh = currentStageObjectPool.spawnProceduralEnemy(cfg, spawnPos);
      if (mesh) {
        fromPool = true;
      }
    } else if (currentStageObjectPool && typeof currentStageObjectPool.spawnEnemy === 'function') {
      mesh = currentStageObjectPool.spawnEnemy(cfg, spawnPos);
      if (mesh) {
        fromPool = true;
      }
    }

    if (!mesh) {
      mesh = create3DEnemyMesh(cfg);
      mesh.position.set(spawnX, spawnY, spawnZ);
      scene.add(mesh);
    } else {
      mesh.position.set(spawnX, spawnY, spawnZ);
    }

    // Explicitly activate object when pulled from pool
    mesh.visible = true;
    mesh.userData = mesh.userData || {};
    mesh.userData.inPool = false;
    mesh.userData.isActive = true;
    mesh.userData.movementActive = true;
    mesh.userData.physicsActive = true;
    mesh.userData.weaponsActive = true;
    mesh.userData.waveNumber = waveNum;
    mesh.userData.spawnSide = spawnSide;
    mesh.userData.spawnBehindPlayer = spawnBehindPlayer;

    // Fly out of wormhole starting small and scaling dynamically up as they travel
    mesh.scale.set(0.1, 0.1, 0.1);

    const userScale = parseFloat(cfg.scale !== undefined && cfg.scale !== null ? cfg.scale : 1.0) || 1.0;
    const isHeavy = cfg.model_3d_type === 'cruiser' || cfg.model_3d_type === 'dreadnought' || cfg.model_3d_type === 'boss';
    const baseScale = userScale * (isHeavy ? 1.25 : 1.0);
    const rawSpeed = parseInt(cfg.movement_speed || cfg.speed || 260);
    const speed = Math.max(34, Math.min(62, rawSpeed * 0.13)); // outward corridor rush speed

    // Target stop distance: 10,000 KM from player (at 420 km/unit = 23.81 units, with slight tactical depth spread)
    const targetStopDist = 23.8 + (Math.random() - 0.5) * 3.6;

    // Scatter position aligned to snap grid cells across viewport
    const gridCols = (typeof snapGrid !== 'undefined' && snapGrid.cols) ? snapGrid.cols : 15;
    const gridRows = (typeof snapGrid !== 'undefined' && snapGrid.rows) ? snapGrid.rows : 7;
    const cellW = 48.8 / gridCols;
    const cellH = 27.5 / gridRows;
    const colSlot = ((idx % 2 === 0 ? 1 : -1) * (2 + Math.floor((idx / 2) % (Math.floor(gridCols / 2) - 1))));
    const rowSlot = Math.floor((((idx * 3) % gridRows) - Math.floor(gridRows / 2)) * 0.85);
    const targetScatterX = colSlot * cellW;
    const targetScatterY = rowSlot * cellH;

    const isMobileProfile = isMobileBalanceProfile();
    const isNoShieldDecalsStage = (Number(currentActiveStage) === 1 || Number(currentActiveStage) === 2);
    const isStage2TwoHitRule = (!isMobileProfile && Number(currentActiveStage) === 2);
    const waveHitsOverride = waveConfig
      ? (waveConfig.enemy_hits_to_destroy ?? waveConfig.hits_to_destroy ?? waveConfig.hits)
      : undefined;
    const waveShieldOverride = waveConfig
      ? (waveConfig.enemy_shield_hits ?? waveConfig.shield_hits ?? waveConfig.shield)
      : undefined;
    const hits = isMobileProfile
      ? 1
      : (isStage2TwoHitRule
          ? 2
          : ((waveHitsOverride !== undefined && waveHitsOverride !== null && waveHitsOverride !== '')
              ? Math.max(1, parseInt(waveHitsOverride, 10) || 1)
              : Math.max(1, parseInt(cfg.hits_to_destroy || cfg.hits || 2, 10) || 1)));
    const rawShieldHits = isNoShieldDecalsStage
      ? 0
      : ((waveShieldOverride !== undefined && waveShieldOverride !== null && waveShieldOverride !== '')
          ? Math.max(0, parseInt(waveShieldOverride, 10) || 0)
          : (cfg.has_force_field ? Math.max(0, parseInt(cfg.shield_capacity_hits ?? cfg.shield ?? 0, 10) || 0) : 0));
    const shieldHits = isMobileProfile ? Math.min(1, rawShieldHits) : rawShieldHits;
    const rawWeaponDmg = parseFloat(cfg.weapon_damage ?? cfg.attack_damage);
    const weaponDmg = (Number.isFinite(rawWeaponDmg) && rawWeaponDmg > 0) ? rawWeaponDmg : 6;
    const weaponSpeed = parseInt(cfg.weapon_speed || 480);
    const weaponColor = cfg.weapon_color || '#ff0055';
    const fireRate = parseFloat(cfg.fire_rate_seconds || cfg.fire_rate || 2.4);

    // Multi-weapon arsenal initialization
    let enemyWeaponsList = [];
    if (cfg.weapons && Array.isArray(cfg.weapons) && cfg.weapons.length > 0) {
      try {
        enemyWeaponsList = JSON.parse(JSON.stringify(cfg.weapons));
      } catch (err) {
        enemyWeaponsList = cfg.weapons;
      }
    } else if (cfg.weapons_json) {
      try {
        const decoded = typeof cfg.weapons_json === 'string' ? JSON.parse(cfg.weapons_json) : cfg.weapons_json;
        if (Array.isArray(decoded) && decoded.length > 0) enemyWeaponsList = decoded;
      } catch (err) {}
    }
    if (enemyWeaponsList.length === 0) {
      const frSec = parseFloat(cfg.fire_rate_seconds || cfg.fire_rate || 2.4);
      const frMs = parseInt(cfg.fire_rate_ms) || (cfg.fire_interval_ms ? parseInt(cfg.fire_interval_ms) : Math.round(frSec * 1000));
      const frTimes = parseFloat(cfg.fire_rate_times_per_sec) || parseFloat((1000 / Math.max(20, frMs)).toFixed(3));
      enemyWeaponsList = [{
        name: cfg.weapon_name || 'Plasma Pulse',
        type: (cfg.weapon_name && (cfg.weapon_name.toLowerCase().includes('missile') || cfg.weapon_name.toLowerCase().includes('torpedo'))) ? 'missile' : 'beam',
        mount: 'dual_wingtip',
        fire_rate_times_per_sec: frTimes,
        fire_interval_ms: frMs,
        fire_rate_seconds: frSec,
        damage: weaponDmg,
        speed: weaponSpeed,
        color: weaponColor,
        is_enabled: 1
      }];
    }

    // Attach individual nextShotTime per weapon with slight random jitter for realistic stagger
    const instantiatedWeapons = enemyWeaponsList.map((w, wIdx) => {
      const wMs = parseInt(w.fire_interval_ms || w.fire_rate_ms) || Math.round(parseFloat(w.fire_rate_seconds || 2.0) * 1000);
      return {
        ...w,
        fire_interval_ms: wMs,
        nextShotTime: performance.now() + 800 + (wIdx * 350) + Math.random() * Math.min(1500, wMs)
      };
    });

    const enemyObj = {
      mesh,
      config: cfg,
      swarmId,
      swarmIndex: idx,
      swarmCount,
      waveNumber: waveNum,
      spawnSide,
      spawnBehindPlayer,
      combatDir: waveCombatDir.clone(),
      combatRight: waveCombatRight.clone(),
      spawnPos: new THREE.Vector3(spawnX, spawnY, spawnZ),
      baseScale,
      speed,
      targetStopDist,
      targetScatterX,
      targetScatterY,
      currentHits: hits,
      maxHits: hits,
      currentShieldHits: shieldHits,
      maxShieldHits: shieldHits,
      hasShield: shieldHits > 0,
      weaponDmg,
      weaponSpeed,
      weaponColor,
      fireRate,
      weapons: instantiatedWeapons,
      nextShotTime: performance.now() + 1200 + Math.random() * 2200,
      evaFreqX: 1.6 + Math.random() * 1.8,
      evaFreqY: 1.4 + Math.random() * 1.8,
      evaFreqZ: 1.0 + Math.random() * 1.4,
      evaAmpX: 3.2 + Math.random() * 3.2,
      evaAmpY: 2.5 + Math.random() * 2.8,
      evaAmpZ: 1.8 + Math.random() * 2.2,
      evaPhaseX: Math.random() * Math.PI * 2,
      evaPhaseY: Math.random() * Math.PI * 2,
      evaPhaseZ: Math.random() * Math.PI * 2,
      jukeVelocity: new THREE.Vector3(0, 0, 0),
      nextJukeTime: performance.now() + 800 + Math.random() * 1600,
      jukeEndTime: 0,
      scatterRetargetTime: performance.now() + 4500 + Math.random() * 4500,
      phase: 'RUSH_OUT',
      stoppedTime: 0,
      rotSpeedX: (Math.random() - 0.5) * 1.2,
      rotSpeedY: (Math.random() - 0.5) * 1.5,
      fromPool,
      isActive: true
    };

    mesh.userData.currentHits = hits;
    mesh.userData.maxHits = hits;
    mesh.userData.currentShieldHits = shieldHits;
    mesh.userData.maxShieldHits = shieldHits;
    if (!isNoShieldDecalsStage && shieldHits > 0) {
      ensureEnemyShieldDecals(mesh);
      syncEnemyShieldDecals(mesh, shieldHits, shieldHits);
    } else if (mesh.userData && mesh.userData.shieldDecalsController) {
      syncEnemyShieldDecals(mesh, 0, 0);
    }

    if (!fromPool && scene && mesh.parent !== scene) {
      scene.add(mesh);
    }
    enableEnemySmoothMotion(enemyObj, enemyObj.spawnPos, null, 0.12);
    active3DEnemies.push(enemyObj);
    enhanceEnemySunlightReflectance(enemyObj);
    spawnedList.push(enemyObj);
  }

    const waveToastLabel = (waveConfig && waveConfig.isReinforcement)
      ? 'REINFORCEMENT WAVE'
      : `WAVE ${waveNum}/${state.totalWaves}`;
    const isMobileToastProfile = isMobileBalanceProfile();
    const rawWaveShieldDisplay = (Number(currentActiveStage) === 1 || Number(currentActiveStage) === 2)
      ? 0
      : Math.max(0, parseInt(waveConfig && waveConfig.enemy_shield_hits !== undefined ? waveConfig.enemy_shield_hits : 0, 10) || 0);
    const waveShieldDisplay = isMobileToastProfile ? Math.min(1, rawWaveShieldDisplay) : rawWaveShieldDisplay;
    const waveHitsDisplay = isMobileToastProfile
      ? 1
      : ((Number(currentActiveStage) === 2)
          ? 2
          : Math.max(1, parseInt(waveConfig && waveConfig.enemy_hits_to_destroy !== undefined ? waveConfig.enemy_hits_to_destroy : 1, 10) || 1));
    const waveDefenseTag = (waveConfig && (waveConfig.enemy_shield_hits !== undefined || waveConfig.enemy_hits_to_destroy !== undefined))
      ? ` [SHIELD ${waveShieldDisplay} | ${waveHitsDisplay} HIT${waveHitsDisplay === 1 ? '' : 'S'}]`
      : '';
    if (spawnBehindPlayer) {
      showToast(`⚠️ REAR AMBUSH! ${waveToastLabel}: ${swarmCount} HOSTILE${swarmCount === 1 ? '' : 'S'} BEHIND YOU — ROTATE 180° TO ENGAGE!${waveDefenseTag}`);
      if (audioMgr && typeof audioMgr.playObjectiveTone === 'function') {
        try { audioMgr.playObjectiveTone('target_lock'); } catch (_) {}
      }
    } else if (isStage6Wave4Front) {
      showToast(`⚠️ ${waveToastLabel} (FRONT): ${swarmCount} HOSTILE${swarmCount === 1 ? '' : 'S'} IN FRONT — WATCH YOUR SIX!${waveDefenseTag}`);
    } else {
      showToast(`⚠️ ${waveToastLabel}: ${swarmCount} HOSTILES ENGAGED!${waveDefenseTag}`);
    }
    console.log(`[Wormhole XR Engine] Pulled Wave ${waveNum}/${state.totalWaves} (${swarmCount} enemies, side=${spawnSide}) from pool. Active enemies: ${active3DEnemies.length}`);
    if (typeof renderStageObjectivesUI === 'function') {
      renderStageObjectivesUI();
    } else if (typeof evaluateWarpReadiness === 'function') {
      evaluateWarpReadiness();
    }
    if (typeof week5Formations !== 'undefined' && week5Formations && spawnedList.length > 0) {
      week5Formations.assignFormationToSquad(spawnedList, (waveConfig && waveConfig.formationId) || null);
    }
    return spawnedList;
  } finally {
    state.waveSpawnInProgress = false;
  }
}

function spawnEnemySwarmFromWormhole(forcedCount = null) {
  return spawnEnemyWaveFromPool(forcedCount);
}

function spawnEnemyFromWormhole() {
  if (!state.hasStarted || state.isPaused || state.isGameOver) return;
  const activeCount = Array.isArray(active3DEnemies)
    ? active3DEnemies.filter((e) => e && e.mesh && e.mesh.visible && !e.isDestroyed).length
    : 0;
  if (activeCount >= 20) return;
  spawnEnemySwarmFromWormhole();
  // Enforce hard <= 20 simultaneous enemies/characters cap on screen
  if (Array.isArray(active3DEnemies) && active3DEnemies.length > 20) {
    while (active3DEnemies.length > 20) {
      const extra = active3DEnemies.pop();
      if (extra) {
        extra.isActive = false;
        extra.isDestroyed = true;
        disableEnemySmoothMotion(extra);
        if (extra.mesh) {
          extra.mesh.userData = extra.mesh.userData || {};
          extra.mesh.userData.inPool = true;
          extra.mesh.userData.isActive = false;
          extra.mesh.userData.movementActive = false;
          extra.mesh.userData.physicsActive = false;
          extra.mesh.userData.weaponsActive = false;
          extra.mesh.visible = false;
          extra.mesh.position.set(0, -10000, 0);
        }
      }
    }
  }
}

function enforceEnemyMinDistanceToPlayer(pos, playerPos, minDistUnits, combatDir = null) {
  const dirX = (combatDir && Number.isFinite(combatDir.x)) ? combatDir.x : 0;
  const dirZ = (combatDir && Number.isFinite(combatDir.z)) ? combatDir.z : -1;
  const dirLen = Math.hypot(dirX, dirZ) || 1.0;
  const cX = dirX / dirLen;
  const cZ = dirZ / dirLen;

  let rx = pos.x - playerPos.x;
  const ry = pos.y - playerPos.y;
  let rz = pos.z - playerPos.z;
  // Keep enemy on its assigned combat hemisphere (front: -Z, behind: +Z / -playerFwd)
  const forwardProj = rx * cX + rz * cZ;
  if (forwardProj < 2.0) {
    const pushAmt = 2.0 - forwardProj;
    rx += cX * pushAmt;
    rz += cZ * pushAmt;
    pos.x = playerPos.x + rx;
    pos.z = playerPos.z + rz;
  }
  const dist = Math.hypot(rx, ry, rz);
  if (dist < minDistUnits) {
    if (dist > 1e-4) {
      const scale = minDistUnits / dist;
      pos.set(playerPos.x + rx * scale, playerPos.y + ry * scale, playerPos.z + rz * scale);
    } else {
      pos.set(playerPos.x + cX * minDistUnits, playerPos.y, playerPos.z + cZ * minDistUnits);
    }
  }
}

function applyDefaultEnemyProximityAvoidance(e, delta, activeEnemies, enemyIndex, playerPos, rushMode, baseMinSep = 6.0, scaleMult = 3.2) {
  if (!Array.isArray(activeEnemies) || activeEnemies.length <= 1) return;
  const pos = e.mesh.position;
  const curScaleX = (e.mesh.scale && typeof e.mesh.scale.x === 'number') ? e.mesh.scale.x : 1.0;
  const rx = pos.x - playerPos.x;
  const ry = pos.y - playerPos.y;
  const rz = pos.z - playerPos.z;
  const rLen = Math.hypot(rx, ry, rz) || 1.0;
  const rhx = rx / rLen;
  const rhy = ry / rLen;
  const rhz = rz / rLen;

  for (let j = 0; j < activeEnemies.length; j++) {
    if (j === enemyIndex) continue;
    const other = activeEnemies[j];
    if (!other || other === e || !other.mesh || other.isActive === false) continue;
    const oud = other.mesh.userData;
    if (oud && (oud.inPool || oud.isActive === false)) continue;

    const op = other.mesh.position;
    const sdx = pos.x - op.x;
    const sdy = pos.y - op.y;
    const sdz = pos.z - op.z;
    const otherScale = (other.mesh.scale && typeof other.mesh.scale.x === 'number') ? other.mesh.scale.x : 1.0;
    const minSafeSep = Math.max(baseMinSep, (curScaleX + otherScale) * scaleMult);
    const detectRadius = minSafeSep * 1.65;
    const sepDistSq = sdx * sdx + sdy * sdy + sdz * sdz;
    if (sepDistSq >= detectRadius * detectRadius) continue;

    let nx, ny, nz, sepDist;
    if (sepDistSq > 1e-8) {
      sepDist = Math.sqrt(sepDistSq);
      nx = sdx / sepDist;
      ny = sdy / sepDist;
      nz = sdz / sepDist;
    } else {
      sepDist = 0;
      const tieAngle = ((enemyIndex >= 0 ? enemyIndex : j) + 1) * 2.3999632;
      nx = Math.cos(tieAngle);
      ny = Math.sin(tieAngle);
      nz = 0;
    }

    let pushMag = 0;
    if (sepDist < minSafeSep) {
      const overlap = minSafeSep - sepDist;
      pushMag = Math.max(overlap * 0.72, 36.0 * delta);
    } else {
      const proxT = (detectRadius - sepDist) / Math.max(1e-4, detectRadius - minSafeSep);
      pushMag = proxT * proxT * 26.0 * delta;
    }

    if (rushMode) {
      const xyLen = Math.hypot(nx, ny);
      if (xyLen > 0.15) {
        pos.x += (nx / xyLen) * pushMag;
        pos.y += (ny / xyLen) * pushMag;
      } else {
        const veerAngle = ((enemyIndex >= 0 ? enemyIndex : j) + 1) * 2.3999632;
        pos.x += Math.cos(veerAngle) * pushMag;
        pos.y += Math.sin(veerAngle) * pushMag;
      }
    } else {
      // Project separation push tangentially along the combat shell around player so avoidance never pushes enemies closer to player
      const radialDot = nx * rhx + ny * rhy + nz * rhz;
      let tx = nx - rhx * radialDot;
      let ty = ny - rhy * radialDot;
      let tz = nz - rhz * radialDot;
      let tLen = Math.hypot(tx, ty, tz);
      if (tLen < 0.15) {
        const veerAngle = ((enemyIndex >= 0 ? enemyIndex : j) + 1) * 2.3999632;
        tx = Math.cos(veerAngle);
        ty = Math.sin(veerAngle);
        tz = 0;
        tLen = 1.0;
      }
      const invT = pushMag / tLen;
      pos.x += tx * invT;
      pos.y += ty * invT;
      pos.z += tz * invT;
    }
  }
}

function defaultEnemyMovement(e, delta, context) {
  // Movement & smooth physics logic inactive if in pool or flagged inactive
  if (!isEnemySmoothMotionActive(e)) return false;
  const safeDt = (Number.isFinite(delta) && delta > 0) ? Math.min(delta, 0.1) : 0;
  const sm = beginEnemySmoothFrame(e, safeDt);
  if (!sm) return false;
  const now = (context && context.now) || performance.now();
  const playerPos = (context && context.playerPos) || { x: 0, y: 0, z: 0 };
  const laserBolts = (context && context.laserBolts) || [];
  const activeEnemies = (context && context.activeEnemies) || [];
  const enemyIndex = (context && context.enemyIndex !== undefined) ? context.enemyIndex : -1;

  // Exact distance definitions: at 420 KM per Three.js unit
  const dist10k = WEAPON_MAX_RANGE_UNITS; // 10,000 KM (~23.8095 units)
  const dist5k = 5000 / KM_PER_WORLD_UNIT; // 5,000 KM (~11.9048 units)
  const rawCdx = (e.combatDir && Number.isFinite(e.combatDir.x)) ? e.combatDir.x : 0;
  const rawCdz = (e.combatDir && Number.isFinite(e.combatDir.z)) ? e.combatDir.z : (e.spawnBehindPlayer ? 1 : -1);
  const cLen = Math.hypot(rawCdx, rawCdz) || 1.0;
  const cDirX = rawCdx / cLen;
  const cDirZ = rawCdz / cLen;
  const cRightX = -cDirZ;
  const cRightZ = cDirX;
  const combatDirVec = { x: cDirX, y: 0, z: cDirZ };
  const baseFacingYaw = Math.atan2(-cDirX, -cDirZ);
  const baseScale = e.baseScale || 1.3;
  const forwardTilt10Deg = ENEMY_FORWARD_TILT_10DEG_RAD; // Exact 10 deg forward dive tilt

  // Ensure custom 3D model asset maintains its front-facing orientation
  if (e.mesh.userData && e.mesh.userData.loadedAsset) {
    const asset = e.mesh.userData.loadedAsset;
    const targetRotY = (asset.userData && typeof asset.userData.targetRotY === 'number')
      ? asset.userData.targetRotY
      : getCustomModelRotationY((e.config && e.config.model_3d_url) || e.model_3d_url || (e.mesh.userData && e.mesh.userData.modelUrl) || (e.config && e.config.id) || e.id || e.enemy_id);
    if (Math.abs(asset.rotation.y - targetRotY) > 0.001) {
      asset.rotation.y = targetRotY;
    }
  }

  // Initialize tactical maneuver state machine
  if (!e.maneuverState) {
    e.maneuverState = (e.phase === 'RUSH_OUT') ? 'RUSH_OUT' : 'CRUISE_10K';
    e.forwardTiltProgress = 0.0;
    e.levelPitchProgress = 1.0;
    e.isLevel = true;
    e.hasFiredThisLevel = false;
    e.nextLevelTime = now + 1500 + Math.random() * 3500;
    e.nextDive5kTime = now + 2800 + Math.random() * 5200;
  }

  if (e.phase === 'RUSH_OUT' || e.maneuverState === 'RUSH_OUT') {
    const preDist = e.mesh.position.distanceTo(playerPos);
    const brakeT = THREE.MathUtils.clamp((preDist - dist10k) / 8.0, 0.25, 1.0);
    const desiredRushSpeed = (e.speed || 45) * brakeT;
    sm.rushSpeed = dampValue(sm.rushSpeed || desiredRushSpeed, desiredRushSpeed, 5.5, safeDt);
    const rushStep = sm.rushSpeed * safeDt;
    e.mesh.position.x -= cDirX * rushStep;
    e.mesh.position.z -= cDirZ * rushStep;

    const rushTargetLat = (e.targetScatterX || 0) * 0.25;
    const rushTargetY = playerPos.y + (e.targetScatterY || 0) * 0.25;
    const curLat = (e.mesh.position.x - playerPos.x) * cRightX + (e.mesh.position.z - playerPos.z) * cRightZ;
    const nextLat = dampValue(curLat, rushTargetLat, 0.75, safeDt);
    const latDelta = nextLat - curLat;
    e.mesh.position.x += cRightX * latDelta;
    e.mesh.position.z += cRightZ * latDelta;
    e.mesh.position.y = dampValue(e.mesh.position.y, rushTargetY, 0.75, safeDt);

    const spawnProj = e.spawnPos
      ? ((e.spawnPos.x - playerPos.x) * cDirX + (e.spawnPos.z - playerPos.z) * cDirZ)
      : (playerPos.z + 6.5);
    const curProj = (e.mesh.position.x - playerPos.x) * cDirX + (e.mesh.position.z - playerPos.z) * cDirZ;
    const totalDist = Math.max(10, spawnProj - dist10k);
    const distTraveled = spawnProj - curProj;
    const rushProgress = THREE.MathUtils.clamp(distTraveled / totalDist, 0.0, 1.0);
    const curScale = THREE.MathUtils.lerp(0.12, baseScale, rushProgress);
    dampEnemyScale(e.mesh, sm, curScale, safeDt, 7.5);

    applySmoothProximityAvoidance(e, sm, safeDt, activeEnemies, enemyIndex, playerPos, {
      rushMode: true,
      defaultScale: baseScale,
      baseMinSep: 6.0,
      scaleMult: 3.2
    });

    const preClampRushDist = e.mesh.position.distanceTo(playerPos);
    const postAvoidProj = (e.mesh.position.x - playerPos.x) * cDirX + (e.mesh.position.z - playerPos.z) * cDirZ;
    if (preClampRushDist <= dist10k + 0.25 || postAvoidProj <= 2.0) {
      enforceSmoothRadialBounds(e.mesh.position, playerPos, dist10k, 0, safeDt, combatDirVec);
      e.phase = 'SCATTER_AND_EVADE';
      e.maneuverState = 'CRUISE_10K';
      e.stoppedTime = now;
      e.forwardTiltProgress = 0.0;
      e.levelPitchProgress = 1.0;
      e.isLevel = true;
      e.nextLevelTime = now + 1500 + Math.random() * 3000;
      e.nextDive5kTime = now + 2800 + Math.random() * 5200;
    }

    const rToPx = playerPos.x - e.mesh.position.x;
    const rToPy = playerPos.y - e.mesh.position.y;
    const rToPz = playerPos.z - e.mesh.position.z;
    const rushLocalRight = rToPx * cRightX + rToPz * cRightZ;
    const rushLocalDepth = Math.max(5.0, rToPx * (-cDirX) + rToPz * (-cDirZ));
    const rushLookYaw = baseFacingYaw + THREE.MathUtils.clamp(Math.atan2(rushLocalRight, rushLocalDepth), -0.35, 0.35);
    const rushLookPitch = THREE.MathUtils.clamp(-Math.atan2(rToPy, rushLocalDepth), -0.20, 0.20);
    finalizeSmoothEnemyOrientation(e, sm, safeDt, {
      combatDir: combatDirVec,
      lookYaw: rushLookYaw,
      lookPitch: rushLookPitch,
      dynWeight: 0.35,
      turnSpeed: 6.5
    });

    const postRushDist = e.mesh.position.distanceTo(playerPos);
    e.distanceToPlayerUnits = postRushDist;
    e.distanceToPlayerKm = postRushDist * KM_PER_WORLD_UNIT;
    e.inWeaponRange = postRushDist <= (dist10k + WEAPON_RANGE_EPSILON_UNITS);
    return true;
  }

  // --- Dynamic Smooth Evasive Maneuvers & Screen Scatter Targeting ---
  const grid = (context && context.snapGrid) || (typeof window !== 'undefined' && window.snapGrid);
  const cols = (grid && grid.cols) ? grid.cols : 15;
  const rows = (grid && grid.rows) ? grid.rows : 7;
  const cellW = 48.8 / cols;
  const cellH = 27.5 / rows;

  if (now > (e.scatterRetargetTime || 0)) {
    e.scatterRetargetTime = now + 3500 + Math.random() * 4000;
    const maxCol = Math.max(2, Math.floor(cols / 2) - 1);
    const maxRow = Math.max(1, Math.floor(rows / 2) - 1);
    const signX = Math.random() > 0.5 ? 1 : -1;
    const colSlot = signX * (1 + Math.floor(Math.random() * maxCol));
    const rowSlot = Math.floor((Math.random() * 2 - 1) * maxRow);
    e.targetScatterX = colSlot * cellW;
    e.targetScatterY = rowSlot * cellH;
  }

  const rawScatterX = e.targetScatterX || 0;
  const rawScatterY = e.targetScatterY || 0;
  const scatterDirLen = Math.hypot(rawScatterX, rawScatterY, dist10k) || dist10k;
  const shellRadius10k = dist10k;
  const isAt5kPhase = (
    e.maneuverState === 'ADVANCE_5K' ||
    e.maneuverState === 'LEVELING_OFF_5K' ||
    e.maneuverState === 'LEVEL_FIRING_5K' ||
    e.maneuverState === 'HOLD_5K'
  );
  // Short 0.25s elastic pursuit lag behind player flight so enemies trail briefly when player moves,
  // then smoothly catch up to combat distance and continue attacking
  const pursuitLagRate = 4.0; // tau = 0.25s
  if (!sm.pursuitAnchor) {
    sm.pursuitAnchor = playerPos.clone();
  } else {
    const lagAlpha = 1.0 - Math.exp(-pursuitLagRate * safeDt);
    sm.pursuitAnchor.lerp(playerPos, lagAlpha);
  }
  const anchorPos = sm.pursuitAnchor;

  const activeShellRadius = isAt5kPhase ? dist5k : shellRadius10k;
  const rawTargetLat = (rawScatterX / scatterDirLen) * activeShellRadius;
  const rawTargetY = anchorPos.y + (rawScatterY / scatterDirLen) * activeShellRadius;
  const targetDepth10k = (dist10k / scatterDirLen) * shellRadius10k;
  const targetDepth5k = (dist10k / scatterDirLen) * dist5k;
  const curRelX = e.mesh.position.x - anchorPos.x;
  const curRelZ = e.mesh.position.z - anchorPos.z;
  const curLatOffset = curRelX * cRightX + curRelZ * cRightZ;
  let curDepthOffset = curRelX * cDirX + curRelZ * cDirZ;

  if (!sm.targetInitialized) {
    sm.smoothTargetLat = curLatOffset;
    sm.smoothTargetY = e.mesh.position.y;
    sm.smoothTargetDepth = curDepthOffset;
    sm.targetInitialized = true;
  } else {
    sm.smoothTargetLat = dampValue(sm.smoothTargetLat, rawTargetLat, 3.0, safeDt);
    sm.smoothTargetY = dampValue(sm.smoothTargetY, rawTargetY, 3.0, safeDt);
  }

  // Multi-frequency sinusoidal evasive weaves + damped juke impulses
  const t = (now - (e.stoppedTime || now)) * 0.001;
  const evaVx = Math.sin(t * (e.evaFreqX || 1.8) + (e.evaPhaseX || 0)) * (e.evaAmpX || 3.0);
  const evaVy = Math.cos(t * (e.evaFreqY || 1.6) + (e.evaPhaseY || 0)) * (e.evaAmpY || 2.4);

  updateSmoothJukeVelocity(e, sm, safeDt, now, false, 28.0, 20.0);

  const nextLatOffset = dampValue(curLatOffset, sm.smoothTargetLat, 2.3, safeDt) + (evaVx + sm.jukeVx) * safeDt;
  e.mesh.position.y = dampValue(e.mesh.position.y, sm.smoothTargetY, 2.3, safeDt) + (evaVy + sm.jukeVy) * safeDt;
  e.mesh.position.x = anchorPos.x + cDirX * curDepthOffset + cRightX * nextLatOffset;
  e.mesh.position.z = anchorPos.z + cDirZ * curDepthOffset + cRightZ * nextLatOffset;

  // Damped reactive dodging of incoming player laser fire (zero allocations)
  updateSmoothLaserDodge(e, sm, safeDt, laserBolts, 7.2, 18.0, combatDirVec);

  const syncDepthToMesh = (newDepth) => {
    const latNow = (e.mesh.position.x - anchorPos.x) * cRightX + (e.mesh.position.z - anchorPos.z) * cRightZ;
    curDepthOffset = newDepth;
    e.mesh.position.x = anchorPos.x + cDirX * newDepth + cRightX * latNow;
    e.mesh.position.z = anchorPos.z + cDirZ * newDepth + cRightZ * latNow;
  };
  curDepthOffset = (e.mesh.position.x - anchorPos.x) * cDirX + (e.mesh.position.z - anchorPos.z) * cDirZ;

  let desiredScale = baseScale;

  // --- Tactical State Machine: Smooth 10k <-> 5k dive & firing ---
  switch (e.maneuverState) {
    case 'CRUISE_10K': {
      sm.smoothTargetDepth = dampValue(sm.smoothTargetDepth, targetDepth10k, 4.0, safeDt);
      syncDepthToMesh(dampValue(curDepthOffset, sm.smoothTargetDepth, 3.4, safeDt));
      e.forwardTiltProgress = dampValue(e.forwardTiltProgress || 0.0, 0.0, 4.5, safeDt);
      e.levelPitchProgress = 1.0 - e.forwardTiltProgress;
      e.isLevel = e.forwardTiltProgress <= 0.05;
      desiredScale = baseScale;

      if (now >= (e.nextDive5kTime || 0)) {
        if (Math.random() < 0.55) {
          e.maneuverState = 'TILTING_FORWARD';
          e.hasFiredThisLevel = false;
        } else {
          e.nextDive5kTime = now + 2200 + Math.random() * 3500;
        }
      } else if (now >= (e.nextLevelTime || 0)) {
        e.maneuverState = 'LEVEL_FIRING';
        e.levelFireEndTime = now + 600;
        e.hasFiredThisLevel = false;
      }
      break;
    }

    case 'LEVELING_OFF':
    case 'LEVEL_FIRING': {
      sm.smoothTargetDepth = dampValue(sm.smoothTargetDepth, targetDepth10k, 4.0, safeDt);
      syncDepthToMesh(dampValue(curDepthOffset, sm.smoothTargetDepth, 3.4, safeDt));
      e.forwardTiltProgress = dampValue(e.forwardTiltProgress || 0.0, 0.0, 5.5, safeDt);
      e.levelPitchProgress = 1.0 - e.forwardTiltProgress;
      e.isLevel = true;
      desiredScale = baseScale;

      if (!e.hasFiredThisLevel) {
        e.hasFiredThisLevel = true;
        if (typeof activeEnemyWeaponHandler === 'function') {
          try { activeEnemyWeaponHandler(e, context); } catch (err) {}
        } else {
          fireEnemyWeaponBolt(e);
        }
      }
      if (now >= (e.levelFireEndTime || 0)) {
        e.maneuverState = 'CRUISE_10K';
        e.nextLevelTime = now + 2200 + Math.random() * 3500;
      }
      break;
    }

    case 'TILTING_FORWARD': {
      sm.smoothTargetDepth = dampValue(sm.smoothTargetDepth, targetDepth10k, 4.0, safeDt);
      syncDepthToMesh(dampValue(curDepthOffset, sm.smoothTargetDepth, 3.4, safeDt));
      e.forwardTiltProgress = dampValue(e.forwardTiltProgress || 0.0, 1.0, 5.2, safeDt);
      e.levelPitchProgress = 1.0 - e.forwardTiltProgress;
      e.isLevel = false;
      desiredScale = baseScale;

      if (e.forwardTiltProgress >= 0.94) {
        e.forwardTiltProgress = 1.0;
        e.levelPitchProgress = 0.0;
        e.maneuverState = 'ADVANCE_5K';
      }
      break;
    }

    case 'ADVANCE_5K': {
      e.forwardTiltProgress = dampValue(e.forwardTiltProgress || 1.0, 1.0, 6.0, safeDt);
      e.levelPitchProgress = 1.0 - e.forwardTiltProgress;
      e.isLevel = false;
      sm.smoothTargetDepth = dampValue(sm.smoothTargetDepth, targetDepth5k, 4.2, safeDt);
      syncDepthToMesh(dampValue(curDepthOffset, sm.smoothTargetDepth, 3.5, safeDt));

      const dSpan5k = Math.max(0.5, targetDepth10k - targetDepth5k);
      const advanceProgress = THREE.MathUtils.clamp((targetDepth10k - curDepthOffset) / dSpan5k, 0.0, 1.0);
      desiredScale = baseScale * (1.0 + 0.02 * advanceProgress);

      const curDist5kCheck = e.mesh.position.distanceTo(playerPos);
      if (curDist5kCheck <= dist5k + 0.22 || Math.abs(targetDepth5k - curDepthOffset) < 0.22) {
        e.maneuverState = 'LEVELING_OFF_5K';
        e.hasFiredThisLevel = false;
      }
      break;
    }

    case 'LEVELING_OFF_5K': {
      sm.smoothTargetDepth = dampValue(sm.smoothTargetDepth, targetDepth5k, 4.2, safeDt);
      syncDepthToMesh(dampValue(curDepthOffset, sm.smoothTargetDepth, 3.6, safeDt));
      e.forwardTiltProgress = dampValue(e.forwardTiltProgress || 1.0, 0.0, 5.5, safeDt);
      e.levelPitchProgress = 1.0 - e.forwardTiltProgress;
      desiredScale = baseScale * 1.02;

      if (e.forwardTiltProgress <= 0.06) {
        e.forwardTiltProgress = 0.0;
        e.levelPitchProgress = 1.0;
        e.isLevel = true;
        e.maneuverState = 'HOLD_5K';
        e.hold5kEndTime = now + ENEMY_HOLD_5K_DURATION_MS;
      }
      break;
    }

    case 'LEVEL_FIRING_5K':
    case 'HOLD_5K': {
      e.forwardTiltProgress = dampValue(e.forwardTiltProgress || 0.0, 0.0, 6.0, safeDt);
      e.levelPitchProgress = 1.0 - e.forwardTiltProgress;
      e.isLevel = true;
      sm.smoothTargetDepth = dampValue(sm.smoothTargetDepth, targetDepth5k, 4.2, safeDt);
      syncDepthToMesh(dampValue(curDepthOffset, sm.smoothTargetDepth, 3.6, safeDt));
      desiredScale = baseScale * 1.02;

      if (now >= (e.hold5kEndTime || 0)) {
        e.maneuverState = 'RETREAT_10K';
      }
      break;
    }

    case 'RETREAT_10K': {
      e.forwardTiltProgress = dampValue(e.forwardTiltProgress || 0.0, 0.0, 6.0, safeDt);
      e.levelPitchProgress = 1.0 - e.forwardTiltProgress;
      e.isLevel = true;
      sm.smoothTargetDepth = dampValue(sm.smoothTargetDepth, targetDepth10k, 3.6, safeDt);
      syncDepthToMesh(dampValue(curDepthOffset, sm.smoothTargetDepth, 3.0, safeDt));

      const dSpanRetreat = Math.max(0.5, targetDepth10k - targetDepth5k);
      const retreatProgress = THREE.MathUtils.clamp((curDepthOffset - targetDepth5k) / dSpanRetreat, 0.0, 1.0);
      desiredScale = baseScale * (1.02 - 0.02 * retreatProgress);

      const curRetreatDist = e.mesh.position.distanceTo(playerPos);
      if (curRetreatDist >= dist10k - 0.22 || Math.abs(targetDepth10k - curDepthOffset) < 0.22) {
        e.maneuverState = 'CRUISE_10K';
        e.nextDive5kTime = now + 3500 + Math.random() * 6000;
        e.nextLevelTime = now + 1800 + Math.random() * 3200;
      }
      break;
    }

    default: {
      e.maneuverState = 'CRUISE_10K';
      e.forwardTiltProgress = 0.0;
      e.levelPitchProgress = 1.0;
      e.isLevel = true;
      break;
    }
  }

  dampEnemyScale(e.mesh, sm, desiredScale, safeDt, 7.0);

  // Velocity-damped inter-enemy tangential separation
  applySmoothProximityAvoidance(e, sm, safeDt, activeEnemies, enemyIndex, playerPos, {
    rushMode: false,
    defaultScale: baseScale,
    baseMinSep: 6.0,
    scaleMult: 3.2
  });

  // Smooth radial standoff enforcement (10,000 KM normal, 5,000 KM during dive)
  const isDiveInwardAllowed = (
    e.maneuverState === 'ADVANCE_5K' ||
    e.maneuverState === 'LEVELING_OFF_5K' ||
    e.maneuverState === 'LEVEL_FIRING_5K' ||
    e.maneuverState === 'HOLD_5K' ||
    e.maneuverState === 'RETREAT_10K'
  );
  enforceSmoothRadialBounds(e.mesh.position, playerPos, isDiveInwardAllowed ? dist5k : dist10k, 0, safeDt, combatDirVec);

  // Smooth quaternion slerp orientation (no Euler grid snapping)
  const toPx = playerPos.x - e.mesh.position.x;
  const toPy = playerPos.y - e.mesh.position.y;
  const toPz = playerPos.z - e.mesh.position.z;
  const localRight = toPx * cRightX + toPz * cRightZ;
  const localDepth = Math.max(5.0, toPx * (-cDirX) + toPz * (-cDirZ));
  const lookYaw = baseFacingYaw + THREE.MathUtils.clamp(Math.atan2(localRight, localDepth), -0.45, 0.45);
  const lookPitch = THREE.MathUtils.clamp(-Math.atan2(toPy, localDepth), -0.28, 0.28);
  const isLeveledAt5k = (e.maneuverState === 'HOLD_5K' || e.maneuverState === 'LEVEL_FIRING_5K');

  finalizeSmoothEnemyOrientation(e, sm, safeDt, {
    combatDir: combatDirVec,
    lookYaw,
    lookPitch,
    forwardTilt: forwardTilt10Deg * (e.forwardTiltProgress || 0.0),
    dynWeight: isLeveledAt5k ? 0.15 : 1.0,
    suppressLookPitch: isLeveledAt5k,
    turnSpeed: 7.5
  });

  const finalDistToPlayer = e.mesh.position.distanceTo(playerPos);
  e.distanceToPlayerUnits = finalDistToPlayer;
  e.distanceToPlayerKm = finalDistToPlayer * KM_PER_WORLD_UNIT;
  e.inWeaponRange = finalDistToPlayer <= (dist10k + WEAPON_RANGE_EPSILON_UNITS);

  return true;
}

function updateEnemiesCombat(delta) {
  if (!state.hasStarted || state.isPaused || state.isGameOver) return;
  const now = performance.now();
  const playerPos = (state.isXR && cameraRig) ? cameraRig.position : state.position;

  // 1. Stage Wave Progression:
  // Controlled by active stage .js file (controls how many waves, enemy count per wave, and how often wave happens)
  const api = getEngineApi();
  if (typeof activeStageWaveHandler === 'function') {
    try {
      activeStageWaveHandler(api, { now, delta, activeEnemies: active3DEnemies });
    } catch (waveErr) {
      console.warn('[StageWaveHandler Error]', waveErr);
    }
  }

  // Built-in wave progression guarantee (ensures all 10 randomized waves and any missing required kills spawn)
  if (!Array.isArray(state.stageWaves) || state.stageWaves.length !== STAGE_TOTAL_WAVES) {
    regenerateStageWavesForPlay(currentActiveStage);
  }
  state.totalWaves = STAGE_TOTAL_WAVES;
  const defaultWaveIntervalSec = state.waveIntervalSeconds || 4;
  const liveActiveEnemies = active3DEnemies.filter(e =>
    e && e.isActive !== false && e.mesh &&
    !(e.mesh.userData && e.mesh.userData.inPool) &&
    !(e.mesh.userData && e.mesh.userData.isActive === false)
  );
  if (state.currentWave === 0 && liveActiveEnemies.length === 0 && state.hasStarted && !state.isGameOver && !state.isPaused) {
    const wave1Cfg = (state.stageWaves && state.stageWaves[0]) || generateRandomStageWaves(currentActiveStage)[0];
    spawnEnemyWaveFromPool(wave1Cfg.enemy_count, wave1Cfg);
  } else if (state.currentWave >= 1 && state.currentWave < state.totalWaves) {
    const waveElapsed = now - state.waveStartTime;
    const nextWaveNum = state.currentWave + 1;
    const nextWaveCfg = (state.stageWaves && (state.stageWaves.find(w => Number(w.wave_number) === nextWaveNum) || state.stageWaves[nextWaveNum - 1]))
      || { wave_number: nextWaveNum, enemy_count: (nextWaveNum === STAGE_TOTAL_WAVES) ? FINAL_WAVE_ENEMY_COUNT : rollRandomIntInclusive(WAVE_ENEMY_COUNT_MIN, WAVE_ENEMY_COUNT_MAX), interval_seconds: (Number(currentActiveStage) === 6 && nextWaveNum === 5) ? STAGE6_REAR_AMBUSH_INTERVAL_SEC : rollRandomIntInclusive(WAVE_INTERVAL_MIN_SEC, WAVE_INTERVAL_MAX_SEC) };
    const isStage6Wave5 = (Number(currentActiveStage) === 6 && nextWaveNum === 5);
    const nextIntervalSec = isStage6Wave5
      ? STAGE6_REAR_AMBUSH_INTERVAL_SEC
      : ((nextWaveCfg.interval_seconds !== undefined && Number(nextWaveCfg.interval_seconds) > 0)
          ? Math.max(WAVE_INTERVAL_MIN_SEC, Math.min(WAVE_INTERVAL_MAX_SEC, Number(nextWaveCfg.interval_seconds)))
          : defaultWaveIntervalSec);
    const waveIntervalMs = Math.max(WAVE_INTERVAL_MIN_SEC * 1000, nextIntervalSec * 1000);
    if (waveElapsed >= waveIntervalMs) {
      spawnEnemyWaveFromPool(nextWaveCfg.enemy_count, nextWaveCfg);
    }
  } else if (state.currentWave >= state.totalWaves && state.stageRequiredKills > 0 && state.stageKills + liveActiveEnemies.length < state.stageRequiredKills) {
    const waveElapsed = now - state.waveStartTime;
    const deficit = Math.min(FINAL_WAVE_ENEMY_COUNT, state.stageRequiredKills - (state.stageKills + liveActiveEnemies.length));
    const minDelay = liveActiveEnemies.length === 0 ? 2000 : 4000;
    if (deficit > 0 && waveElapsed >= minDelay) {
      spawnEnemyWaveFromPool(deficit, {
        wave_number: state.totalWaves,
        enemy_count: deficit,
        interval_seconds: 0,
        isReinforcement: true,
        description: `Reinforcement Wave (${deficit} Hostile${deficit === 1 ? '' : 's'})`
      });
    }
  }

  // 2. Update active 3D enemies
  for (let i = active3DEnemies.length - 1; i >= 0; i--) {
    if (!state.hasStarted || state.isPaused || state.isGameOver) return;
    if (i >= active3DEnemies.length) continue;
    const e = active3DEnemies[i];
    // Inactive pooled enemies: movement, smooth physics, and weapon actions remain inactive
    if (!isEnemySmoothMotionActive(e)) {
      continue;
    }
    if (!Number.isFinite(e.mesh.position.x) || !Number.isFinite(e.mesh.position.y) || !Number.isFinite(e.mesh.position.z)) {
      if (e.spawnPos) e.mesh.position.copy(e.spawnPos);
      else e.mesh.position.set(0, 0, -10);
    }
    const prevPosX = e.mesh.position.x;
    const prevPosY = e.mesh.position.y;
    const prevPosZ = e.mesh.position.z;
    const distToPlayer = e.mesh.position.distanceTo(playerPos);

    // Context bundle for decoupled stage movement and weapon handlers
    const enemyCtx = {
      delta,
      now,
      playerPos,
      activeEnemies: active3DEnemies,
      enemyIndex: i,
      laserBolts,
      scene,
      camera,
      cameraRig,
      state,
      CONFIG,
      THREE,
      audioMgr,
      enemyBolts,
      engineApi: getEngineApi(),
      snapGrid
    };

    // Execute decoupled enemy movement logic (from active stage profile .js file)
    let moved = false;
    if (typeof activeEnemyMovementHandler === 'function') {
      try {
        moved = activeEnemyMovementHandler(e, delta, enemyCtx);
      } catch (err) {
        console.warn('[EnemyMovementHandler Error]', err);
      }
    } else if (activeStageModule) {
      if (typeof activeStageModule.updateEnemyMovement === 'function') {
        try {
          moved = activeStageModule.updateEnemyMovement(e, delta, enemyCtx);
        } catch (err) {
          console.warn('[StageModule updateEnemyMovement Error]', err);
        }
      } else if (activeStageModule.default && typeof activeStageModule.default.updateEnemyMovement === 'function') {
        try {
          moved = activeStageModule.default.updateEnemyMovement(e, delta, enemyCtx);
        } catch (err) {
          console.warn('[StageModule.default updateEnemyMovement Error]', err);
        }
      }
    }

    if (!Number.isFinite(e.mesh.position.x) || !Number.isFinite(e.mesh.position.y) || !Number.isFinite(e.mesh.position.z)) {
      e.mesh.position.set(prevPosX, prevPosY, prevPosZ);
      moved = false;
    }

    if (!moved) {
      defaultEnemyMovement(e, delta, enemyCtx);
    }

    const postMoveDist = e.mesh.position.distanceTo(playerPos);
    e.distanceToPlayerUnits = postMoveDist;
    e.distanceToPlayerKm = postMoveDist * KM_PER_WORLD_UNIT;
    e.inWeaponRange = postMoveDist <= (WEAPON_MAX_RANGE_UNITS + WEAPON_RANGE_EPSILON_UNITS);
    updateEnemyShieldDecals(e.mesh, delta, now * 0.001);

    // Decoupled Enemy Multi-Weapon Firing: each weapon checks its own millisecond cadence timer
    if (e.weapons && Array.isArray(e.weapons) && e.weapons.length > 0) {
      for (const w of e.weapons) {
        if (w.is_enabled === 0) continue;
        const wInterval = parseInt(w.fire_interval_ms) || Math.max(20, Math.round((parseFloat(w.fire_rate_seconds) || 2.0) * 1000));
        if (now >= (w.nextShotTime || 0)) {
          w.nextShotTime = now + wInterval;
          let fired = false;
          if (typeof activeEnemyWeaponHandler === 'function') {
            try { fired = activeEnemyWeaponHandler(e, enemyCtx, w); } catch (err) {}
          } else if (activeStageModule) {
            if (typeof activeStageModule.fireEnemyWeapon === 'function') {
              try { fired = activeStageModule.fireEnemyWeapon(e, enemyCtx, w); } catch (err) {}
            } else if (activeStageModule.default && typeof activeStageModule.default.fireEnemyWeapon === 'function') {
              try { fired = activeStageModule.default.fireEnemyWeapon(e, enemyCtx, w); } catch (err) {}
            }
          }
          if (!fired) {
            fireEnemyWeaponBolt(e, w);
          }
        }
      }
    } else {
      // Legacy single weapon fallback
      if (now >= e.nextShotTime) {
        e.nextShotTime = now + (e.fireRate * 1000) * (0.85 + Math.random() * 0.5);
        let fired = false;
        if (typeof activeEnemyWeaponHandler === 'function') {
          try {
            fired = activeEnemyWeaponHandler(e, enemyCtx);
          } catch (err) {
            console.warn('[EnemyWeaponHandler Error]', err);
          }
        } else if (activeStageModule) {
          if (typeof activeStageModule.fireEnemyWeapon === 'function') {
            try {
              fired = activeStageModule.fireEnemyWeapon(e, enemyCtx);
            } catch (err) {
              console.warn('[StageModule fireEnemyWeapon Error]', err);
            }
          } else if (activeStageModule.default && typeof activeStageModule.default.fireEnemyWeapon === 'function') {
            try {
              fired = activeStageModule.default.fireEnemyWeapon(e, enemyCtx);
            } catch (err) {
              console.warn('[StageModule.default fireEnemyWeapon Error]', err);
            }
          }
        }
        if (!fired) {
          fireEnemyWeaponBolt(e);
        }
      }
    }

    // Return enemy to pool when pushed far past the player opposite its own combat hemisphere or too far away
    const eCdx = (e.combatDir && Number.isFinite(e.combatDir.x)) ? e.combatDir.x : 0;
    const eCdz = (e.combatDir && Number.isFinite(e.combatDir.z)) ? e.combatDir.z : (e.spawnBehindPlayer ? 1 : -1);
    const eHemisphereProj = (e.mesh.position.x - playerPos.x) * eCdx + (e.mesh.position.z - playerPos.z) * eCdz;
    if (eHemisphereProj < -30 || distToPlayer > 400) {
      e.isActive = false;
      disableEnemySmoothMotion(e);
      if (e.mesh) {
        e.mesh.userData.inPool = true;
        e.mesh.userData.isActive = false;
        e.mesh.userData.movementActive = false;
        e.mesh.userData.physicsActive = false;
        e.mesh.userData.weaponsActive = false;
      }
      if (e.fromPool && currentStageObjectPool) {
        if (e.mesh && e.mesh.userData && e.mesh.userData.fromProceduralEnemyPool && typeof currentStageObjectPool.despawnProceduralEnemy === 'function') {
          currentStageObjectPool.despawnProceduralEnemy(e.mesh, e.config);
        } else if (typeof currentStageObjectPool.despawnEnemy === 'function') {
          currentStageObjectPool.despawnEnemy(e.mesh, e.config);
        }
      } else {
        scene.remove(e.mesh);
        disposeMeshHierarchy(e.mesh);
      }
      const curEnemyIdx = (active3DEnemies[i] === e) ? i : active3DEnemies.indexOf(e);
      if (curEnemyIdx !== -1) active3DEnemies.splice(curEnemyIdx, 1);
    }
  }

  if (!state.hasStarted || state.isPaused || state.isGameOver) return;

  // 3. Update Enemy Weapon Beams and Missiles & Test Player Collision (10,000 KM Weapon Range)
  for (let i = enemyBolts.length - 1; i >= 0; i--) {
    if (!state.hasStarted || state.isPaused || state.isGameOver) return;
    if (i >= enemyBolts.length) continue;
    const b = enemyBolts[i];
    if (!b || !b.mesh) {
      if (i < enemyBolts.length && enemyBolts[i] === b) {
        enemyBolts.splice(i, 1);
      }
      continue;
    }

    // Record previous position for swept ray / segment testing against tunneling
    const prevPos = (b.prevPosition || b.mesh.position).clone();
    b.prevPosition = b.mesh.position.clone();
    if (!b.spawnOrigin) {
      b.spawnOrigin = prevPos.clone();
    }

    // Enforce 10,000 KM maximum weapon range travel distance
    const maxRangeUnits = (typeof b.maxRangeUnits === 'number' && b.maxRangeUnits > 0)
      ? b.maxRangeUnits
      : WEAPON_MAX_RANGE_UNITS;
    const remainingRange = Math.max(0, maxRangeUnits - (b.distanceTraveled || 0));
    const desiredStep = b.speed * delta;
    const actualStep = Math.min(desiredStep, remainingRange);

    // Trajectory movement
    b.mesh.position.addScaledVector(b.direction, actualStep);
    b.distanceTraveled = (b.distanceTraveled || 0) + actualStep;
    const boltRangeExhausted = b.distanceTraveled >= maxRangeUnits - 1e-4;
    const currPos = b.mesh.position;

    // Dynamic missile weaving / spiral homing
    if (b.type === 'missile') {
      b.spiralTime = (b.spiralTime || 0) + delta * 8.5;
      b.mesh.position.x += Math.sin(b.spiralTime) * 1.5 * delta;
      b.mesh.position.y += Math.cos(b.spiralTime) * 1.5 * delta;
    }
    b.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), b.direction);

    // Physical tip calculation:
    // Leading edge (tip) of the weapon along its travel direction:
    const halfZ = Math.max(0.1, (b.size_z || (b.dimensions && b.dimensions.z) || 1.0) * (b.scale_z || 1.0) * (b.scale || 1.0) * 0.5);
    const prevTip = prevPos.clone().addScaledVector(b.direction, halfZ);
    const currTip = currPos.clone().addScaledVector(b.direction, halfZ);

    // Cockpit screen is centered at playerPos with effective screen radius ~4.2 units
    const cockpitRadius = 4.2;

    // Weapon Range Enforcement: Enemy can fire from > 10,000 KM, but cannot hit/damage player
    // until the enemy reaches 10,000 KM or less of the player.
    const boltCanHitPlayer = (activeStageModule && typeof activeStageModule.canEnemyHitPlayer === 'function')
      ? activeStageModule.canEnemyHitPlayer(b, playerPos)
      : canEnemyHitPlayer(b, playerPos);

    let hitCockpit = false;
    let hitContactPoint = currTip.clone();

    if (boltCanHitPlayer) {
      // 1. Direct tip distance check: when the leading tip reaches the cockpit screen plane
      if (currTip.distanceTo(playerPos) <= cockpitRadius) {
        hitCockpit = true;
        hitContactPoint = currTip.clone();
      }
      // 2. Direct center distance check (for tiny, scaled-down, or point-like projectiles)
      else if (currPos.distanceTo(playerPos) <= cockpitRadius) {
        hitCockpit = true;
        hitContactPoint = currPos.clone();
      }
      // 3. Swept segment check between prevTip and currTip against playerPos (prevents tunneling at high velocities)
      else {
        const segVec = new THREE.Vector3().subVectors(currTip, prevTip);
        const segLenSq = segVec.lengthSq();
        if (segLenSq > 0.0001) {
          const toPlayer = new THREE.Vector3().subVectors(playerPos, prevTip);
          const t = Math.max(0, Math.min(1, toPlayer.dot(segVec) / segLenSq));
          const closestPoint = prevTip.clone().addScaledVector(segVec, t);
          if (closestPoint.distanceTo(playerPos) <= cockpitRadius) {
            hitCockpit = true;
            hitContactPoint = closestPoint;
          }
        }
      }
    }

    if (hitCockpit && boltCanHitPlayer) {
      // Calculate normalized screen coordinates (-1 to 1) for localized impact FX
      const offset = new THREE.Vector3().subVectors(hitContactPoint, playerPos);
      const normX = Math.max(-0.9, Math.min(0.9, offset.x / cockpitRadius));
      const normY = Math.max(-0.9, Math.min(0.9, offset.y / cockpitRadius));

      // Direct enemy weapon impact on player FIRST so shield/health reduction
      // drives the cockpit decal threshold (100% / available decals)
      if (typeof window !== 'undefined' && typeof window.applyDamageToPlayer === 'function') {
        window.applyDamageToPlayer(b.damage, b);
      } else {
        applyDamageToPlayer(b.damage, b);
      }

      // If this hit triggered Game Over or stopped combat, triggerGameOver() already cleared
      // enemyBolts, despawned/disposed all combat objects, and displayed Game Over decals/red edges.
      // Exit immediately so we never double-dispose or read undefined elements from cleared enemyBolts.
      if (state.isGameOver || !state.hasStarted || state.isPaused) {
        return;
      }

      // Trigger weapon-specific special FX on the cockpit screen (red edges / procedural FX)
      triggerCockpitWeaponImpactFx(b, normX, normY);
      if (b.fromPool && currentStageObjectPool && typeof currentStageObjectPool.despawnEnemyWeapon === 'function') {
        currentStageObjectPool.despawnEnemyWeapon(b.mesh, b.type);
      } else {
        scene.remove(b.mesh);
        if (b.geometryList) b.geometryList.forEach(g => { if (g && g.dispose) g.dispose(); });
        if (b.materialList) b.materialList.forEach(m => { if (m && m.dispose) m.dispose(); });
        if (b.geometry && b.geometry.dispose) b.geometry.dispose();
        if (b.material && b.material.dispose) b.material.dispose();
        disposeMeshHierarchy(b.mesh);
      }
      const curBoltIdx = (enemyBolts[i] === b) ? i : enemyBolts.indexOf(b);
      if (curBoltIdx !== -1) enemyBolts.splice(curBoltIdx, 1);
      continue;
    }

    // Dissipate out-of-range enemy bolts cleanly before cockpit contact, when 10,000 KM range / lifetime expires,
    // or once the bolt has flown > 30 units past the player along its travel direction (works in all 360°)
    const outOfRangeNearCockpit = !boltCanHitPlayer && (currPos.distanceTo(playerPos) <= cockpitRadius + 1.0);
    const passedPlayerAlongDir = (b.direction && Number.isFinite(b.direction.x))
      ? ((currPos.x - playerPos.x) * b.direction.x + (currPos.y - playerPos.y) * b.direction.y + (currPos.z - playerPos.z) * b.direction.z)
      : (currPos.z - playerPos.z);
    if (boltRangeExhausted || outOfRangeNearCockpit || (now - b.spawnTime) * 0.001 > b.lifetime || passedPlayerAlongDir > 30) {
      if (b.fromPool && currentStageObjectPool && typeof currentStageObjectPool.despawnEnemyWeapon === 'function') {
        currentStageObjectPool.despawnEnemyWeapon(b.mesh, b.type);
      } else {
        scene.remove(b.mesh);
        if (b.geometryList) b.geometryList.forEach(g => { if (g && g.dispose) g.dispose(); });
        if (b.materialList) b.materialList.forEach(m => { if (m && m.dispose) m.dispose(); });
        if (b.geometry && b.geometry.dispose) b.geometry.dispose();
        if (b.material && b.material.dispose) b.material.dispose();
        disposeMeshHierarchy(b.mesh);
      }
      const curBoltIdx = (enemyBolts[i] === b) ? i : enemyBolts.indexOf(b);
      if (curBoltIdx !== -1) enemyBolts.splice(curBoltIdx, 1);
    }
  }

  if (!state.hasStarted || state.isPaused || state.isGameOver) return;

  // 4. Test Player Lasers against 3D Enemy Meshes (10,000 KM Weapon Range: Cannot destroy enemy until <= 10,000 KM)
  for (let bi = laserBolts.length - 1; bi >= 0; bi--) {
    if (!state.hasStarted || state.isPaused || state.isGameOver) return;
    if (bi >= laserBolts.length) continue;
    const bolt = laserBolts[bi];
    if (!bolt || !bolt.mesh) {
      if (bi < laserBolts.length && laserBolts[bi] === bolt) {
        laserBolts.splice(bi, 1);
      }
      continue;
    }
    let boltConsumed = false;
    const boltPrevPos = bolt.prevPosition || bolt.mesh.position;
    const boltCurrPos = bolt.mesh.position;

    for (let ei = active3DEnemies.length - 1; ei >= 0; ei--) {
      if (ei >= active3DEnemies.length) continue;
      const e = active3DEnemies[ei];
      if (!e || !e.mesh || e.mesh.userData.inPool || e.mesh.userData.isActive === false || e.isActive === false) continue;

      // Weapon Range Enforcement: Player cannot destroy an enemy until it reaches 10,000 KM or less of the player
      const canDestroyByRange = (activeStageModule && typeof activeStageModule.canPlayerDestroyEnemy === 'function')
        ? activeStageModule.canPlayerDestroyEnemy(e, playerPos)
        : canPlayerDestroyEnemy(e, playerPos);
      if (!canDestroyByRange) continue;

      const dims = e.mesh.userData && e.mesh.userData.dimensions;
      const maxDim = dims ? Math.max(dims.length, dims.height, dims.depth, dims.radius * 2) : 3.0;
      const collisionRadius = Math.max(2.8, (e.mesh.scale.x / (dims ? dims.scale : 1.0)) * maxDim * 0.65);
      const laserRadius = Math.max(0.4, (bolt.size_x || (bolt.dimensions && bolt.dimensions.x) || 1.0) * (bolt.scale || 1.0) * 0.4);
      const hitThreshold = collisionRadius + laserRadius;

      let dist = boltCurrPos.distanceTo(e.mesh.position);
      if (dist >= hitThreshold) {
        const segVec = new THREE.Vector3().subVectors(boltCurrPos, boltPrevPos);
        const segLenSq = segVec.lengthSq();
        if (segLenSq > 0.0001) {
          const toEnemy = new THREE.Vector3().subVectors(e.mesh.position, boltPrevPos);
          const t = Math.max(0, Math.min(1, toEnemy.dot(segVec) / segLenSq));
          const closestPt = boltPrevPos.clone().addScaledVector(segVec, t);
          dist = Math.min(dist, closestPt.distanceTo(e.mesh.position));
        }
      }

      const insideCrosshair = isTargetInCrosshairOutsideCircle(e.mesh, collisionRadius);

      if (dist < hitThreshold || insideCrosshair) {
        // Laser impact!
        // Rule: ONLY Tachyon Lance (or Nebula Rail-Arc overdrive) can damage/destroy an active enemy shield.
        // Once the shield is destroyed (or absent), ANY weapon damages and destroys the enemy.
        const isPiercingBolt = (bolt.weaponId === 'nebula_rail_arc');
        if (!isPiercingBolt) {
          boltConsumed = true;
        }
        const curShield = Math.max(0, Number(e.currentShieldHits) || 0);
        if (curShield > 0) {
          const impactDir = new THREE.Vector3().subVectors(boltCurrPos, e.mesh.position);
          if (isTachyonLanceWeapon(bolt.weaponId) || isPiercingBolt) {
            e.currentShieldHits = curShield - 1;
            if (e.mesh && e.mesh.userData) {
              e.mesh.userData.currentShieldHits = e.currentShieldHits;
            }
            if (e.currentShieldHits > 0) {
              syncEnemyShieldDecals(e.mesh, e.currentShieldHits, e.maxShieldHits || curShield);
              triggerEnemyShieldDecalHit(e.mesh, impactDir);
              triggerEnemyHitSpark(e.mesh.position, true);
            } else {
              // Shield destroyed! Turn off intact shield decals, trigger pooled 3D hexagon decimation shatter (`decimate_decal`),
              // and roll 10% chance for Shield/Health powerup (no legacy particle burst).
              syncEnemyShieldDecals(e.mesh, 0, e.maxShieldHits || curShield);
              triggerEnemyShieldDecimationPooled(e, impactDir, { loop: false });
              rollCombatPowerupDrop(e.config || {}, e.mesh.position.clone(), SHIELD_BREAK_DROP_CHANCE_PCT, 'shield_destroyed');
            }
            if (typeof week5Synergy !== 'undefined' && week5Synergy && typeof week5Synergy.onWeaponHitEnemy === 'function') {
              week5Synergy.onWeaponHitEnemy(bolt, e, ei);
            }
            if (audioMgr && typeof audioMgr.playObjectiveTone === 'function') {
              audioMgr.playObjectiveTone(e.currentShieldHits === 0 ? 'action_complete' : 'click');
            }
          } else {
            // Non-Tachyon weapons deflect off active shields without damaging them
            syncEnemyShieldDecals(e.mesh, curShield, e.maxShieldHits || curShield);
            triggerEnemyShieldDecalHit(e.mesh, impactDir);
            triggerEnemyHitSpark(e.mesh.position, true);
            if (audioMgr && typeof audioMgr.playObjectiveTone === 'function') {
              audioMgr.playObjectiveTone('click');
            }
            if (now - lastShieldBlockedToastAt > 3500) {
              lastShieldBlockedToastAt = now;
              showToast('🛡️ SHIELD BLOCKED — SWITCH TO TACHYON LANCE TO DESTROY SHIELDS!');
            }
          }
        } else {
          // Shield is down: ANY weapon damages hull and destroys the enemy (10% powerup drop on destroy)
          const remainingHits = Math.max(1, Number(e.currentHits) || 1) - 1;
          e.currentHits = remainingHits;
          if (e.mesh && e.mesh.userData) {
            e.mesh.userData.currentHits = remainingHits;
          }
          if (typeof week5Synergy !== 'undefined' && week5Synergy && typeof week5Synergy.onWeaponHitEnemy === 'function') {
            week5Synergy.onWeaponHitEnemy(bolt, e, ei);
          }
          if (remainingHits <= 0) {
            destroyEnemyInstance(e, ei);
          } else {
            triggerEnemyHitSpark(e.mesh.position, false);
          }
        }
        if (!isPiercingBolt) break;
      }
    }

    if (boltConsumed || bolt.rangeExpired) {
      if (bolt.fromPool && currentStageObjectPool && typeof currentStageObjectPool.despawnPlayerLaser === 'function') {
        currentStageObjectPool.despawnPlayerLaser(bolt.mesh, bolt.weaponId);
      } else {
        scene.remove(bolt.mesh);
        if (bolt.geometry) bolt.geometry.dispose();
        if (bolt.material) bolt.material.dispose();
        if (bolt.coreGeom) bolt.coreGeom.dispose();
        if (bolt.coreMat) bolt.coreMat.dispose();
        if (bolt.light) bolt.mesh.remove(bolt.light);
      }
      const curLaserIdx = (laserBolts[bi] === bolt) ? bi : laserBolts.indexOf(bolt);
      if (curLaserIdx !== -1) laserBolts.splice(curLaserIdx, 1);
    }
  }
}

// Pre-load default Cockpit Cracks transparent overlay into memory for zero impact latency
let preloadedCockpitOverlayImg = null;
function preloadCockpitImpactOverlay() {
  if (typeof Image !== 'undefined') {
    preloadedCockpitOverlayImg = new Image();
    preloadedCockpitOverlayImg.src = 'desktop/warp_origin_images/cockpit_cracks_overlay.png';
  }
}
preloadCockpitImpactOverlay();

const sharedEnemyWeaponCache = new Map();

/**
 * Creates enemy weapon 3D mesh instances for pre-allocation in Stage Object Pools
 */
function createEnemyWeaponMesh(wpn, cfg) {
  const isMissile = (wpn && (wpn.type === 'missile' || /missile|torpedo/i.test(wpn.name || '')));
  const rawColor = (wpn && wpn.color) || (cfg && cfg.weapon_color) || '#ff0055';
  const boltColorHex = parseInt(rawColor.replace('#', '0x'), 16) || 0xff0055;
  const wpnModelUrl = (wpn && (wpn.model_url || wpn.graphic_object || wpn.model_3d_url)) ? (wpn.model_url || wpn.graphic_object || wpn.model_3d_url).trim() : '';

  if (wpnModelUrl && typeof load3DAssetModel === 'function') {
    const weaponGroup = new THREE.Group();
    weaponGroup.name = 'pooled_enemy_custom_wpn';
    weaponGroup.userData.isEnemyBolt = true;
    weaponGroup.userData.isWeapon = true;
    weaponGroup.userData.isCombatGraphic = true;
    weaponGroup.userData.weaponType = 'custom_model';

    load3DAssetModel(wpnModelUrl, (clonedMesh) => {
      if (clonedMesh) {
        weaponGroup.add(clonedMesh);
      }
    });
    return weaponGroup;
  }

  if (isMissile) {
    const missileGroup = new THREE.Group();
    missileGroup.name = 'pooled_enemy_missile';
    missileGroup.userData.isEnemyBolt = true;
    missileGroup.userData.isWeapon = true;
    missileGroup.userData.isCombatGraphic = true;
    missileGroup.userData.weaponType = 'missile';

    const cacheKey = `missile_${boltColorHex}`;
    let cached = sharedEnemyWeaponCache.get(cacheKey);
    if (!cached) {
      const bodyGeom = new THREE.CylinderGeometry(0.24, 0.4, 2.8, 8);
      bodyGeom.rotateX(Math.PI / 2);
      const bodyMat = new THREE.MeshBasicMaterial({ color: 0x2a2d34 });
      const tipGeom = new THREE.ConeGeometry(0.44, 1.1, 8);
      tipGeom.rotateX(-Math.PI / 2);
      tipGeom.translate(0, 0, -1.9);
      const tipMat = new THREE.MeshBasicMaterial({ color: boltColorHex, transparent: true, opacity: 0.95 });
      cached = { bodyGeom, bodyMat, tipGeom, tipMat };
      sharedEnemyWeaponCache.set(cacheKey, cached);
    }

    const bodyMesh = new THREE.Mesh(cached.bodyGeom, cached.bodyMat);
    missileGroup.add(bodyMesh);
    const tipMesh = new THREE.Mesh(cached.tipGeom, cached.tipMat);
    missileGroup.add(tipMesh);
    return missileGroup;
  }

  // Laser beam
  const beamGroup = new THREE.Group();
  beamGroup.name = 'pooled_enemy_beam';
  beamGroup.userData.isEnemyBolt = true;
  beamGroup.userData.isWeapon = true;
  beamGroup.userData.isCombatGraphic = true;
  beamGroup.userData.weaponType = 'beam';

  const cacheKey = `beam_${boltColorHex}`;
  let cached = sharedEnemyWeaponCache.get(cacheKey);
  if (!cached) {
    const sheathGeom = new THREE.CylinderGeometry(0.44, 0.58, 8.2, 8);
    sheathGeom.rotateX(Math.PI / 2);
    const sheathMat = new THREE.MeshBasicMaterial({ color: boltColorHex, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending });
    const coreGeom = new THREE.CylinderGeometry(0.18, 0.28, 7.5, 8);
    coreGeom.rotateX(Math.PI / 2);
    const coreMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.96 });
    cached = { sheathGeom, sheathMat, coreGeom, coreMat };
    sharedEnemyWeaponCache.set(cacheKey, cached);
  }

  const sheathMesh = new THREE.Mesh(cached.sheathGeom, cached.sheathMat);
  beamGroup.add(sheathMesh);
  const coreMesh = new THREE.Mesh(cached.coreGeom, cached.coreMat);
  beamGroup.add(coreMesh);
  return beamGroup;
}

let isMountingCockpitOverlay = false;
const pendingCockpitOverlayCallbacks = [];

/**
 * Guarantees the 3D Cockpit Screen Overlay (screen_decals_spider_web_overlay_4.glb)
 * is loaded by the Stage Object Pool, mounted as a child of the camera, always visible,
 * and fitted to camera FOV.
 * Executes onReadyCallback(overlayMesh) immediately if mounted, or as soon as loaded.
 */
function ensureCockpitOverlayMounted(onReadyCallback = null) {
  if (!camera) return null;
  const hostCam = getCockpitOverlayHostCamera(camera);

  let existing = (currentStageObjectPool && typeof currentStageObjectPool.getCockpitCracksOverlay === 'function')
    ? currentStageObjectPool.getCockpitCracksOverlay(camera)
    : ((cockpitOverlayCamera && (cockpitOverlayCamera.getObjectByName('cockpit_overlay_object') || cockpitOverlayCamera.getObjectByName('cockpit_cracks_overlay')))
      || camera.getObjectByName('cockpit_overlay_object')
      || camera.getObjectByName('cockpit_cracks_overlay'));

  if (!existing && typeof window !== 'undefined' && typeof window.getActiveCockpitCracksOverlay === 'function') {
    const ext = window.getActiveCockpitCracksOverlay();
    if (ext) {
      existing = ext;
    }
  }

  if (existing) {
    if (hostCam) {
      const otherCam = (hostCam === cockpitOverlayCamera) ? camera : cockpitOverlayCamera;
      if (otherCam) {
        const stray = otherCam.getObjectByName('cockpit_overlay_object') || otherCam.getObjectByName('cockpit_cracks_overlay');
        if (stray) otherCam.remove(stray);
      }
      if (existing.parent && existing.parent !== hostCam) {
        existing.parent.remove(existing);
      }
      if (existing.parent !== hostCam) {
        hostCam.add(existing);
      }
    }
    if (!existing._cockpitDecals && (!existing.userData || !existing.userData.decals)) {
      if (typeof setupCockpitCracksHierarchy === 'function') {
        setupCockpitCracksHierarchy(existing);
      }
    }
    existing.name = 'cockpit_overlay_object';
    existing.visible = true;
    existing.userData = existing.userData || {};
    existing.userData.fromPool = true;
    activeCockpitOverlayRoot = existing;
    if (typeof fitCockpitCracksToCamera === 'function') {
      fitCockpitCracksToCamera(existing, camera);
    }
    if (currentStageObjectPool) {
      currentStageObjectPool.cockpitCracksMesh = existing;
    }
    if (typeof onReadyCallback === 'function') {
      try { onReadyCallback(existing); } catch (e) {}
    }
    return existing;
  }

  if (typeof onReadyCallback === 'function') {
    pendingCockpitOverlayCallbacks.push(onReadyCallback);
  }

  if (isMountingCockpitOverlay) {
    return null;
  }

  // Always await the Stage Object Pool's cockpit overlay pool initialization so the full-screen overlay is loaded exclusively by the pool
  if (currentStageObjectPool && currentStageObjectPool.cockpitOverlayReadyPromise) {
    isMountingCockpitOverlay = true;
    currentStageObjectPool.cockpitOverlayReadyPromise
      .then(() => {
        isMountingCockpitOverlay = false;
        if (!camera || !currentStageObjectPool) return;
        const pooledMesh = currentStageObjectPool.getCockpitCracksOverlay(camera);
        if (pooledMesh) {
          activeCockpitOverlayRoot = pooledMesh;
          while (pendingCockpitOverlayCallbacks.length > 0) {
            const cb = pendingCockpitOverlayCallbacks.shift();
            try { cb(pooledMesh); } catch (e) {}
          }
        }
      })
      .catch(() => {
        isMountingCockpitOverlay = false;
      });
    return null;
  }

  return null;
}

/**
 * Triggers weapon-specific Special FX upon cockpit screen strike
 */
function triggerCockpitWeaponImpactFx(bolt, normX = 0, normY = 0) {
  const specialFx = (bolt && bolt.specialFx) || 'cockpit_overlay_decals';
  const specialFxFile = (bolt && bolt.specialFxFile) || 'scene_images/screen_decals_spider_web_overlay_4.glb';
  const specialFxType = (bolt && bolt.specialFxType) || 'overlay';
  const weaponColor = (bolt && bolt.weaponColor) || '#ff0055';

  const cracksOverlay = document.getElementById('cockpit-cracks-overlay');
  const redEdges = document.getElementById('cockpit-edges-red');
  const fxCanvas = document.getElementById('cockpit-fx-canvas');

  // Ensure 3D Cockpit Overlay stays mounted; weapon decal toggling is gated by shield/health step thresholds in applyDamageToPlayer
  ensureCockpitOverlayMounted();

  // Custom Procedural Script handling
  if (specialFx === 'custom_procedural_file' || specialFxType === 'procedural') {
    if (typeof window.executeCustomWeaponImpactFx === 'function') {
      try {
        window.executeCustomWeaponImpactFx(bolt, normX, normY, fxCanvas);
        return;
      } catch (err) {
        console.warn('[Cockpit FX] Custom procedural FX execution error:', err);
      }
    }
  }

  // 1. Primary Special Effect: Cockpit Spider Web Decals (Laser Burns & Missile Strikes) or Cracks Overlay with glowing Red Edges
  if (specialFx === 'cockpit_overlay_decals' || specialFx === 'cockpit_cracks_red_edges' || specialFx === 'custom_graphics_file' || specialFx === 'none' || (!specialFx && specialFxFile)) {
    const overlayPath = (specialFx === 'custom_graphics_file' && specialFxFile)
      ? specialFxFile
      : (specialFxFile || 'scene_images/screen_decals_spider_web_overlay_4.glb');

    // Trigger glowing red boundary edges for impact feedback
    if (redEdges) {
      redEdges.style.opacity = '1.0';
      setTimeout(() => {
        if (redEdges && !state.isGameOver) redEdges.style.opacity = '0';
      }, 280);
    }

    // 2D image overlay fallback only when explicitly using a flat 2D image with custom_graphics_file
    if (specialFx === 'custom_graphics_file' && cracksOverlay && /\.(png|jpg|jpeg|webp|svg)($|\?)/i.test(overlayPath)) {
      cracksOverlay.style.backgroundImage = `url("${overlayPath}")`;
      cracksOverlay.style.opacity = '0.96';
      setTimeout(() => {
        if (cracksOverlay && !state.isGameOver) cracksOverlay.style.opacity = '0';
      }, 280);
    }
    return;
  }

  // 2. Procedural Vector Glass Cracks (far apart so view is not obscured)
  if (specialFx === 'procedural_cracks') {
    renderProceduralVectorCracks(normX, normY, weaponColor, redEdges, fxCanvas);
    return;
  }

  // 3. Plasma Burn & Screen Distortion
  if (specialFx === 'plasma_burn_distortion') {
    if (redEdges) {
      redEdges.style.boxShadow = `inset 0 0 110px 40px rgba(255, 95, 0, 0.95)`;
      redEdges.style.opacity = '1.0';
    }
    if (fxCanvas) {
      drawPlasmaBurnFlash(fxCanvas, normX, normY);
    }
    setTimeout(() => {
      if (redEdges) {
        redEdges.style.opacity = '0';
        redEdges.style.boxShadow = 'inset 0 0 95px 32px rgba(239, 35, 60, 0.95)';
      }
      if (fxCanvas) fxCanvas.style.opacity = '0';
    }, 320);
    return;
  }

  // 4. EMP Glitch / Static Interference
  if (specialFx === 'emp_glitch_interference') {
    if (fxCanvas) {
      drawEmpGlitchBars(fxCanvas);
    }
    setTimeout(() => {
      if (fxCanvas) fxCanvas.style.opacity = '0';
    }, 260);
    return;
  }

  // 5. Antimatter Inversion / Dark Flash
  if (specialFx === 'antimatter_dark_flash') {
    if (redEdges) {
      redEdges.style.boxShadow = `inset 0 0 120px 50px rgba(147, 51, 234, 0.95)`;
      redEdges.style.opacity = '1.0';
    }
    if (fxCanvas) {
      drawDarkAntimatterShockwave(fxCanvas, normX, normY);
    }
    setTimeout(() => {
      if (redEdges) {
        redEdges.style.opacity = '0';
        redEdges.style.boxShadow = 'inset 0 0 95px 32px rgba(239, 35, 60, 0.95)';
      }
      if (fxCanvas) fxCanvas.style.opacity = '0';
    }, 350);
    return;
  }

  // 6. Shield Shockwave Ripple
  if (specialFx === 'shield_shockwave_ripple') {
    if (fxCanvas) {
      drawShieldRipple(fxCanvas, normX, normY, weaponColor);
    }
    setTimeout(() => {
      if (fxCanvas) fxCanvas.style.opacity = '0';
    }, 320);
    return;
  }

  // Standard fallback
  const vignette = document.getElementById('damage-vignette');
  if (vignette) {
    vignette.style.opacity = '0.88';
    setTimeout(() => { vignette.style.opacity = '0'; }, 180);
  }
}

function renderProceduralVectorCracks(normX, normY, color, redEdges, canvas) {
  if (!canvas) return;
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, w, h);
  canvas.style.opacity = '1.0';
  if (redEdges) redEdges.style.opacity = '1.0';

  const originX = (normX * 0.5 + 0.5) * w;
  const originY = (-normY * 0.5 + 0.5) * h;

  ctx.save();
  ctx.strokeStyle = '#ffffff';
  ctx.shadowColor = 'rgba(239, 68, 111, 0.9)';
  ctx.shadowBlur = 10;
  ctx.lineWidth = 1.8;

  // Far apart cracks: 7 primary rays spread across full 360 degrees
  const rayCount = 7;
  for (let r = 0; r < rayCount; r++) {
    const baseAngle = (r / rayCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
    ctx.beginPath();
    ctx.moveTo(originX, originY);
    let curX = originX;
    let curY = originY;
    const segments = 4 + Math.floor(Math.random() * 3);
    for (let s = 0; s < segments; s++) {
      const segLen = 70 + Math.random() * 90;
      const angle = baseAngle + (Math.random() - 0.5) * 0.5;
      curX += Math.cos(angle) * segLen;
      curY += Math.sin(angle) * segLen;
      ctx.lineTo(curX, curY);

      // Far-apart branch
      if (s === 2 && Math.random() > 0.4) {
        ctx.moveTo(curX, curY);
        const bAngle = angle + (Math.random() > 0.5 ? 0.7 : -0.7);
        ctx.lineTo(curX + Math.cos(bAngle) * 60, curY + Math.sin(bAngle) * 60);
        ctx.moveTo(curX, curY);
      }
    }
    ctx.stroke();
  }
  ctx.restore();

  setTimeout(() => {
    canvas.style.opacity = '0';
    if (redEdges) redEdges.style.opacity = '0';
  }, 320);
}

function drawPlasmaBurnFlash(canvas, normX, normY) {
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  canvas.style.opacity = '1.0';

  const cx = (normX * 0.5 + 0.5) * w;
  const cy = (-normY * 0.5 + 0.5) * h;
  const rad = Math.max(w, h) * 0.6;
  const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, rad);
  grad.addColorStop(0, 'rgba(255, 240, 180, 0.95)');
  grad.addColorStop(0.35, 'rgba(255, 110, 0, 0.75)');
  grad.addColorStop(0.7, 'rgba(239, 35, 60, 0.4)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
}

function drawEmpGlitchBars(canvas) {
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  canvas.style.opacity = '1.0';

  ctx.fillStyle = 'rgba(0, 240, 255, 0.25)';
  for (let y = 0; y < h; y += 8 + Math.random() * 16) {
    const barHeight = 2 + Math.random() * 6;
    ctx.fillRect(0, y, w, barHeight);
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  for (let k = 0; k < 6; k++) {
    const gy = Math.random() * h;
    ctx.fillRect(Math.random() * w * 0.2, gy, Math.random() * w * 0.8, 3);
  }
}

function drawDarkAntimatterShockwave(canvas, normX, normY) {
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  canvas.style.opacity = '1.0';

  const cx = (normX * 0.5 + 0.5) * w;
  const cy = (-normY * 0.5 + 0.5) * h;
  ctx.fillStyle = 'rgba(10, 0, 24, 0.65)';
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.strokeStyle = '#c084fc';
  ctx.shadowColor = '#9333ea';
  ctx.shadowBlur = 18;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, 140, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawShieldRipple(canvas, normX, normY, color) {
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  canvas.style.opacity = '1.0';

  const cx = (normX * 0.5 + 0.5) * w;
  const cy = (-normY * 0.5 + 0.5) * h;
  ctx.save();
  ctx.strokeStyle = color || '#00f0ff';
  ctx.shadowColor = color || '#00f0ff';
  ctx.shadowBlur = 15;
  ctx.lineWidth = 3;

  for (let r = 40; r <= 160; r += 40) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function fireEnemyWeaponBolt(enemyObj, weaponOverride = null) {
  if (!state.hasStarted || state.isPaused || state.isGameOver || !scene) return;
  // Allow enemy to fire visually during approach (RUSH_OUT) as well as when level;
  // weapon range (10,000 KM) enforces that bolts fired > 10,000 KM cannot hit the player.
  if (enemyObj.isLevel === false && enemyObj.phase !== 'RUSH_OUT') return;
  const cfg = enemyObj.config || {};
  const wpn = weaponOverride || (enemyObj.weapons && enemyObj.weapons[0]) || {};
  const wpnName = (wpn.name || cfg.weapon_name || enemyObj.weaponName || '').toLowerCase();
  const wpnType = (wpn.type || '').toLowerCase();
  const wpnMount = (wpn.mount || 'dual_wingtip').toLowerCase();
  const modelType = (cfg.model_3d_type || '').toLowerCase();
  const isMissile = wpnType === 'missile' || wpnType === 'torpedo'
    || /missile|torpedo|disruptor|annihilator|rocket/i.test(wpnName)
    || modelType === 'cruiser'
    || modelType === 'dreadnought'
    || (modelType === 'singularity_probe' && Math.random() > 0.45);

  const shipScale = (enemyObj.mesh.scale && typeof enemyObj.mesh.scale.x === 'number') ? enemyObj.mesh.scale.x : 1.0;
  const cfgDepth = (parseFloat(cfg.depth) || 3.0) * shipScale;
  const cfgLength = (parseFloat(cfg.length) || 3.0) * shipScale;

  // Emanating from precise X, Y, Z firing origin point on model
  let localMuzzle;
  const hasCustomFirePoint = (
    wpn.fire_point_x !== undefined || 
    wpn.fire_point_y !== undefined || 
    wpn.fire_point_z !== undefined ||
    cfg.fire_point_x !== undefined ||
    cfg.fire_point_y !== undefined ||
    cfg.fire_point_z !== undefined
  );

  if (hasCustomFirePoint) {
    const fx = parseFloat(wpn.fire_point_x !== undefined ? wpn.fire_point_x : (cfg.fire_point_x !== undefined ? cfg.fire_point_x : 0.0)) || 0.0;
    const fy = parseFloat(wpn.fire_point_y !== undefined ? wpn.fire_point_y : (cfg.fire_point_y !== undefined ? cfg.fire_point_y : -0.15)) || 0.0;
    const fz = parseFloat(wpn.fire_point_z !== undefined ? wpn.fire_point_z : (cfg.fire_point_z !== undefined ? cfg.fire_point_z : 1.5)) || 0.0;
    localMuzzle = new THREE.Vector3(fx * shipScale, fy * shipScale, fz * shipScale);
  } else {
    enemyObj.lastGunSide = (enemyObj.lastGunSide === 1) ? -1 : 1;
    let lateralOffset = 0;
    let verticalOffset = -0.15 * shipScale;
    if (wpnMount === 'dual_wingtip') {
      lateralOffset = enemyObj.lastGunSide * cfgLength * 0.32;
    } else if (wpnMount === 'left') {
      lateralOffset = -cfgLength * 0.35;
    } else if (wpnMount === 'right') {
      lateralOffset = cfgLength * 0.35;
    } else if (wpnMount === 'turret') {
      lateralOffset = 0;
      verticalOffset = 0.25 * shipScale;
    } else { // 'center'
      lateralOffset = 0;
    }
    const forwardOffset = cfgDepth * 0.48; // front nose / muzzle
    localMuzzle = new THREE.Vector3(lateralOffset, verticalOffset, forwardOffset);
  }

  const spawnOrigin = enemyObj.mesh.position.clone().add(localMuzzle.applyQuaternion(enemyObj.mesh.quaternion));

  const playerPos = (state.isXR && cameraRig) ? cameraRig.position : state.position;
  const direction = new THREE.Vector3().subVectors(playerPos, spawnOrigin).normalize();
  const weaponBoltColor = wpn.color || cfg.weapon_color || enemyObj.weaponColor || '#38bdf8';
  const boltColorHex = parseInt(weaponBoltColor.replace('#', '0x'), 16) || 0x38bdf8;
  const rawWeaponDamageVal = parseFloat(wpn.damage ?? cfg.weapon_damage ?? enemyObj.weaponDmg);
  const weaponDamageVal = (Number.isFinite(rawWeaponDamageVal) && rawWeaponDamageVal > 0) ? rawWeaponDamageVal : 6;
  const weaponSpeedVal = parseInt(wpn.speed || cfg.weapon_speed || enemyObj.weaponSpeed || 480);

  // Weapon fire scaled relative to the size of the model
  const boltScale = THREE.MathUtils.clamp(shipScale * 0.85, 0.6, 2.5);

  let mesh;
  let geometryList = [];
  let materialList = [];
  let boltSpeed;
  let weaponType;

  // 2. Weapon Dimensions & Graphic Object (.glb / .obj / .gltf) handling with scale and size
  const wScale = (parseFloat(wpn?.scale !== undefined ? wpn.scale : (cfg.weapon_scale !== undefined ? cfg.weapon_scale : 1.0)) || 1.0) * boltScale;
  const wScaleX = parseFloat(wpn?.scale_x !== undefined ? wpn.scale_x : (cfg.weapon_scale_x !== undefined ? cfg.weapon_scale_x : 1.0)) || 1.0;
  const wScaleY = parseFloat(wpn?.scale_y !== undefined ? wpn.scale_y : (cfg.weapon_scale_y !== undefined ? cfg.weapon_scale_y : 1.0)) || 1.0;
  const wScaleZ = parseFloat(wpn?.scale_z !== undefined ? wpn.scale_z : (cfg.weapon_scale_z !== undefined ? cfg.weapon_scale_z : 1.0)) || 1.0;
  const wSizeX = parseFloat(wpn?.size_x !== undefined ? wpn.size_x : ((wpn?.dimensions && wpn.dimensions.x) !== undefined ? wpn.dimensions.x : (cfg.weapon_size_x !== undefined ? cfg.weapon_size_x : 1.0))) || 1.0;
  const wSizeY = parseFloat(wpn?.size_y !== undefined ? wpn.size_y : ((wpn?.dimensions && wpn.dimensions.y) !== undefined ? wpn.dimensions.y : (cfg.weapon_size_y !== undefined ? cfg.weapon_size_y : 1.0))) || 1.0;
  const wSizeZ = parseFloat(wpn?.size_z !== undefined ? wpn.size_z : ((wpn?.dimensions && wpn.dimensions.z) !== undefined ? wpn.dimensions.z : (cfg.weapon_size_z !== undefined ? cfg.weapon_size_z : 1.0))) || 1.0;
  const wDimensions = { x: wSizeX, y: wSizeY, z: wSizeZ };
  const wpnModelUrl = (wpn && (wpn.model_url || wpn.graphic_object || wpn.model_3d_url)) ? (wpn.model_url || wpn.graphic_object || wpn.model_3d_url).trim() : '';

  let fromPool = false;

  // Attempt to spawn enemy projectile from stage object pool
  if (currentStageObjectPool && typeof currentStageObjectPool.spawnEnemyWeapon === 'function') {
    const boltQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), direction);
    mesh = currentStageObjectPool.spawnEnemyWeapon(wpn, cfg, spawnOrigin, boltQuat, isMissile ? 'missile' : 'beam');
    if (mesh) {
      fromPool = true;
      mesh.scale.set(wScale * wScaleX * wSizeX, wScale * wScaleY * wSizeY, wScale * wScaleZ * wSizeZ);
      weaponType = isMissile ? 'missile' : (wpnModelUrl ? 'custom_model' : 'beam');
      boltSpeed = isMissile ? Math.max(22, Math.min(36, weaponSpeedVal * 0.065)) : Math.max(28, Math.min(48, weaponSpeedVal * 0.075));
      if (isMissile && audioMgr && typeof audioMgr.playEnemyMissile === 'function') {
        audioMgr.playEnemyMissile();
      } else if (audioMgr && typeof audioMgr.playEnemyLaser === 'function') {
        audioMgr.playEnemyLaser();
      }
    }
  }

  if (!fromPool) {
  if (wpnModelUrl && typeof load3DAssetModel === 'function') {
    weaponType = 'custom_model';
    const weaponGroup = new THREE.Group();
    weaponGroup.name = 'enemy_weapon_bolt';
    weaponGroup.userData.isEnemyBolt = true;
    weaponGroup.userData.isWeapon = true;
    weaponGroup.userData.isCombatGraphic = true;

    const light = new THREE.PointLight(boltColorHex, 4.0 * boltScale, 36 * boltScale);
    weaponGroup.add(light);
    weaponGroup.scale.set(wScale * wScaleX * wSizeX, wScale * wScaleY * wSizeY, wScale * wScaleZ * wSizeZ);
    weaponGroup.position.copy(spawnOrigin);
    weaponGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), direction);

    load3DAssetModel(wpnModelUrl, (clonedMesh) => {
      if (clonedMesh && weaponGroup.parent === scene) {
        weaponGroup.add(clonedMesh);
      } else if (clonedMesh) {
        disposeMeshHierarchy(clonedMesh);
      }
    });

    scene.add(weaponGroup);
    mesh = weaponGroup;
    boltSpeed = Math.max(20, Math.min(44, weaponSpeedVal * 0.07));

    if (audioMgr && typeof audioMgr.playEnemyLaser === 'function') {
      audioMgr.playEnemyLaser();
    }
  } else if (isMissile) {
    weaponType = 'missile';
    // 3D Guided Missile / Torpedo assembly
    const missileGroup = new THREE.Group();
    missileGroup.name = 'enemy_weapon_bolt';
    missileGroup.userData.isEnemyBolt = true;
    missileGroup.userData.isWeapon = true;
    missileGroup.userData.isCombatGraphic = true;

    // Missile Fuselage
    const bodyGeom = new THREE.CylinderGeometry(0.24, 0.4, 2.8, 8);
    bodyGeom.rotateX(Math.PI / 2);
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x2a2d34,
      metalness: 0.8,
      roughness: 0.3
    });
    const bodyMesh = new THREE.Mesh(bodyGeom, bodyMat);
    missileGroup.add(bodyMesh);

    // Warhead Tip (Bright glowing plasma cone)
    const tipGeom = new THREE.ConeGeometry(0.44, 1.1, 8);
    tipGeom.rotateX(-Math.PI / 2);
    tipGeom.translate(0, 0, -1.9);
    const tipMat = new THREE.MeshBasicMaterial({
      color: boltColorHex,
      transparent: true,
      opacity: 0.95
    });
    const tipMesh = new THREE.Mesh(tipGeom, tipMat);
    missileGroup.add(tipMesh);

    // 4 Stabilizer / Steering Fins
    const finGeom = new THREE.BoxGeometry(0.08, 1.4, 0.6);
    finGeom.translate(0, 0, 0.9);
    const finMat = new THREE.MeshStandardMaterial({ color: 0x475569 });
    const finH = new THREE.Mesh(finGeom, finMat);
    const finV = new THREE.Mesh(finGeom, finMat);
    finV.rotation.z = Math.PI / 2;
    missileGroup.add(finH, finV);

    // Rocket Exhaust Thruster Plume
    const plumeGeom = new THREE.ConeGeometry(0.34, 1.3, 8);
    plumeGeom.rotateX(Math.PI / 2);
    plumeGeom.translate(0, 0, 2.0);
    const plumeMat = new THREE.MeshBasicMaterial({
      color: 0xffaa00,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending
    });
    const plumeMesh = new THREE.Mesh(plumeGeom, plumeMat);
    missileGroup.add(plumeMesh);

    // Radiant point light
    const light = new THREE.PointLight(boltColorHex, 4.0 * boltScale, 32 * boltScale);
    light.position.set(0, 0, 0);
    missileGroup.add(light);

    missileGroup.scale.set(wScale * wScaleX * wSizeX, wScale * wScaleY * wSizeY, wScale * wScaleZ * wSizeZ);
    missileGroup.position.copy(spawnOrigin);
    missileGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), direction);
    scene.add(missileGroup);
    mesh = missileGroup;

    geometryList = [bodyGeom, tipGeom, finGeom, plumeGeom];
    materialList = [bodyMat, tipMat, finMat, plumeMat];

    // Visible flight speed: travels across ~24 units in ~1.0 second
    boltSpeed = Math.max(22, Math.min(36, weaponSpeedVal * 0.065));

    if (audioMgr && typeof audioMgr.playEnemyMissile === 'function') {
      audioMgr.playEnemyMissile();
    } else if (audioMgr && typeof audioMgr.playEnemyLaser === 'function') {
      audioMgr.playEnemyLaser();
    }
  } else {
    weaponType = 'beam';
    // High-Intensity Dual-Layer Laser Beam
    const beamGroup = new THREE.Group();
    beamGroup.name = 'enemy_weapon_bolt';
    beamGroup.userData.isEnemyBolt = true;
    beamGroup.userData.isWeapon = true;
    beamGroup.userData.isCombatGraphic = true;

    // Outer Glowing Plasma Sheath
    const sheathGeom = new THREE.CylinderGeometry(0.44, 0.58, 8.2, 8);
    sheathGeom.rotateX(Math.PI / 2);
    const sheathMat = new THREE.MeshBasicMaterial({
      color: boltColorHex,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending
    });
    const sheathMesh = new THREE.Mesh(sheathGeom, sheathMat);
    beamGroup.add(sheathMesh);

    // Inner White-Hot Laser Core
    const coreGeom = new THREE.CylinderGeometry(0.18, 0.28, 7.5, 8);
    coreGeom.rotateX(Math.PI / 2);
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.96
    });
    const coreMesh = new THREE.Mesh(coreGeom, coreMat);
    beamGroup.add(coreMesh);

    // Radiant point light
    const light = new THREE.PointLight(boltColorHex, 4.0 * boltScale, 36 * boltScale);
    light.position.set(0, 0, 0);
    beamGroup.add(light);

    beamGroup.scale.set(wScale * wScaleX * wSizeX, wScale * wScaleY * wSizeY, wScale * wScaleZ * wSizeZ);
    beamGroup.position.copy(spawnOrigin);
    beamGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), direction);
    scene.add(beamGroup);
    mesh = beamGroup;

    geometryList = [sheathGeom, coreGeom];
    materialList = [sheathMat, coreMat];

    // Visible flight speed: travels across ~24 units in ~0.8 second
    boltSpeed = Math.max(28, Math.min(48, weaponSpeedVal * 0.075));

    if (audioMgr && typeof audioMgr.playEnemyLaser === 'function') {
      audioMgr.playEnemyLaser();
    }
  }
  }

  const enemyDistAtFire = (enemyObj && enemyObj.mesh && playerPos)
    ? enemyObj.mesh.position.distanceTo(playerPos)
    : Infinity;
  const firedWithinRange = enemyDistAtFire <= WEAPON_MAX_RANGE_UNITS;

  enemyBolts.push({
    mesh,
    fromPool,
    spawnOrigin: spawnOrigin.clone(),
    prevPosition: spawnOrigin.clone(),
    distanceTraveled: 0,
    maxRangeKm: WEAPON_MAX_RANGE_KM,
    maxRangeUnits: WEAPON_MAX_RANGE_UNITS,
    sourceEnemy: enemyObj,
    enemyDistAtFireUnits: enemyDistAtFire,
    enemyDistAtFireKm: enemyDistAtFire * KM_PER_WORLD_UNIT,
    firedWithinRange,
    canHitPlayer: firedWithinRange,
    geometryList,
    materialList,
    direction,
    speed: boltSpeed,
    damage: weaponDamageVal,
    weaponId: (wpn && wpn.id) || '',
    weaponName: (wpn && wpn.name) || cfg.weapon_name || 'Plasma Pulse',
    weaponColor: weaponBoltColor,
    specialFx: (wpn && wpn.special_fx) || cfg.weapon_special_fx || 'cockpit_overlay_decals',
    specialFxFile: (wpn && wpn.special_fx_file) || cfg.weapon_special_fx_file || 'scene_images/screen_decals_spider_web_overlay_4.glb',
    specialFxType: (wpn && wpn.special_fx_type) || cfg.weapon_special_fx_type || 'overlay',
    scale: wScale,
    scale_x: wScaleX,
    scale_y: wScaleY,
    scale_z: wScaleZ,
    size_x: wSizeX,
    size_y: wSizeY,
    size_z: wSizeZ,
    dimensions: wDimensions,
    type: weaponType,
    spiralTime: Math.random() * Math.PI * 2,
    spawnTime: performance.now(),
    lifetime: 4.8
  });
}

function applyDamageToPlayer(rawDamage, weapon = null) {
  if (!state.hasStarted || state.isHyperWarping || state.isInvulnerable || state.isGameOver) return;
  // Weapon Range Gate (10,000 KM): enemy weapons fired from > 10,000 KM cannot hit or damage the player
  if (weapon && typeof weapon === 'object' && (weapon.canHitPlayer === false || weapon.firedWithinRange === false)) {
    return;
  }
  const parsedRawDamage = Number(rawDamage);
  let dmg = (Number.isFinite(parsedRawDamage) && parsedRawDamage > 0) ? parsedRawDamage : 8;
  const alreadyScaledForMobile = Boolean(
    (weapon && typeof weapon === 'object' && weapon.mobileDamageReduced) ||
    (weapon && typeof weapon === 'object' && weapon.sourceEnemy && weapon.sourceEnemy.config && weapon.sourceEnemy.config.mobileDamageReduced) ||
    (activeStageModule && activeStageModule.stageConfig && activeStageModule.stageConfig.mobileDamageReduced)
  );
  if (isMobileBalanceProfile() && !alreadyScaledForMobile) {
    dmg = Number((dmg * MOBILE_ENEMY_DAMAGE_MULTIPLIER).toFixed(4));
  }
  const shieldBefore = state.playerShield;
  const healthBefore = state.playerHealth;
  pendingCarryoverSessionForNextOverlay = null;

  // Requirement: Health does NOT deplete until the shield reaches 0%.
  // Deflector shield absorbs 100% of incoming damage first.
  if (state.playerShield > 0) {
    if (state.playerShield >= dmg) {
      state.playerShield -= dmg;
    } else {
      const leftover = dmg - state.playerShield;
      state.playerShield = 0;
      state.playerHealth = Math.max(0, state.playerHealth - leftover);
    }
  } else {
    // Shield is depleted (0%): Direct hull damage depletes health
    state.playerHealth = Math.max(0, state.playerHealth - dmg);
  }

  const shieldAfter = state.playerShield;
  const healthAfter = state.playerHealth;
  const maxShield = state.maxShield || 100;
  const maxHealth = state.maxHealth || 100;
  const handledByStageWrapper = Boolean(
    typeof window !== 'undefined' &&
    window.applyDamageToPlayer &&
    window.applyDamageToPlayer._inStageWrapper
  );

  // Trigger cockpit decal hit only when shield or health crosses the next 100% / availableDecals threshold
  ensureCockpitOverlayMounted((overlayMesh) => {
    if (!overlayMesh) return;
    if (!handledByStageWrapper) {
      if (typeof window !== 'undefined' && typeof window.triggerCockpitCracksHit === 'function') {
        window.triggerCockpitCracksHit(weapon || 'laser', 280, {
          shieldBefore,
          shieldAfter,
          healthBefore,
          healthAfter,
          maxShield,
          maxHealth
        });
      } else {
        const now = performance.now();
        const lastEval = weapon && typeof weapon === 'object' ? (weapon._decalEvaluatedAt || weapon._decalTriggeredAt || 0) : 0;
        const alreadyTriggered = Boolean(lastEval && (now - lastEval) < 50);
        if (!alreadyTriggered) {
          if (weapon && typeof weapon === 'object') {
            weapon._decalEvaluatedAt = now;
            weapon._decalTriggeredAt = now;
            weapon._decalTriggered = true;
          }
          const EPS = 1e-6;
          const decals = overlayMesh._cockpitDecals || (overlayMesh.userData && overlayMesh.userData.decals);
          const avail = decals
            ? ((decals.laserBurns ? decals.laserBurns.length : 0) +
               (decals.missileStrikes ? decals.missileStrikes.length : 0) +
               (decals.brokenCore ? 1 : 0) +
               (decals.brokenScreen ? 1 : 0)) || 18
            : 18;
          const stepPct = 100 / Math.max(1, avail);
          const tracker = overlayMesh._cockpitDecalThreshold || (typeof window !== 'undefined' && window.__cockpitDecalThreshold) || {
            anchorShieldPct: 100,
            anchorHealthPct: 100,
            lastObservedShieldPct: 100,
            lastObservedHealthPct: 100
          };
          const sBeforePct = Math.max(0, Math.min(100, (shieldBefore / maxShield) * 100));
          const sAfterPct = Math.max(0, Math.min(100, (shieldAfter / maxShield) * 100));
          const hBeforePct = Math.max(0, Math.min(100, (healthBefore / maxHealth) * 100));
          const hAfterPct = Math.max(0, Math.min(100, (healthAfter / maxHealth) * 100));
          if (sBeforePct > tracker.lastObservedShieldPct + EPS) tracker.anchorShieldPct = sBeforePct;
          if (hBeforePct > tracker.lastObservedHealthPct + EPS) tracker.anchorHealthPct = hBeforePct;
          let shouldTrigger = false;
          if (sAfterPct < sBeforePct - EPS) {
            const sDrop = tracker.anchorShieldPct - sAfterPct;
            if (sDrop >= stepPct - EPS) {
              const steps = Math.floor((sDrop + EPS) / stepPct);
              tracker.anchorShieldPct = Math.max(0, tracker.anchorShieldPct - steps * stepPct);
              shouldTrigger = true;
            }
          }
          if (hAfterPct < hBeforePct - EPS) {
            const hDrop = tracker.anchorHealthPct - hAfterPct;
            if (hDrop >= stepPct - EPS) {
              const steps = Math.floor((hDrop + EPS) / stepPct);
              tracker.anchorHealthPct = Math.max(0, tracker.anchorHealthPct - steps * stepPct);
              shouldTrigger = true;
            }
          }
          tracker.lastObservedShieldPct = sAfterPct;
          tracker.lastObservedHealthPct = hAfterPct;
          overlayMesh._cockpitDecalThreshold = tracker;
          if (typeof window !== 'undefined') window.__cockpitDecalThreshold = tracker;
          if (!state.isGameOver && sAfterPct >= 100 - EPS && hAfterPct >= 100 - EPS) {
            shouldTrigger = false;
            if (typeof clearCockpitDecalsIfFullDefense === 'function') {
              clearCockpitDecalsIfFullDefense(overlayMesh, sAfterPct, hAfterPct);
            }
          }
          if (shouldTrigger && typeof toggleRandomWeaponDecal === 'function') {
            toggleRandomWeaponDecal(overlayMesh, weapon || 'laser');
          }
        }
      }
    }
    // When shield reaches 0%, BrokenSpiderWeb Core decal turns on and remains on unless shield % increases back above 0%
    if (typeof toggleBrokenCoreDecal === 'function') {
      if (state.playerShield <= 0 || state.isGameOver || state.playerHealth <= 0) {
        toggleBrokenCoreDecal(overlayMesh, true);
      } else {
        toggleBrokenCoreDecal(overlayMesh, false);
      }
    }
  });

  // Red damage vignette hit flash
  const vignette = document.getElementById('damage-vignette');
  if (vignette) {
    vignette.style.opacity = '0.88';
    setTimeout(() => {
      vignette.style.opacity = '0';
    }, 180);
  }

  // Make the shield and health appear for one second each time the player takes a hit
  showShieldAndHealthOnHit(1000);

  // Cockpit camera shudder
  state.position.x += (Math.random() - 0.5) * 0.35;
  state.position.y += (Math.random() - 0.5) * 0.35;

  if (audioMgr && typeof audioMgr.playHit === 'function') {
    audioMgr.playHit();
  }

  updatePlayerDefenseHUD();

  // Requirement: if health energy is below 99% then uncollected shield powerups automatically disappear,
  // and if shield energy is above 1% then uncollected health powerups automatically disappear.
  if (typeof pruneUncollectedPowerupsByEnergyState === 'function') {
    pruneUncollectedPowerupsByEnergyState();
  }

  // Requirement: Game over when health reaches 0% with option to restart
  if (state.playerHealth <= 0) {
    triggerGameOver();
  }
}

function triggerGameOver() {
  if (state.isGameOver) return;
  clearWormholeStageCarryoverSession();
  state.isGameOver = true;
  state.hasStarted = false; // Halt combat and flight simulation immediately upon defeat
  state.playerHealth = 0;
  state.playerShield = 0;
  updatePlayerDefenseHUD();

  // Requirement: when game over appears destroy all remaining enemies and garbage collect before restarting the game
  destroyAllRemainingEnemies(false);
  despawnAllActivePowerups();
  cleanupAllWeaponsAndCombatGraphics();
  clearActiveSpecialEffects();

  // Requirement: when the game over screen appears if the crosshair has captured the mouse pointer automatically un capture it
  releaseCrosshairCapture('game-over');
  state.aimActive = false;
  state.aimMove.x = 0;
  state.aimMove.y = 0;
  state.touchActive = false;
  state.touchMove.x = 0;
  state.touchMove.y = 0;
  flightTouchId = null;
  aimTouchId = null;
  isMouseFlight = false;
  isMouseAim = false;
  if (aimStickKnob) aimStickKnob.style.transform = 'translate(0px, 0px)';
  if (touchStickKnob) touchStickKnob.style.transform = 'translate(0px, 0px)';
  cancelTurn();
  stopThrottle('GAME OVER');
  state.velocity.set(0, 0, 0);

  const mouseLockBtn = document.getElementById('btn-mouse-lock');
  if (mouseLockBtn) {
    mouseLockBtn.classList.remove('active');
    mouseLockBtn.textContent = '🎯 Capture Crosshair';
  }

  // When health reaches 0% Both BrokenSpiderWeb Core and Broken SpiderWeb Screen decals turn on for 4 seconds before the game over screen displays
  const stageCockpitAsset = (currentStageObjectPool && currentStageObjectPool.stageConfig && (
    (currentStageObjectPool.stageConfig.cockpit_overlay_object && (currentStageObjectPool.stageConfig.cockpit_overlay_object.model_3d_url || currentStageObjectPool.stageConfig.cockpit_overlay_object.model_url || currentStageObjectPool.stageConfig.cockpit_overlay_object.url))
    || currentStageObjectPool.stageConfig.cockpit_overlay_asset
    || (currentStageObjectPool.stageConfig.cockpit_overlay && (currentStageObjectPool.stageConfig.cockpit_overlay.model_3d_url || currentStageObjectPool.stageConfig.cockpit_overlay.model_url))
  ))
    || (typeof currentStageConfig !== 'undefined' && currentStageConfig && (
      (currentStageConfig.cockpit_overlay_object && (currentStageConfig.cockpit_overlay_object.model_3d_url || currentStageConfig.cockpit_overlay_object.model_url || currentStageConfig.cockpit_overlay_object.url))
      || currentStageConfig.cockpit_overlay_asset
      || (currentStageConfig.cockpit_overlay && (currentStageConfig.cockpit_overlay.model_3d_url || currentStageConfig.cockpit_overlay.model_url))
    ))
    || (typeof window !== 'undefined' && window.activeStageConfig && (
      (window.activeStageConfig.cockpit_overlay_object && (window.activeStageConfig.cockpit_overlay_object.model_3d_url || window.activeStageConfig.cockpit_overlay_object.model_url || window.activeStageConfig.cockpit_overlay_object.url))
      || window.activeStageConfig.cockpit_overlay_asset
      || (window.activeStageConfig.cockpit_overlay && (window.activeStageConfig.cockpit_overlay.model_3d_url || window.activeStageConfig.cockpit_overlay.model_url))
    ))
    || (typeof STAGE_REGISTRY !== 'undefined' && STAGE_REGISTRY[currentActiveStage] && STAGE_REGISTRY[currentActiveStage].cockpit_overlay_asset)
    || 'wormhole0/scene_images/screen_decals_spider_web_overlay_4.glb';

  const is3DModelAsset = /\.(glb|gltf|obj)($|\?)/i.test(stageCockpitAsset);

  let cracksOverlay = null;
  if (currentStageObjectPool && typeof currentStageObjectPool.getCockpitCracksOverlay === 'function') {
    cracksOverlay = currentStageObjectPool.getCockpitCracksOverlay(camera);
  } else if (typeof window !== 'undefined' && typeof window.getActiveCockpitCracksOverlay === 'function') {
    cracksOverlay = window.getActiveCockpitCracksOverlay();
  } else if (cockpitOverlayCamera || camera) {
    cracksOverlay = (cockpitOverlayCamera && (cockpitOverlayCamera.getObjectByName('cockpit_overlay_object') || cockpitOverlayCamera.getObjectByName('cockpit_cracks_overlay')))
      || (camera && (camera.getObjectByName('cockpit_overlay_object') || camera.getObjectByName('cockpit_cracks_overlay')));
  }

  // If 3D model asset (.glb/.gltf/.obj) and not yet instantiated, load and mount to host camera
  if (!cracksOverlay && is3DModelAsset && camera && typeof load3DAssetModel === 'function') {
    load3DAssetModel(stageCockpitAsset, (loadedModel) => {
      if (loadedModel) {
        if (typeof setupCockpitCracksHierarchy === 'function') {
          setupCockpitCracksHierarchy(loadedModel);
        } else if (typeof window !== 'undefined' && typeof window.setupCockpitOverlayHierarchy === 'function') {
          window.setupCockpitOverlayHierarchy(loadedModel);
        }
        loadedModel.name = 'cockpit_overlay_object';
        loadedModel.visible = true;
        const hostCam = getCockpitOverlayHostCamera(camera);
        if (hostCam) hostCam.add(loadedModel);
        activeCockpitOverlayRoot = loadedModel;
        if (typeof fitCockpitCracksToCamera === 'function') {
          fitCockpitCracksToCamera(loadedModel, camera);
        } else if (typeof window !== 'undefined' && typeof window.fitCockpitCracksToCamera === 'function') {
          window.fitCockpitCracksToCamera(loadedModel, camera);
        }
        if (typeof toggleGameOverDecals === 'function') {
          toggleGameOverDecals(loadedModel, 4000);
        }
      }
    });
  }

  if (cracksOverlay) {
    cracksOverlay.visible = true;
    if (typeof toggleGameOverDecals === 'function') {
      toggleGameOverDecals(cracksOverlay, 4000);
    }
    if (camera) {
      if (typeof fitCockpitCracksToCamera === 'function') {
        fitCockpitCracksToCamera(cracksOverlay, camera);
      } else if (typeof window !== 'undefined' && typeof window.fitCockpitCracksToCamera === 'function') {
        window.fitCockpitCracksToCamera(cracksOverlay, camera);
      }
    }
  }

  // Transparent overlay fallback across DOM cockpit window if 2D image asset configured
  const htmlOverlay = document.getElementById('cockpit-cracks-overlay');
  if (htmlOverlay) {
    if (!is3DModelAsset && stageCockpitAsset) {
      htmlOverlay.style.backgroundImage = `url("${stageCockpitAsset}")`;
    }
    htmlOverlay.style.opacity = '0.96';
  }

  if (typeof window !== 'undefined') {
    if (typeof window.triggerGameOverCockpitCracks === 'function') {
      try { window.triggerGameOverCockpitCracks(4000); } catch (e) {}
    }
    const redEdges = document.getElementById('cockpit-edges-red');
    if (redEdges) {
      redEdges.style.opacity = '1.0';
      if (activeGameOverRedEdgesTimeout) {
        clearTimeout(activeGameOverRedEdgesTimeout);
      }
      activeGameOverRedEdgesTimeout = setTimeout(() => {
        activeGameOverRedEdgesTimeout = null;
        if (state.isGameOver) {
          redEdges.style.opacity = '0';
        }
      }, 4000);
    }
  }

  // Delay the game over modal display for 4 seconds (4000 ms) so both BrokenSpiderWeb Core and Broken SpiderWeb Screen decals are displayed
  if (activeGameOverTimeout) {
    clearTimeout(activeGameOverTimeout);
    activeGameOverTimeout = null;
  }
  activeGameOverTimeout = setTimeout(() => {
    activeGameOverTimeout = null;
    if (!state.isGameOver) return;
    releaseCrosshairCapture('game-over-modal');

    // Show Game Over modal overlay
    const modal = document.getElementById('game-over-modal');
    if (modal) {
      const scoreEl = document.getElementById('game-over-score');
      const stageEl = document.getElementById('game-over-stage');
      const killsEl = document.getElementById('game-over-kills');
      if (scoreEl) scoreEl.textContent = state.score.toLocaleString();
      if (stageEl) stageEl.textContent = `Stage ${currentActiveStage}`;
      if (killsEl) killsEl.textContent = String(state.totalKills ? state.totalKills + state.stageKills : state.stageKills);
      modal.style.pointerEvents = 'auto';
      modal.style.display = 'flex';
      const btnRestart = document.getElementById('btn-restart-game');
      if (btnRestart) {
        btnRestart.disabled = false;
        btnRestart.style.pointerEvents = 'auto';
      }
    }

    if (audioMgr && typeof audioMgr.playOverheatAlert === 'function') {
      audioMgr.playOverheatAlert();
    }
  }, 4000);
}

let countdownTimerInterval = null;
let countdownCompletionTimeout = null;

/**
 * Handles Game Start & Restart countdown sequencing:
 * 1. Dismisses the beginning splash screen immediately.
 * 2. If phone is in portrait mode, displays the fullscreen rotate phone screen and waits for rotation to landscape.
 * 3. Once rotated to landscape (or if already in landscape), launches the 5-second countdown timer before engaging gameplay.
 */
function startCountdownAndLaunchGame(isRestart = false) {
  if (isRestart) {
    restartGame();
    return;
  }
  // Automatically enter mobile fullscreen (hiding Chrome border & controls) synchronously within the launch gesture
  if (isMobileAutoFullscreenEnabled()) {
    requestMobileAutoFullscreen('splash-launch');
  }
  clearWormholeStageCarryoverSession();
  if (countdownTimerInterval) {
    clearInterval(countdownTimerInterval);
    countdownTimerInterval = null;
  }
  if (countdownCompletionTimeout) {
    clearTimeout(countdownCompletionTimeout);
    countdownCompletionTimeout = null;
  }

  // Pre-countdown state normalization
  state.isPaused = false;
  state.isGameOver = false;
  state.hasStarted = false;
  state.isCountdownActive = false;
  document.body.classList.remove('game-paused');
  document.body.classList.remove('game-in-flight');
  const btnQuickPause = document.getElementById('btn-quick-pause');
  if (btnQuickPause) btnQuickPause.classList.remove('is-paused');

  // Dismiss beginning splash screen immediately so it doesn't block the rotate prompt or game
  const splashEl = document.getElementById('wormhole-splash-screen');
  if (splashEl && splashEl.parentNode) {
    splashEl.classList.add('splash-fade-out');
    setTimeout(() => {
      if (splashEl.parentNode) splashEl.remove();
    }, 400);
  }

  // Determine if on mobile/touch device in portrait mode
  const isPortraitMobile = isDeviceInPortrait() && (
    /Android|iPhone|iPad|iPod|Mobile|webOS|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
    ('ontouchstart' in window) ||
    (navigator.maxTouchPoints > 0) ||
    (window.innerWidth < window.innerHeight)
  );

  const rotatePrompt = document.getElementById('landscape-rotate-prompt');

  if (isPortraitMobile) {
    // Display the rotate phone screen
    if (rotatePrompt) {
      rotatePrompt.classList.remove('dismissed');
      rotatePrompt.classList.add('active');
      rotatePrompt.style.display = 'flex';
    }
    document.body.classList.remove('portrait-dismissed');

    let hasLaunched = false;
    const launchAfterRotate = () => {
      if (hasLaunched) return;
      hasLaunched = true;

      window.removeEventListener('resize', checkOrientationWithDelays);
      window.removeEventListener('orientationchange', checkOrientationWithDelays);
      if (screen.orientation && typeof screen.orientation.removeEventListener === 'function') {
        screen.orientation.removeEventListener('change', checkOrientationWithDelays);
      }

      if (rotatePrompt) {
        rotatePrompt.classList.remove('active');
        rotatePrompt.classList.add('dismissed');
        rotatePrompt.style.display = 'none';
      }
      document.body.classList.add('portrait-dismissed');

      // Start the 5-second mission countdown timer after rotating to landscape
      executeMissionCountdown(isRestart);
    };

    const checkOrientation = () => {
      if (isDeviceInLandscape()) {
        launchAfterRotate();
      }
    };

    const checkOrientationWithDelays = () => {
      checkOrientation();
      setTimeout(checkOrientation, 100);
      setTimeout(checkOrientation, 250);
      setTimeout(checkOrientation, 500);
    };

    window.addEventListener('resize', checkOrientationWithDelays);
    window.addEventListener('orientationchange', checkOrientationWithDelays);
    if (screen.orientation && typeof screen.orientation.addEventListener === 'function') {
      screen.orientation.addEventListener('change', checkOrientationWithDelays);
    }

    // If player taps 'Continue in Portrait' or 'X', dismiss prompt and start 5-second countdown
    const btnDismissRotate = document.getElementById('btn-dismiss-rotate');
    const btnCloseRotateTop = document.getElementById('btn-close-rotate-top');
    if (btnDismissRotate) {
      btnDismissRotate.onclick = (e) => {
        if (e) e.preventDefault();
        if (isMobileAutoFullscreenEnabled() && !state.mobileFullscreenUserExited && !getNativeFullscreenElement()) {
          requestMobileAutoFullscreen('rotate-dismiss');
        }
        launchAfterRotate();
      };
    }
    if (btnCloseRotateTop) {
      btnCloseRotateTop.onclick = (e) => {
        if (e) e.preventDefault();
        if (isMobileAutoFullscreenEnabled() && !state.mobileFullscreenUserExited && !getNativeFullscreenElement()) {
          requestMobileAutoFullscreen('rotate-dismiss');
        }
        launchAfterRotate();
      };
    }
    return;
  }

  // If already in landscape or on desktop, proceed directly to 5-second countdown
  executeMissionCountdown(isRestart);
}

function executeMissionCountdown(isRestart = false, expectedSeq = null) {
  const countdownSeq = (expectedSeq !== null && expectedSeq !== undefined)
    ? expectedSeq
    : activeStageTransitionSeq;

  if (countdownTimerInterval) {
    clearInterval(countdownTimerInterval);
    countdownTimerInterval = null;
  }
  if (countdownCompletionTimeout) {
    clearTimeout(countdownCompletionTimeout);
    countdownCompletionTimeout = null;
  }

  state.isCountdownActive = true;
  state.hasStarted = false; // Enemies and flight hold until countdown concludes
  state.lastFrameTime = performance.now();

  // Dismiss splash screen if active
  const splashEl = document.getElementById('wormhole-splash-screen');
  if (splashEl && splashEl.parentNode) {
    splashEl.classList.add('splash-fade-out');
    setTimeout(() => {
      if (splashEl.parentNode) splashEl.remove();
    }, 750);
  }

  if (audioMgr && !audioMgr.isInitialized) {
    try { audioMgr.init(); } catch (e) {}
  }
  lockLandscape();
  requestDeviceOrientation();
  centerWormholeOnScreen(true);

  const countdownOverlay = document.getElementById('game-countdown-overlay');
  const countdownText = document.getElementById('countdown-text-num');
  const ringBar = document.getElementById('countdown-ring-bar');
  const headerLabel = document.getElementById('countdown-header-label');
  const tipLabel = document.getElementById('countdown-tip-label');

  if (countdownOverlay) {
    countdownOverlay.style.display = '';
    countdownOverlay.classList.add('active');
  }

  state.isCountdownActive = true;
  state.hasStarted = false;
  state.isGameOver = false;
  state.isPaused = false;
  document.body.classList.remove('game-in-flight');
  document.body.classList.remove('game-paused');

  let remaining = 5;
  const totalSeconds = 5;
  const circumference = 408;

  const cancelStaleCountdown = () => {
    if (countdownTimerInterval) {
      clearInterval(countdownTimerInterval);
      countdownTimerInterval = null;
    }
    if (countdownCompletionTimeout) {
      clearTimeout(countdownCompletionTimeout);
      countdownCompletionTimeout = null;
    }
  };

  const finishCountdown = () => {
    countdownCompletionTimeout = null;
    if (countdownSeq !== activeStageTransitionSeq) {
      cancelStaleCountdown();
      return;
    }
    if (countdownOverlay) {
      countdownOverlay.classList.remove('active');
      countdownOverlay.style.display = 'none';
    }
    state.isGameOver = false;
    state.isPaused = false;
    state.isCountdownActive = false;
    state.hasStarted = true;
    state.waveSpawnInProgress = false;
    document.body.classList.add('game-in-flight');
    state.lastFrameTime = performance.now();
    centerWormholeOnScreen(true);

    // Generate fresh randomized 10-wave numbers for each stage play before launching Wave 1
    if (isRestart || state.wavePlanConsumed || !Array.isArray(state.stageWaves) || state.stageWaves.length !== STAGE_TOTAL_WAVES) {
      regenerateStageWavesForPlay(currentActiveStage);
    }
    state.currentWave = 0;
    state.waveStartTime = performance.now();
    state.waveCompleted = false;
    lastEnemySpawnCheckTime = performance.now();
    const api = getEngineApi();
    if (typeof activeStageWaveHandler === 'function') {
      try { activeStageWaveHandler(api, { now: performance.now(), activeEnemies: active3DEnemies }); } catch (e) {}
    }
    if (state.currentWave === 0 && active3DEnemies.length === 0) {
      const wave1Cfg = (state.stageWaves && state.stageWaves[0]) || generateRandomStageWaves(currentActiveStage)[0];
      spawnEnemyWaveFromPool(wave1Cfg.enemy_count, wave1Cfg);
    }
    if (state.currentWave === 0 && active3DEnemies.length > 0) {
      state.currentWave = 1;
      state.waveStartTime = performance.now();
    }

    // Ensure keyboard focus is restored and request crosshair capture if on desktop
    try {
      if (document.activeElement && document.activeElement.blur) {
        document.activeElement.blur();
      }
      window.focus();
      if (container) {
        container.tabIndex = 0;
        if (container.focus) container.focus();
      }
    } catch (e) {}
    if (!isMobileInUse()) {
      armDesktopPointerCaptureForStage('countdown-complete');
    }
  };

  const skipCountdown = () => {
    if (countdownSeq !== activeStageTransitionSeq) {
      cancelStaleCountdown();
      return;
    }
    if (state.isCountdownActive && remaining > 0) {
      remaining = 0;
      if (countdownTimerInterval) {
        clearInterval(countdownTimerInterval);
        countdownTimerInterval = null;
      }
      updateCountdownDisplay();
      if (countdownCompletionTimeout) {
        clearTimeout(countdownCompletionTimeout);
      }
      countdownCompletionTimeout = setTimeout(finishCountdown, 150);
    }
  };

  if (countdownOverlay) {
    countdownOverlay.onclick = (e) => {
      if (e && e.target && e.target.closest && e.target.closest('#btn-countdown-exit-fullscreen')) return;
      if (performance.now() - (state.lastSwipeLeftFullscreenExitAt || 0) < 350) return;
      skipCountdown();
    };
    countdownOverlay.ontouchend = (e) => {
      if (e && e.target && e.target.closest && e.target.closest('#btn-countdown-exit-fullscreen')) return;
      if (performance.now() - (state.lastSwipeLeftFullscreenExitAt || 0) < 350) return;
      if (e && e.cancelable) e.preventDefault();
      skipCountdown();
    };
  }

  const updateCountdownDisplay = () => {
    if (countdownSeq !== activeStageTransitionSeq) return;
    if (countdownText) {
      countdownText.textContent = remaining > 0 ? String(remaining) : 'GO!';
    }
    if (ringBar) {
      const progress = (totalSeconds - remaining) / totalSeconds;
      ringBar.style.strokeDashoffset = String(circumference * (1 - progress));
    }
    if (headerLabel) {
      headerLabel.textContent = isRestart ? 'MISSION RE-ENGAGEMENT' : 'MISSION LAUNCH IMMINENT';
    }
    if (tipLabel) {
      tipLabel.textContent = remaining > 2 ? 'CALIBRATING QUANTUM CORE' : 'ENGAGING THRUSTERS';
    }

    if (audioMgr && typeof audioMgr.playLaserBolt === 'function') {
      try { audioMgr.playLaserBolt(); } catch (e) {}
    }
  };

  updateCountdownDisplay();

  countdownTimerInterval = setInterval(() => {
    if (countdownSeq !== activeStageTransitionSeq) {
      cancelStaleCountdown();
      return;
    }
    remaining--;
    if (remaining > 0) {
      updateCountdownDisplay();
    } else {
      // Clear interval immediately when remaining reaches 0
      clearInterval(countdownTimerInterval);
      countdownTimerInterval = null;
      updateCountdownDisplay(); // Shows 'GO!'

      countdownCompletionTimeout = setTimeout(finishCountdown, 500);
    }
  }, 1000);
}

async function restartGame() {
  if (isRestartingMission) {
    console.log('[Wormhole XR Engine] Restart already in progress, ignoring duplicate trigger.');
    return;
  }
  const targetStage = currentActiveStage || 1;
  const mySeq = ++activeStageTransitionSeq;
  isRestartingMission = true;
  try {
    if (activeGameOverTimeout) {
      clearTimeout(activeGameOverTimeout);
      activeGameOverTimeout = null;
    }
    if (activeGameOverRedEdgesTimeout) {
      clearTimeout(activeGameOverRedEdgesTimeout);
      activeGameOverRedEdgesTimeout = null;
    }
    if (countdownTimerInterval) {
      clearInterval(countdownTimerInterval);
      countdownTimerInterval = null;
    }
    if (countdownCompletionTimeout) {
      clearTimeout(countdownCompletionTimeout);
      countdownCompletionTimeout = null;
    }
    const modal = document.getElementById('game-over-modal');
    if (modal) modal.style.display = 'none';

    // Immediately transition flags so no stale Game Over state or combat ticks interfere
    state.isGameOver = false;
    state.isPaused = false;
    state.hasStarted = false;
    state.isCountdownActive = true;

    // Show countdown overlay immediately for instant visual feedback while stage resets
    const stageName = (STAGE_REGISTRY[targetStage] && STAGE_REGISTRY[targetStage].name) || `Stage ${targetStage}`;
    const countdownOverlay = document.getElementById('game-countdown-overlay');
    const countdownText = document.getElementById('countdown-text-num');
    const headerLabel = document.getElementById('countdown-header-label');
    const tipLabel = document.getElementById('countdown-tip-label');
    if (countdownOverlay) {
      countdownOverlay.onclick = null;
      countdownOverlay.ontouchend = null;
      countdownOverlay.style.display = '';
      countdownOverlay.classList.add('active');
    }
    if (countdownText) countdownText.textContent = '5';
    if (headerLabel) headerLabel.textContent = 'MISSION RE-ENGAGEMENT';
    if (tipLabel) tipLabel.textContent = `STAGE ${targetStage}: ${stageName.toUpperCase()} — REINITIALIZING...`;

    let resetRes = null;
    try {
      resetRes = await abortCurrentStageAndStartFresh(targetStage, {
        launchImmediately: false,
        transitionSeq: mySeq
      });
    } catch (abortErr) {
      console.error('[Wormhole XR Engine] Stage reset encountered error during restart, forcing clean recovery:', abortErr);
      state.playerShield = 100;
      state.playerHealth = 100;
      state.score = 0;
      state.stageKills = 0;
      state.totalKills = 0;
      state.currentWave = 0;
      state.waveSpawnInProgress = false;
      destroyAllRemainingEnemies(false);
      updatePlayerDefenseHUD();
    }

    if (mySeq !== activeStageTransitionSeq || (resetRes && resetRes.aborted)) {
      console.log(`[Wormhole XR Engine] Restart for Stage ${targetStage} superseded by newer stage transition.`);
      return;
    }

    executeMissionCountdown(true, mySeq);
  } finally {
    isRestartingMission = false;
  }
}

function quitGame() {
  clearWormholeStageCarryoverSession();
  window.location.href = 'https://calmchessgames.com';
}

function triggerEnemyExplosion(position, config = {}) {
  if (!scene) return;
  // Replaced legacy destruct particles with the pooled 3D hexagon `destruct` decal across all stages & devices
  const scale = Math.max(0.1, Math.min(5.0, parseFloat((config && (config.scale || config.destruction_particle_scale)) || 1.0)));
  if (currentStageObjectPool && typeof currentStageObjectPool.spawnDestructDecal === 'function') {
    currentStageObjectPool.spawnDestructDecal(null, config || {}, { position, scale, loop: false });
  } else {
    fallbackSceneDecalPoolsMgr = getOrCreateSceneDecalPoolsManager(scene);
    if (fallbackSceneDecalPoolsMgr) {
      fallbackSceneDecalPoolsMgr.spawnDestruct(null, config || {}, { position, scale, loop: false });
    }
  }

  if (audioMgr && typeof audioMgr.playExplosion === 'function') {
    audioMgr.playExplosion();
  }
}

// -----------------------------------------------------------------------------
// ENEMY DESTRUCTION PARTICLE ASSETS (PROCEDURAL & CUSTOM GLTF)
// -----------------------------------------------------------------------------
const debrisGLTFCache = new Map();
const activeExplosionIntervals = [];
const activeExplosionObjects = [];

function registerExplosionObject(obj) {
  if (obj) {
    obj.userData.isExplosion = true;
    obj.userData.isCombatGraphic = true;
    if (!activeExplosionObjects.includes(obj)) {
      activeExplosionObjects.push(obj);
    }
  }
  return obj;
}

function removeExplosionObject(obj) {
  if (!obj) return;
  const idx = activeExplosionObjects.indexOf(obj);
  if (idx !== -1) activeExplosionObjects.splice(idx, 1);
}

function registerExplosionInterval(fn, delayMs) {
  let interval = null;
  interval = setInterval(() => {
    fn(interval);
  }, delayMs);
  activeExplosionIntervals.push(interval);
  return interval;
}

function clearExplosionInterval(interval) {
  if (interval) {
    clearInterval(interval);
    const idx = activeExplosionIntervals.indexOf(interval);
    if (idx !== -1) activeExplosionIntervals.splice(idx, 1);
  }
}

function clearAllActiveExplosionIntervals() {
  for (let i = activeExplosionIntervals.length - 1; i >= 0; i--) {
    try {
      clearInterval(activeExplosionIntervals[i]);
    } catch (e) {}
  }
  activeExplosionIntervals.length = 0;
}

function clearAllActiveExplosions() {
  clearAllActiveExplosionIntervals();
  if (currentStageObjectPool && typeof currentStageObjectPool.despawnAllDecals === 'function') {
    currentStageObjectPool.despawnAllDecals();
  }
  if (fallbackSceneDecalPoolsMgr && typeof fallbackSceneDecalPoolsMgr.despawnAll === 'function') {
    fallbackSceneDecalPoolsMgr.despawnAll();
  }
  for (let i = activeExplosionObjects.length - 1; i >= 0; i--) {
    const obj = activeExplosionObjects[i];
    if (obj) {
      if (scene) scene.remove(obj);
      disposeMeshHierarchy(obj);
    }
  }
  activeExplosionObjects.length = 0;
}

function spawnGLTFDebrisExplosion(position, url, count, scale, colorHex, colorStr) {
  const shardCount = Math.min(count, 28);
  const spawnShards = (templateScene) => {
    const shardsGroup = new THREE.Group();
    const shards = [];

    for (let i = 0; i < shardCount; i++) {
      const shard = templateScene.clone(true);
      shard.position.copy(position);
      const shardScale = (0.2 + Math.random() * 0.4) * scale;
      shard.scale.set(shardScale, shardScale, shardScale);

      // Random outward velocity vector
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 55 * scale,
        (Math.random() - 0.5) * 55 * scale,
        (Math.random() - 0.5) * 55 * scale
      );
      // Random angular tumble velocity
      const angVel = new THREE.Vector3(
        (Math.random() - 0.5) * 12,
        (Math.random() - 0.5) * 12,
        (Math.random() - 0.5) * 12
      );

      shardsGroup.add(shard);
      shards.push({ mesh: shard, vel, angVel });
    }
    shardsGroup.name = 'gltf_debris_shards';
    registerExplosionObject(shardsGroup);
    scene.add(shardsGroup);

    const startTime = performance.now();
    const interval = registerExplosionInterval((timerId) => {
      const elapsed = (performance.now() - startTime) * 0.001;
      const dt = 0.03;

      for (let i = 0; i < shards.length; i++) {
        const s = shards[i];
        s.mesh.position.addScaledVector(s.vel, dt);
        s.mesh.rotation.x += s.angVel.x * dt;
        s.mesh.rotation.y += s.angVel.y * dt;
        s.mesh.rotation.z += s.angVel.z * dt;
        s.vel.multiplyScalar(0.97); // Drag
      }

      if (elapsed > 1.2) {
        clearExplosionInterval(timerId);
        removeExplosionObject(shardsGroup);
        scene.remove(shardsGroup);
        disposeMeshHierarchy(shardsGroup);
      }
    }, 30);
  };

  load3DAssetModel(
    url,
    (loadedScene) => {
      spawnShards(loadedScene);
    },
    (err) => {
      console.warn(`[DestructionAsset] Failed to load 3D debris from '${url}', falling back to procedural debris cloud:`, err);
      spawnDebrisCloudExplosion(position, count, scale, colorHex);
    }
  );
}

function spawnPlasmaShatterExplosion(position, count, scale, colorHex) {
  if (typeof week5Explosions !== 'undefined' && week5Explosions && typeof week5Explosions.burst === 'function') {
    week5Explosions.burst(position, { scale: scale || 1.15, colorHex });
    return;
  }
  // Expanding Shockwave Ring
  const ringGeom = new THREE.RingGeometry(0.3 * scale, 1.2 * scale, 32);
  const ringMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending
  });
  const ring = new THREE.Mesh(ringGeom, ringMat);
  ring.name = 'plasma_shockwave_ring';
  ring.position.copy(position);
  ring.rotation.x = Math.PI / 2;
  registerExplosionObject(ring);
  scene.add(ring);

  // Plasma fireballs point cloud
  const geom = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  const velocities = [];

  for (let i = 0; i < count; i++) {
    positions[i * 3] = position.x;
    positions[i * 3 + 1] = position.y;
    positions[i * 3 + 2] = position.z;
    velocities.push(new THREE.Vector3(
      (Math.random() - 0.5) * 60 * scale,
      (Math.random() - 0.5) * 60 * scale,
      (Math.random() - 0.5) * 60 * scale
    ));
  }
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const mat = new THREE.PointsMaterial({
    color: colorHex,
    size: 3.5 * scale,
    transparent: true,
    opacity: 1.0,
    blending: THREE.AdditiveBlending
  });
  const points = new THREE.Points(geom, mat);
  points.name = 'plasma_points_cloud';
  registerExplosionObject(points);
  scene.add(points);

  const startTime = performance.now();
  const interval = registerExplosionInterval((timerId) => {
    const elapsed = (performance.now() - startTime) * 0.001;
    const posAttr = points.geometry.attributes.position;
    for (let i = 0; i < count; i++) {
      posAttr.array[i * 3] += velocities[i].x * 0.035;
      posAttr.array[i * 3 + 1] += velocities[i].y * 0.035;
      posAttr.array[i * 3 + 2] += velocities[i].z * 0.035;
    }
    posAttr.needsUpdate = true;
    points.material.opacity = Math.max(0, 1.0 - elapsed * 1.5);

    // Expand shockwave ring
    const ringScale = 1.0 + elapsed * 16.0 * scale;
    ring.scale.set(ringScale, ringScale, 1.0);
    ring.material.opacity = Math.max(0, 0.95 - elapsed * 1.8);

    if (elapsed > 0.75) {
      clearExplosionInterval(timerId);
      removeExplosionObject(points);
      removeExplosionObject(ring);
      scene.remove(points);
      scene.remove(ring);
      geom.dispose();
      mat.dispose();
      ringGeom.dispose();
      ringMat.dispose();
    }
  }, 25);
}

function spawnQuantumImplosionExplosion(position, count, scale, colorHex) {
  if (typeof week5Explosions !== 'undefined' && week5Explosions && typeof week5Explosions.burst === 'function') {
    week5Explosions.burst(position, { scale: (scale || 1.0) * 1.25, colorHex });
    return;
  }
  const geom = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  const targetVelocities = [];

  // Spawn particles on outer sphere and pull inward first, then blast outward
  for (let i = 0; i < count; i++) {
    const u = Math.random();
    const v = Math.random();
    const theta = u * 2.0 * Math.PI;
    const phi = Math.acos(2.0 * v - 1.0);
    const r = (1.5 + Math.random() * 3.5) * scale;
    const sinPhi = Math.sin(phi);

    positions[i * 3] = position.x + r * sinPhi * Math.cos(theta);
    positions[i * 3 + 1] = position.y + r * sinPhi * Math.sin(theta);
    positions[i * 3 + 2] = position.z + r * Math.cos(phi);

    targetVelocities.push(new THREE.Vector3(
      (Math.random() - 0.5) * 80 * scale,
      (Math.random() - 0.5) * 80 * scale,
      (Math.random() - 0.5) * 80 * scale
    ));
  }
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const mat = new THREE.PointsMaterial({
    color: colorHex,
    size: 2.8 * scale,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending
  });
  const points = new THREE.Points(geom, mat);
  points.name = 'quantum_points_cloud';
  registerExplosionObject(points);
  scene.add(points);

  const startTime = performance.now();
  let exploded = false;

  const interval = registerExplosionInterval((timerId) => {
    const elapsed = (performance.now() - startTime) * 0.001;
    const posAttr = points.geometry.attributes.position;

    if (elapsed < 0.16) {
      // Phase 1: Inward implosion toward epicenter
      for (let i = 0; i < count; i++) {
        posAttr.array[i * 3] += (position.x - posAttr.array[i * 3]) * 0.22;
        posAttr.array[i * 3 + 1] += (position.y - posAttr.array[i * 3 + 1]) * 0.22;
        posAttr.array[i * 3 + 2] += (position.z - posAttr.array[i * 3 + 2]) * 0.22;
      }
    } else {
      // Phase 2: Quantum flash burst outwards
      if (!exploded) {
        exploded = true;
        mat.size = 4.2 * scale;
      }
      for (let i = 0; i < count; i++) {
        posAttr.array[i * 3] += targetVelocities[i].x * 0.04;
        posAttr.array[i * 3 + 1] += targetVelocities[i].y * 0.04;
        posAttr.array[i * 3 + 2] += targetVelocities[i].z * 0.04;
      }
      mat.opacity = Math.max(0, 1.0 - (elapsed - 0.16) * 1.8);
    }
    posAttr.needsUpdate = true;

    if (elapsed > 0.8) {
      clearExplosionInterval(timerId);
      removeExplosionObject(points);
      scene.remove(points);
      geom.dispose();
      mat.dispose();
    }
  }, 25);
}

function spawnDebrisCloudExplosion(position, count, scale, colorHex) {
  if (typeof week5Explosions !== 'undefined' && week5Explosions && typeof week5Explosions.burst === 'function') {
    week5Explosions.burst(position, { scale: scale || 1.0, colorHex });
    return;
  }
  const debrisGroup = new THREE.Group();
  debrisGroup.name = 'debris_cloud_group';
  registerExplosionObject(debrisGroup);
  const shards = [];
  const shardCount = Math.min(count, 22);

  const shardMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    metalness: 0.8,
    roughness: 0.3,
    emissive: colorHex,
    emissiveIntensity: 0.35
  });

  for (let i = 0; i < shardCount; i++) {
    const isTetra = (i % 2 === 0);
    const sGeom = isTetra 
      ? new THREE.TetrahedronGeometry((0.25 + Math.random() * 0.35) * scale)
      : new THREE.BoxGeometry((0.3 + Math.random() * 0.3) * scale, (0.15 + Math.random() * 0.2) * scale, (0.4 + Math.random() * 0.3) * scale);
    
    const mesh = new THREE.Mesh(sGeom, shardMat);
    mesh.position.copy(position);
    debrisGroup.add(mesh);

    shards.push({
      mesh,
      vel: new THREE.Vector3(
        (Math.random() - 0.5) * 45 * scale,
        (Math.random() - 0.5) * 45 * scale,
        (Math.random() - 0.5) * 45 * scale
      ),
      angVel: new THREE.Vector3(
        (Math.random() - 0.5) * 10,
        (Math.random() - 0.5) * 10,
        (Math.random() - 0.5) * 10
      )
    });
  }
  scene.add(debrisGroup);

  const startTime = performance.now();
  const interval = registerExplosionInterval((timerId) => {
    const elapsed = (performance.now() - startTime) * 0.001;
    const dt = 0.03;

    for (let i = 0; i < shards.length; i++) {
      const s = shards[i];
      s.mesh.position.addScaledVector(s.vel, dt);
      s.mesh.rotation.x += s.angVel.x * dt;
      s.mesh.rotation.y += s.angVel.y * dt;
      s.mesh.rotation.z += s.angVel.z * dt;
      s.vel.multiplyScalar(0.96);
    }
    shardMat.opacity = Math.max(0, 1.0 - elapsed * 1.3);

    if (elapsed > 0.85) {
      clearExplosionInterval(timerId);
      removeExplosionObject(debrisGroup);
      scene.remove(debrisGroup);
      disposeMeshHierarchy(debrisGroup);
      shardMat.dispose();
    }
  }, 25);
}

function spawnSparksBurstExplosion(position, count, scale, colorHex) {
  if (typeof week5Explosions !== 'undefined' && week5Explosions && typeof week5Explosions.burst === 'function') {
    week5Explosions.burst(position, { scale: (scale || 1.0) * 0.9, colorHex });
    return;
  }
  const geom = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  const velocities = [];

  for (let i = 0; i < count; i++) {
    positions[i * 3] = position.x;
    positions[i * 3 + 1] = position.y;
    positions[i * 3 + 2] = position.z;
    velocities.push(new THREE.Vector3(
      (Math.random() - 0.5) * 50 * scale,
      (Math.random() - 0.5) * 50 * scale,
      (Math.random() - 0.5) * 50 * scale
    ));
  }
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const mat = new THREE.PointsMaterial({
    color: colorHex,
    size: 2.2 * scale,
    transparent: true,
    opacity: 1.0,
    blending: THREE.AdditiveBlending
  });

  const points = new THREE.Points(geom, mat);
  points.name = 'sparks_burst_cloud';
  registerExplosionObject(points);
  scene.add(points);

  const startTime = performance.now();
  const interval = registerExplosionInterval((timerId) => {
    const elapsed = (performance.now() - startTime) * 0.001;
    const posAttr = points.geometry.attributes.position;
    for (let i = 0; i < count; i++) {
      posAttr.array[i * 3] += velocities[i].x * 0.04;
      posAttr.array[i * 3 + 1] += velocities[i].y * 0.04;
      posAttr.array[i * 3 + 2] += velocities[i].z * 0.04;
    }
    posAttr.needsUpdate = true;
    points.material.opacity = Math.max(0, 1.0 - elapsed * 1.6);

    if (elapsed > 0.65) {
      clearExplosionInterval(timerId);
      removeExplosionObject(points);
      scene.remove(points);
      geom.dispose();
      mat.dispose();
    }
  }, 25);
}

// =============================================================================
// QUICK SPECIAL EFFECTS SYSTEM FOR XR (ATTACHED TO 3D MESHES & GLTF)
// =============================================================================
const activeSpecialEffects = [];

function attachQuickEffectsToMesh(targetMesh, config = {}) {
  if (!targetMesh) return;
  const primary = config.quick_effect_primary || 'none';
  const secondary = config.quick_effect_secondary || 'none';
  if (primary === 'none' && secondary === 'none') return;

  const colorHex = parseInt((config.quick_effect_color || config.color_hex || config.color || '#00f0ff').replace('#', '0x'), 16) || 0x00f0ff;
  const intensity = Math.max(0.1, Math.min(5.0, parseFloat(config.quick_effect_intensity || 1.0)));
  const speed = Math.max(0.2, Math.min(5.0, parseFloat(config.quick_effect_speed || 1.0)));
  const dims = targetMesh.userData.dimensions || { scale: 1.0, length: 3.0, height: 1.5, depth: 3.0, radius: 1.0 };

  const container = new THREE.Group();
  container.name = 'quick_effects_container';
  targetMesh.add(container);

  const effectInstances = [];

  [primary, secondary].forEach(eff => {
    if (eff && eff !== 'none') {
      const obj = createQuickEffectObject(eff, colorHex, intensity, speed, dims);
      if (obj) {
        container.add(obj.mesh);
        effectInstances.push(obj);
      }
    }
  });

  if (effectInstances.length > 0) {
    activeSpecialEffects.push({
      parent: targetMesh,
      container,
      effects: effectInstances,
      update: (delta, time) => {
        effectInstances.forEach(e => e.update(delta, time));
      },
      isAlive: () => {
        return targetMesh.parent !== null && targetMesh.parent !== undefined;
      },
      dispose: () => {
        targetMesh.remove(container);
        disposeMeshHierarchy(container);
      }
    });
  }
}

function createQuickEffectObject(effectName, colorHex, intensity, speed, dims) {
  const r = (dims.radius || 1.2) * (dims.scale || 1.0);
  const depth = (dims.depth || 3.0) * (dims.scale || 1.0);

  if (effectName === 'plasma_aura') {
    const geom = new THREE.SphereGeometry(r * 1.35, 16, 16);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.32 * intensity,
      wireframe: false,
      blending: THREE.AdditiveBlending
    });
    const mesh = new THREE.Mesh(geom, mat);
    return {
      mesh,
      update: (delta, time) => {
        const pulse = 1.0 + Math.sin(time * 3.8 * speed) * 0.12 * intensity;
        mesh.scale.set(pulse, pulse, pulse);
        mesh.rotation.y += delta * 0.5 * speed;
      }
    };
  }

  if (effectName === 'sparks_burst') {
    const count = 24;
    const geom = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * r * 2.2;
      pos[i * 3 + 1] = (Math.random() - 0.5) * r * 2.2;
      pos[i * 3 + 2] = (Math.random() - 0.5) * depth;
    }
    geom.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: colorHex,
      size: 2.0 * intensity,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending
    });
    const mesh = new THREE.Points(geom, mat);
    return {
      mesh,
      update: (delta, time) => {
        mesh.rotation.z += delta * 2.5 * speed;
        const attr = mesh.geometry.attributes.position;
        for (let i = 0; i < count; i++) {
          attr.array[i * 3] += (Math.random() - 0.5) * 0.15 * speed;
          attr.array[i * 3 + 1] += (Math.random() - 0.5) * 0.15 * speed;
        }
        attr.needsUpdate = true;
      }
    };
  }

  if (effectName === 'tachyon_trail' || effectName === 'engine_ion_thrust') {
    const count = 30;
    const geom = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * r * 0.4;
      pos[i * 3 + 1] = (Math.random() - 0.5) * r * 0.4;
      pos[i * 3 + 2] = (i / count) * depth * 2.2; // Stream backward (+Z relative to forward flight)
    }
    geom.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: colorHex,
      size: 2.4 * intensity,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending
    });
    const mesh = new THREE.Points(geom, mat);
    return {
      mesh,
      update: (delta, time) => {
        const attr = mesh.geometry.attributes.position;
        for (let i = 0; i < count; i++) {
          attr.array[i * 3 + 2] += delta * 15.0 * speed;
          if (attr.array[i * 3 + 2] > depth * 3.5) {
            attr.array[i * 3 + 2] = depth * 0.2;
          }
        }
        attr.needsUpdate = true;
      }
    };
  }

  if (effectName === 'quantum_phase_glow') {
    const geom = new THREE.IcosahedronGeometry(r * 1.25, 1);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      wireframe: false,
      transparent: true,
      opacity: 0.45 * intensity,
      blending: THREE.AdditiveBlending
    });
    const mesh = new THREE.Mesh(geom, mat);
    return {
      mesh,
      update: (delta, time) => {
        mesh.rotation.x += delta * 1.2 * speed;
        mesh.rotation.y -= delta * 1.5 * speed;
        mat.opacity = (0.35 + Math.sin(time * 4.0 * speed) * 0.25) * intensity;
      }
    };
  }

  if (effectName === 'energy_shield_pulse') {
    const geom = new THREE.SphereGeometry(r * 1.4, 24, 24);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.22 * intensity,
      blending: THREE.AdditiveBlending
    });
    const mesh = new THREE.Mesh(geom, mat);
    return {
      mesh,
      update: (delta, time) => {
        const pulse = 1.0 + Math.abs(Math.sin(time * 2.5 * speed)) * 0.25 * intensity;
        mesh.scale.set(pulse, pulse, pulse);
        mat.opacity = (0.15 + (1.0 - (pulse - 1.0)) * 0.3) * intensity;
      }
    };
  }

  if (effectName === 'arc_lightning') {
    const segments = 12;
    const geom = new THREE.BufferGeometry();
    const pos = new Float32Array(segments * 2 * 3);
    geom.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.LineBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.85 * intensity,
      blending: THREE.AdditiveBlending
    });
    const mesh = new THREE.LineSegments(geom, mat);
    let lastJitter = 0;
    return {
      mesh,
      update: (delta, time) => {
        if (time - lastJitter > 0.08 / speed) {
          lastJitter = time;
          const attr = mesh.geometry.attributes.position;
          for (let i = 0; i < segments; i++) {
            const idx1 = i * 2;
            const idx2 = i * 2 + 1;
            attr.array[idx1 * 3] = (Math.random() - 0.5) * r * 1.8;
            attr.array[idx1 * 3 + 1] = (Math.random() - 0.5) * r * 1.8;
            attr.array[idx1 * 3 + 2] = (Math.random() - 0.5) * depth * 1.2;

            attr.array[idx2 * 3] = attr.array[idx1 * 3] + (Math.random() - 0.5) * r * 0.8;
            attr.array[idx2 * 3 + 1] = attr.array[idx1 * 3 + 1] + (Math.random() - 0.5) * r * 0.8;
            attr.array[idx2 * 3 + 2] = attr.array[idx1 * 3 + 2] + (Math.random() - 0.5) * r * 0.8;
          }
          attr.needsUpdate = true;
          mat.opacity = (Math.random() > 0.3 ? 0.9 : 0.2) * intensity;
        }
      }
    };
  }

  if (effectName === 'strobe_beacon') {
    const beaconGroup = new THREE.Group();
    const flareGeom = new THREE.SphereGeometry(0.25 * intensity, 8, 8);
    const flareMat = new THREE.MeshBasicMaterial({ color: colorHex, blending: THREE.AdditiveBlending });
    const b1 = new THREE.Mesh(flareGeom, flareMat);
    const b2 = new THREE.Mesh(flareGeom, flareMat);
    b1.position.set(-r * 1.2, 0, 0);
    b2.position.set(r * 1.2, 0, 0);
    beaconGroup.add(b1, b2);
    return {
      mesh: beaconGroup,
      update: (delta, time) => {
        const strobe = Math.floor(time * 3.5 * speed) % 2 === 0;
        b1.visible = strobe;
        b2.visible = !strobe;
      }
    };
  }

  // Fallback: photonic_sparkles / gravitational_vortex
  const pCount = 20;
  const pGeom = new THREE.BufferGeometry();
  const pPos = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {
    const ang = (i / pCount) * Math.PI * 2;
    pPos[i * 3] = Math.cos(ang) * r * 1.3;
    pPos[i * 3 + 1] = Math.sin(ang) * r * 1.3;
    pPos[i * 3 + 2] = (Math.random() - 0.5) * depth;
  }
  pGeom.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const pMat = new THREE.PointsMaterial({
    color: colorHex,
    size: 2.2 * intensity,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending
  });
  const mesh = new THREE.Points(pGeom, pMat);
  return {
    mesh,
    update: (delta, time) => {
      mesh.rotation.z += delta * 1.8 * speed;
      mesh.rotation.x += delta * 0.4 * speed;
    }
  };
}

function updateActiveSpecialEffects(delta, time) {
  for (let i = activeSpecialEffects.length - 1; i >= 0; i--) {
    if (i >= activeSpecialEffects.length) continue;
    const fx = activeSpecialEffects[i];
    if (!fx) {
      activeSpecialEffects.splice(i, 1);
      continue;
    }
    if (!fx.isAlive()) {
      fx.dispose();
      const curFxIdx = (activeSpecialEffects[i] === fx) ? i : activeSpecialEffects.indexOf(fx);
      if (curFxIdx !== -1) activeSpecialEffects.splice(curFxIdx, 1);
    } else {
      fx.update(delta, time);
    }
  }
}

// -----------------------------------------------------------------------------
// WORMHOLE SINGULARITY QUICK EFFECTS & CUSTOM IMAGE ASSETS
// -----------------------------------------------------------------------------
let wormholeEnvEffectGroup = null;
let customEnvironmentCoronaSprite = null;

function attachWormholeEnvironmentQuickEffects(activeEnv) {
  if (!activeEnv || !scene) return;
  if (!wormholeEnvEffectGroup) {
    wormholeEnvEffectGroup = new THREE.Group();
    wormholeEnvEffectGroup.name = 'wormhole_environment_fx';
    scene.add(wormholeEnvEffectGroup);
  }

  // Clear existing effects from group
  while (wormholeEnvEffectGroup.children.length > 0) {
    const c = wormholeEnvEffectGroup.children[0];
    wormholeEnvEffectGroup.remove(c);
    disposeMeshHierarchy(c);
  }

  const primary = activeEnv.quick_effect_primary || 'none';
  const secondary = activeEnv.quick_effect_secondary || 'none';
  if (primary === 'none' && secondary === 'none') return;

  const colorHex = parseInt((activeEnv.quick_effect_color || activeEnv.color_primary || '#00f0ff').replace('#', '0x'), 16) || 0x00f0ff;
  const intensity = Math.max(0.1, Math.min(5.0, parseFloat(activeEnv.quick_effect_intensity || 1.0)));
  const speed = Math.max(0.2, Math.min(5.0, parseFloat(activeEnv.quick_effect_speed || 1.0)));
  const dims = {
    radius: (activeEnv.event_horizon_radius || 7.5) * 1.1,
    scale: activeEnv.scale || 1.0,
    depth: (activeEnv.accretion_disk_radius || 38.0) * 0.5
  };

  const effectInstances = [];
  [primary, secondary].forEach(eff => {
    if (eff && eff !== 'none') {
      const obj = createQuickEffectObject(eff, colorHex, intensity, speed, dims);
      if (obj) {
        wormholeEnvEffectGroup.add(obj.mesh);
        effectInstances.push(obj);
      }
    }
  });

  if (effectInstances.length > 0) {
    activeSpecialEffects.push({
      parent: wormholeEnvEffectGroup,
      container: wormholeEnvEffectGroup,
      effects: effectInstances,
      update: (delta, time) => {
        effectInstances.forEach(e => e.update(delta, time));
      },
      isAlive: () => true,
      dispose: () => {}
    });
  }
}

const cachedEnvironmentImageTextures = new Map();
const failedEnvironmentImageUrls = new Set();

function createProceduralEnvironmentCoronaTexture(envCfg = null) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const hot = (envCfg && envCfg.color_hot) || '#d6ffff';
  const core = (envCfg && envCfg.color_core) || (envCfg && envCfg.color_primary) || '#00f0ff';
  const edge = (envCfg && envCfg.color_edge) || '#003366';
  const grad = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0.0, hot);
  grad.addColorStop(0.22, core);
  grad.addColorStop(0.62, edge);
  grad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function applyEnvironmentTextureToScene(texture, role = 'corona_sprite') {
  if (!texture || !scene) return;
  texture.colorSpace = THREE.SRGBColorSpace;
  if (role === 'disk_diffuse' && typeof accretionDiskMaterial !== 'undefined' && accretionDiskMaterial) {
    accretionDiskMaterial.map = texture;
    accretionDiskMaterial.needsUpdate = true;
  } else {
    if (!customEnvironmentCoronaSprite) {
      const mat = new THREE.SpriteMaterial({
        map: texture,
        color: 0xffffff,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      customEnvironmentCoronaSprite = new THREE.Sprite(mat);
      customEnvironmentCoronaSprite.name = 'wormhole_custom_corona_sprite';
      customEnvironmentCoronaSprite.userData.isPermanentEnvironment = true;
      const r = (CONFIG.accretionDiskRadius || 38.0) * 2.2;
      customEnvironmentCoronaSprite.scale.set(r, r, 1);
      customEnvironmentCoronaSprite.position.set(0, 0, 0);
      scene.add(customEnvironmentCoronaSprite);
    } else {
      customEnvironmentCoronaSprite.material.map = texture;
      customEnvironmentCoronaSprite.material.needsUpdate = true;
      const r = (CONFIG.accretionDiskRadius || 38.0) * 2.2;
      customEnvironmentCoronaSprite.scale.set(r, r, 1);
      customEnvironmentCoronaSprite.visible = true;
    }
  }
}

function applyCustomEnvironmentImageAsset(rawImageUrl, role = 'corona_sprite', activeEnv = null) {
  if (!rawImageUrl || !scene) return;
  const imageUrl = normalizeAssetUrl(rawImageUrl);
  const envCfg = activeEnv || (typeof window !== 'undefined' ? window.activeEnvironmentConfig : null);

  if (cachedEnvironmentImageTextures.has(imageUrl)) {
    applyEnvironmentTextureToScene(cachedEnvironmentImageTextures.get(imageUrl), role);
    return;
  }

  if (failedEnvironmentImageUrls.has(imageUrl)) {
    if (role !== 'disk_diffuse') {
      const fallbackTex = createProceduralEnvironmentCoronaTexture(envCfg);
      cachedEnvironmentImageTextures.set(imageUrl, fallbackTex);
      applyEnvironmentTextureToScene(fallbackTex, role);
    }
    return;
  }

  const ver = (typeof sessionAssetVersion !== 'undefined' && sessionAssetVersion) ? sessionAssetVersion : '20261125_combat_corona_fix';
  const fetchUrl = imageUrl.includes('?') ? `${imageUrl}&v=${encodeURIComponent(ver)}` : `${imageUrl}?v=${encodeURIComponent(ver)}`;
  const loader = new THREE.TextureLoader();
  loader.load(
    fetchUrl,
    (texture) => {
      cachedEnvironmentImageTextures.set(imageUrl, texture);
      applyEnvironmentTextureToScene(texture, role);
      console.log(`[Environment] Applied custom image asset texture '${imageUrl}' (${role})`);
    },
    undefined,
    (err) => {
      failedEnvironmentImageUrls.add(imageUrl);
      if (role !== 'disk_diffuse') {
        const fallbackTex = createProceduralEnvironmentCoronaTexture(envCfg);
        cachedEnvironmentImageTextures.set(imageUrl, fallbackTex);
        applyEnvironmentTextureToScene(fallbackTex, role);
        console.warn(`[Environment] Image asset '${imageUrl}' unavailable; using procedural corona fallback.`, err);
      } else {
        console.warn(`[Environment] Failed to load image asset '${imageUrl}':`, err);
      }
    }
  );
}

let customEnvironmentModelGroup = null;

function applyCustomEnvironment3DModel(rawModelUrl, activeEnv = {}) {
  if (!rawModelUrl || !scene) return;
  const modelUrl = normalizeAssetUrl(rawModelUrl);

  // Guard: never mount enemy drone, weapon projectile, or cockpit overlay GLBs as the central wormhole core environment model
  const lowerUrl = modelUrl.toLowerCase();
  if (
    lowerUrl.includes('recon_drone') ||
    lowerUrl.includes('interceptor') ||
    lowerUrl.includes('cyan_laser') ||
    lowerUrl.includes('cockpit_cracks') ||
    lowerUrl.includes('screen_decals')
  ) {
    if (customEnvironmentModelGroup) {
      while (customEnvironmentModelGroup.children.length > 0) {
        const c = customEnvironmentModelGroup.children[0];
        customEnvironmentModelGroup.remove(c);
        try { disposeMeshHierarchy(c); } catch (e) {}
      }
    }
    return;
  }

  if (!customEnvironmentModelGroup) {
    customEnvironmentModelGroup = new THREE.Group();
    customEnvironmentModelGroup.name = 'wormhole_custom_environment_model';
    scene.add(customEnvironmentModelGroup);
  }

  // Clear existing model from group
  while (customEnvironmentModelGroup.children.length > 0) {
    const c = customEnvironmentModelGroup.children[0];
    customEnvironmentModelGroup.remove(c);
    try { disposeMeshHierarchy(c); } catch (e) {}
  }

  load3DAssetModel(
    modelUrl,
    (loadedModel) => {
      try {
        // Cleanse model hierarchy: disable wireframe on all materials, hide lines/helpers
        loadedModel.traverse((child) => {
          if (child.isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
            if (child.material) {
              const mats = Array.isArray(child.material) ? child.material : [child.material];
              mats.forEach(m => {
                if (m) {
                  m.wireframe = false;
                  m.needsUpdate = true;
                }
              });
            }
          } else if (child.isLine || child.isLineSegments) {
            child.visible = false;
          }
        });

        // Center and scale to event horizon dimensions
        const box = new THREE.Box3().setFromObject(loadedModel);
        const center = new THREE.Vector3();
        box.getCenter(center);
        loadedModel.position.sub(center);

        const size = new THREE.Vector3();
        box.getSize(size);
        const maxDim = Math.max(size.x, size.y, size.z, 0.001);
        const targetRadius = (activeEnv.event_horizon_radius || 7.5) * (activeEnv.scale || 1.0);
        const autoScale = (targetRadius * 2.0) / maxDim;
        loadedModel.scale.set(autoScale, autoScale, autoScale);

        customEnvironmentModelGroup.position.set(0, 0, 0);
        customEnvironmentModelGroup.add(loadedModel);
        console.log(`[Environment] Applied custom 3D environment model '${modelUrl}'`);
      } catch (err) {
        console.warn('[Environment] Error attaching custom 3D environment model:', err);
      }
    },
    (err) => {
      console.warn(`[Environment] Failed loading custom 3D model '${modelUrl}':`, err);
    }
  );
}

function updatePlayerDefenseHUD() {
  const shieldPct = Math.round(state.playerShield);
  const healthPct = Math.round(state.playerHealth);

  const shieldFill = document.getElementById('hud-shield-fill');
  const shieldText = document.getElementById('hud-shield-text');
  if (shieldFill) {
    shieldFill.style.width = `${shieldPct}%`;
    shieldFill.style.background = 'linear-gradient(90deg, #0088ff, #00f0ff)';
    shieldFill.style.boxShadow = '0 0 8px #00f0ff';
  }
  if (shieldText) shieldText.textContent = `${shieldPct}%`;

  const healthFill = document.getElementById('hud-health-fill');
  const healthText = document.getElementById('hud-health-text');
  const healthTitle = document.getElementById('hud-health-title');
  if (healthFill) {
    healthFill.style.width = `${healthPct}%`;
    if (healthPct < 30) {
      healthFill.style.background = 'linear-gradient(90deg, #ef476f, #ff6b8b)';
      healthFill.style.boxShadow = '0 0 10px #ef476f';
      if (healthTitle) {
        healthTitle.textContent = 'CRITICAL';
        healthTitle.style.color = '#ef476f';
      }
      if (healthText) healthText.style.color = '#ef476f';
    } else {
      // Orange-ish yellow health indicator
      healthFill.style.background = 'linear-gradient(90deg, #d97706, #fbbf24)';
      healthFill.style.boxShadow = '0 0 8px rgba(245, 158, 11, 0.75)';
      if (healthTitle) {
        healthTitle.textContent = 'HEALTH';
        healthTitle.style.color = '#f59e0b';
      }
      if (healthText) healthText.style.color = '#fbbf24';
    }
  }
  if (healthText) healthText.textContent = `${healthPct}%`;

  const telemShield = document.getElementById('telemetry-shield-val');
  if (telemShield) telemShield.textContent = `${shieldPct}%`;
  const telemHealth = document.getElementById('telemetry-health-val');
  if (telemHealth) telemHealth.textContent = `${healthPct}%`;
  const telemKills = document.getElementById('telemetry-kills-val');
  if (telemKills) telemKills.textContent = `${state.stageKills} / ${state.stageRequiredKills}`;

  // Synchronize cockpit decals with player shield & health percentages:
  // 1) When both health and shield reach 100% (never been hit or restored by powerups), turn off all active decals.
  // 2) BrokenSpiderWeb Core decal remains ON while shield <= 0%, turns back OFF when shield % increases above 0%.
  const maxS = (state.maxShield > 0) ? state.maxShield : 100;
  const maxH = (state.maxHealth > 0) ? state.maxHealth : 100;
  const exactShieldPct = Math.max(0, Math.min(100, ((state.playerShield || 0) / maxS) * 100));
  const exactHealthPct = Math.max(0, Math.min(100, ((state.playerHealth || 0) / maxH) * 100));

  const overlayMesh = (typeof window !== 'undefined' && typeof window.getActiveCockpitCracksOverlay === 'function' ? window.getActiveCockpitCracksOverlay() : null)
    || (typeof cockpitOverlayCamera !== 'undefined' && cockpitOverlayCamera && (cockpitOverlayCamera.getObjectByName('cockpit_overlay_object') || cockpitOverlayCamera.getObjectByName('cockpit_cracks_overlay')))
    || (typeof camera !== 'undefined' && camera && (camera.getObjectByName('cockpit_overlay_object') || camera.getObjectByName('cockpit_cracks_overlay')))
    || (typeof currentStageObjectPool !== 'undefined' && currentStageObjectPool && currentStageObjectPool.cockpitCracksMesh);
  if (!state.isGameOver && exactShieldPct >= 100 - 1e-6 && exactHealthPct >= 100 - 1e-6) {
    if (typeof window !== 'undefined' && typeof window.clearCockpitDecalsIfFullDefense === 'function') {
      window.clearCockpitDecalsIfFullDefense(overlayMesh, exactShieldPct, exactHealthPct);
    } else if (typeof clearCockpitDecalsIfFullDefense === 'function') {
      clearCockpitDecalsIfFullDefense(overlayMesh, exactShieldPct, exactHealthPct);
    } else if (overlayMesh && typeof resetCockpitOverlayDecals === 'function') {
      resetCockpitOverlayDecals(overlayMesh);
    }
  }
  if (overlayMesh && overlayMesh._cockpitDecals && overlayMesh._cockpitDecals.brokenCore && typeof toggleBrokenCoreDecal === 'function') {
    const coreDecal = overlayMesh._cockpitDecals.brokenCore;
    if (state.isGameOver || (state.hasStarted && state.playerShield <= 0)) {
      if (!coreDecal.visible || (coreDecal.material && coreDecal.material.opacity < 1.0)) {
        toggleBrokenCoreDecal(overlayMesh, true);
      }
    } else if (state.playerShield > 0 && !state.isGameOver) {
      if (coreDecal.visible || (coreDecal.material && coreDecal.material.opacity > 0.0)) {
        toggleBrokenCoreDecal(overlayMesh, false);
      }
    }
  }
}

// =============================================================================
// DYNAMIC DECOUPLED STAGE OBJECTIVES ENGINE (INTERACTIVE)
// =============================================================================

function getDeviceControlsHint() {
  const dev = (currentActiveDeviceType || (state.isXR ? 'vr' : (state.isMobile ? 'mobile' : 'desktop'))).toLowerCase();
  if (dev === 'vr' || (state.isXR && renderer && renderer.xr && renderer.xr.isPresenting)) {
    return '🥽 VR Headset: Left Stick: Flight 6-DOF | Right Stick: Pitch/Yaw | Index Trigger: Fire | Grip: Boost / Warp Jump (Y)';
  }
  if (dev === 'arcore' || window.isArModeActive || (state.isXR && window.isArSessionActive)) {
    return '📱 ARCore Mobile: Device Motion Aim | Reticle Target | Screen Tap: Fire Lasers | Vector Lock to Warp';
  }
  if (dev === 'mobile' || state.isMobile || ('ontouchstart' in window && window.innerWidth <= 1024)) {
    return '📱 Mobile Touch: Left Virtual Stick: Steer | Right Aim | Throttle Slider: Boost | Tap: Fire | F/Badge: Warp';
  }
  return '🖥️ Desktop: WASD / Mouse: Steer | Space / Left-Click: Fire | Shift: Boost | F: Warp Jump | Tab/M: Controls Panel';
}

function getFallbackObjectivesForStage(stageLevel) {
  const reqKills = state.stageRequiredKills || (stageLevel === 1 ? 20 : stageLevel === 2 ? 15 : (stageLevel === 3 || stageLevel === 4 || stageLevel === 5) ? 16 : 25);
  const targetDist = state.stageTargetDistance || (stageLevel === 1 ? 65000 : stageLevel === 2 ? 35000 : stageLevel === 3 ? 35000 : (stageLevel === 4 || stageLevel === 5) ? 30000 : 5000);
  const reqWaves = (state.stageRequiredWaves !== undefined && state.stageRequiredWaves !== null)
    ? Math.max(0, parseInt(state.stageRequiredWaves, 10) || 0)
    : (stageLevel === 1 ? 10 : 0);

  switch (stageLevel) {
    case 1: {
      const s1Objs = [
        { id: 'obj-kills', key: 'kills', type: 'kills', target: reqKills, requiredForWarp: true, title: `Destroy ${reqKills} Hostile Drones & Interceptors`, desc: `Shoot down ${reqKills} easy drones and interceptors across ${state.totalWaves || 10} incoming waves.`, action: 'target_hostile', actionLabel: '🎯 Target Threat' },
        { id: 'obj-distance', key: 'distance', type: 'distance', target: targetDist, requiredForWarp: true, title: `Singularity Proximity < ${targetDist.toLocaleString()} KM`, desc: `Pilot vessel to within < ${targetDist.toLocaleString()} KM of cyan singularity core.`, action: 'vector_lock', actionLabel: '🛰️ Lock Vector' }
      ];
      if (reqWaves > 0) {
        s1Objs.push({ id: 'obj-waves', key: 'waves', type: 'waves', target: reqWaves, requiredForWarp: true, title: `Survive All ${reqWaves} Enemy Waves`, desc: `Engage all ${reqWaves} hostile waves (gentle shield 0–2 & 1–2 hits to destroy).`, action: 'target_hostile', actionLabel: '🌊 Engage Wave' });
      }
      return s1Objs;
    }
    case 2:
      return [
        { id: 'obj-kills', key: 'kills', type: 'kills', target: reqKills, requiredForWarp: true, title: `Destroy ${reqKills} Tachyon Cruisers & Interceptors`, desc: 'Neutralize high-speed relativistic combat interceptors in amber flux stream.', action: 'target_hostile', actionLabel: '🎯 Target Threat' },
        { id: 'obj-distance', key: 'distance', type: 'distance', target: targetDist, requiredForWarp: true, title: `Light Horizon Proximity < ${targetDist.toLocaleString()} KM`, desc: 'Approach within < 35,000 KM of the amber event horizon boundary.', action: 'vector_lock', actionLabel: '🛰️ Lock Vector' }
      ];
    case 3:
      return [
        { id: 'obj-kills', key: 'kills', type: 'kills', target: reqKills, requiredForWarp: true, title: `Destroy ${reqKills} Singularity Guardians`, desc: 'Destroy shielded Singularity Guardians across 10 randomized waves.', action: 'target_hostile', actionLabel: '🎯 Target Threat' },
        { id: 'obj-distance', key: 'distance', type: 'distance', target: targetDist, requiredForWarp: true, title: `Collapse Perimeter Proximity < ${targetDist.toLocaleString()} KM`, desc: `Penetrate gravitational collapse boundary to within < ${targetDist.toLocaleString()} KM.`, action: 'vector_lock', actionLabel: '🛰️ Lock Vector' }
      ];
    case 4:
      return [
        { id: 'obj-kills', key: 'kills', type: 'kills', target: reqKills, requiredForWarp: true, title: `Destroy ${reqKills} Quantum Dreadnoughts`, desc: 'Destroy shielded Quantum Dreadnoughts across 10 randomized waves.', action: 'target_hostile', actionLabel: '🎯 Target Threat' },
        { id: 'obj-distance', key: 'distance', type: 'distance', target: targetDist, requiredForWarp: true, title: `Extraction Conduit Proximity < ${targetDist.toLocaleString()} KM`, desc: `Navigate vessel into quantum extraction conduit coordinates < ${targetDist.toLocaleString()} KM.`, action: 'vector_lock', actionLabel: '🛰️ Lock Vector' }
      ];
    case 5:
      return [
        { id: 'obj-kills', key: 'kills', type: 'kills', target: reqKills, requiredForWarp: true, title: `Destroy ${reqKills} Overlord Titans`, desc: 'Break Titan shields with Tachyon Lance, then destroy 16 Overlord Titans across 10 randomized waves.', action: 'target_hostile', actionLabel: '🎯 Target Threat' },
        { id: 'obj-distance', key: 'distance', type: 'distance', target: targetDist, requiredForWarp: true, title: `Singularity Epicenter Proximity < ${targetDist.toLocaleString()} KM`, desc: `Breach core epicenter perimeter threshold < ${targetDist.toLocaleString()} KM.`, action: 'vector_lock', actionLabel: '🛰️ Lock Vector' }
      ];
    case 6:
      return [
        { id: 'obj-kills', key: 'kills', type: 'kills', target: reqKills, requiredForWarp: true, title: `Neutralize ${reqKills} Nebula Defense Sentries`, desc: 'Clear 10 randomized waves of Nebula sentries — watch for the Wave 4 front / Wave 5 rear 180° ambush!', action: 'target_hostile', actionLabel: '🎯 Target Threat' },
        { id: 'obj-distance', key: 'distance', type: 'distance', target: targetDist, requiredForWarp: true, title: `Command Relay Proximity < ${targetDist.toLocaleString()} KM`, desc: 'Navigate dense asteroid corridor to within < 5,000 KM of outpost relay.', action: 'vector_lock', actionLabel: '🛰️ Lock Vector' }
      ];
    default:
      return [
        { id: 'obj-kills', key: 'kills', type: 'kills', target: reqKills, requiredForWarp: true, title: `Destroy ${reqKills} Hostile Units`, desc: 'Neutralize all active sector hostile units.', action: 'target_hostile', actionLabel: '🎯 Target Threat' },
        { id: 'obj-distance', key: 'distance', type: 'distance', target: targetDist, requiredForWarp: true, title: `Wormhole Proximity < ${targetDist.toLocaleString()} KM`, desc: 'Fly toward target singularity coordinates.', action: 'vector_lock', actionLabel: '🛰️ Lock Vector' }
      ];
  }
}

function targetNearestEnemy() {
  if (audioMgr && audioMgr.playObjectiveTone) audioMgr.playObjectiveTone('target_lock');
  if (!active3DEnemies || active3DEnemies.length === 0) {
    showToast('⚠️ No hostiles detected in scan radius');
    return null;
  }
  let closest = null;
  let minDist = Infinity;
  const camPos = (cameraRig && state.isXR) ? cameraRig.position : camera.position;
  for (const e of active3DEnemies) {
    if (!e || !e.mesh) continue;
    const dist = camPos.distanceTo(e.mesh.position);
    if (dist < minDist) {
      minDist = dist;
      closest = e;
    }
  }
  if (closest && closest.mesh) {
    state.lockedTargetEnemy = closest;
    const toEnemy = closest.mesh.position.clone().sub(camPos).normalize();
    state.targetYaw = Math.atan2(-toEnemy.x, -toEnemy.z);
    state.targetPitch = Math.asin(Math.max(-0.95, Math.min(0.95, toEnemy.y)));
    state.isAligningToWormhole = true;
    showToast(`🎯 TARGET LOCKED: Hostile at ${Math.round(minDist)}m`);
  }
  return closest;
}

function toggleWormholeVectorLock() {
  if (audioMgr && audioMgr.playObjectiveTone) audioMgr.playObjectiveTone('vector_lock');
  if (typeof alignToWormhole === 'function') {
    alignToWormhole();
  }
  state.vectorLockEngaged = true;
  state.throttle = 1.0;
  state.speed = CONFIG.maxSpeed || 80;
  const throttleSlider = document.getElementById('touch-slider-throttle');
  if (throttleSlider) throttleSlider.value = '100';
  showToast('🛰️ VECTOR LOCK ENGAGED: Heading Aligned to Singularity Core');
}

function handleObjectiveActionClick(action, btn, objId) {
  if (audioMgr && audioMgr.init) audioMgr.init();

  switch (action) {
    case 'target_hostile':
    case 'target_enemy':
    case 'target_threat':
      targetNearestEnemy();
      break;

    case 'vector_lock':
    case 'lock_vector':
      toggleWormholeVectorLock();
      break;

    default:
      showToast(`⚡ Action [${action}] initialized`);
      break;
  }
}

function handleObjectiveCardClick(objId, cardEl) {
  if (audioMgr && audioMgr.playObjectiveTone) audioMgr.playObjectiveTone('click');
  document.querySelectorAll('.objective-item').forEach(el => el.classList.remove('active'));
  if (cardEl) cardEl.classList.add('active');

  const strId = String(objId || '').toLowerCase();
  if (strId.includes('kill') || strId.includes('threat') || strId.includes('hostile') || strId.includes('enemy')) {
    targetNearestEnemy();
  } else if (strId.includes('dist') || strId.includes('wormhole') || strId.includes('vector') || strId.includes('proximity')) {
    toggleWormholeVectorLock();
  }
}

function renderStageObjectivesUI() {
  const heading = document.getElementById('stage-objectives-heading');
  const progressBadge = document.getElementById('obj-total-progress');
  const briefingBox = document.getElementById('stage-mission-briefing');
  const listContainer = document.getElementById('stage-objectives-list');
  if (!listContainer) return;

  const stageName = (STAGE_REGISTRY[currentActiveStage] && STAGE_REGISTRY[currentActiveStage].name) || `Stage ${currentActiveStage}`;
  if (heading) heading.textContent = `🎯 STAGE ${currentActiveStage}: ${stageName.toUpperCase()} OBJECTIVES`;

  const briefing = state.stageMissionBriefing || `Neutralize ${state.stageRequiredKills} hostile units and close within < ${state.stageTargetDistance.toLocaleString()} KM of wormhole singularity to authorize jump gate.`;
  if (briefingBox) briefingBox.textContent = briefing;

  const distKm = getWormholeDistanceKm();
  const reqWaves = Math.max(0, parseInt(state.stageRequiredWaves || 0, 10) || 0);
  const killsProgress = Math.min(1.0, state.stageKills / Math.max(1, state.stageRequiredKills));
  const distProgress = distKm <= state.stageTargetDistance ? 1.0 : Math.max(0, 1.0 - (distKm - state.stageTargetDistance) / 100000);
  const wavesProgress = reqWaves > 0 ? Math.min(1.0, (state.currentWave || 0) / reqWaves) : 1.0;
  const killsCompleted = state.stageKills >= state.stageRequiredKills;
  const distCompleted = distKm <= state.stageTargetDistance;
  const wavesCompleted = reqWaves <= 0 || (state.currentWave || 0) >= reqWaves;

  // Retrieve configured or fallback objectives (Kills, Distance, and optional Waves)
  const rawObjectives = (state.activeStageObjectives && state.activeStageObjectives.length > 0)
    ? state.activeStageObjectives
    : getFallbackObjectivesForStage(currentActiveStage);

  const objectives = rawObjectives.filter(o =>
    o.key === 'kills' || o.key === 'distance' || o.key === 'waves' ||
    o.id === 'kills' || o.id === 'distance' || o.id === 'waves' ||
    o.id === 'obj-kills' || o.id === 'obj-distance' || o.id === 'obj-waves' ||
    o.type === 'kills' || o.type === 'distance' || o.type === 'waves'
  ).slice(0, 3);
  if (objectives.length === 0) {
    objectives.push(...getFallbackObjectivesForStage(currentActiveStage));
  }
  const hasWavesObj = objectives.some(o => o.key === 'waves' || o.id === 'waves' || o.id === 'obj-waves' || o.type === 'waves');
  if (reqWaves > 0 && !hasWavesObj) {
    objectives.push({
      id: 'obj-waves',
      key: 'waves',
      type: 'waves',
      target: reqWaves,
      requiredForWarp: true,
      title: `Survive All ${reqWaves} Enemy Waves`,
      desc: `Engage all ${reqWaves} incoming enemy waves to authorize warp jump.`,
      action: 'target_hostile',
      actionLabel: '🌊 Engage Wave'
    });
  }

  let completedCount = 0;
  const totalCount = objectives.length;

  // Device controls hint banner
  const deviceHint = getDeviceControlsHint();

  let html = `
    <div style="font-size:0.62rem; color:var(--cyan-neon); background:rgba(0,240,255,0.08); border:1px solid rgba(0,240,255,0.25); border-radius:4px; padding:4px 8px; margin-bottom:8px; display:flex; align-items:center; justify-content:space-between; gap:6px; flex-wrap:wrap;">
      <span>${deviceHint}</span>
      <span style="color:#d8b4fe; font-weight:bold;">🌊 WAVE ${Math.min(state.currentWave || 0, state.totalWaves || 1)} / ${state.totalWaves || 1}</span>
    </div>
  `;

  objectives.forEach((obj, idx) => {
    let isCompleted = false;
    let progressPct = 0;
    let statusText = 'PENDING';
    let statusColor = '#f59e0b';
    let actionHtml = '';

    const isKills = obj.key === 'kills' || obj.id === 'kills' || obj.id === 'obj-kills' || obj.type === 'kills';
    const isWaves = obj.key === 'waves' || obj.id === 'waves' || obj.id === 'obj-waves' || obj.type === 'waves';
    if (isKills) {
      isCompleted = killsCompleted;
      progressPct = Math.round(killsProgress * 100);
      statusText = isCompleted ? '✓ COMPLETED' : `${state.stageKills} / ${state.stageRequiredKills} KILLS`;
      statusColor = isCompleted ? '#10b981' : '#f59e0b';
      actionHtml = `<button class="btn-action" data-action="${obj.action || 'target_enemy'}" data-target="${obj.id || 'obj-kills'}">${obj.actionLabel || obj.actionText || '🎯 Target Threat'}</button>`;
    } else if (isWaves) {
      const targetWaves = Math.max(1, reqWaves || Number(obj.target) || state.totalWaves || 10);
      isCompleted = wavesCompleted;
      progressPct = Math.round(wavesProgress * 100);
      statusText = isCompleted ? '✓ COMPLETED' : `WAVE ${Math.min(state.currentWave || 0, targetWaves)} / ${targetWaves}`;
      statusColor = isCompleted ? '#10b981' : '#a855f7';
      actionHtml = `<button class="btn-action" data-action="${obj.action || 'target_enemy'}" data-target="${obj.id || 'obj-waves'}">${obj.actionLabel || obj.actionText || '🌊 Engage Wave'}</button>`;
    } else {
      isCompleted = distCompleted;
      progressPct = Math.round(distProgress * 100);
      statusText = isCompleted ? '✓ IN RANGE' : `${distKm.toLocaleString()} KM`;
      statusColor = isCompleted ? '#10b981' : '#00f0ff';
      actionHtml = `<button class="btn-action" data-action="${obj.action || 'lock_vector'}" data-target="${obj.id || 'obj-distance'}">${obj.actionLabel || obj.actionText || '🛰️ Lock Vector'}</button>`;
    }

    if (isCompleted) completedCount++;

    const badgeHtml = isCompleted
      ? '<span class="obj-req-badge met">✓ WARP REQUIREMENT MET</span>'
      : '<span class="obj-req-badge req">⚡ REQUIRED BEFORE WARP</span>';

    const cardId = obj.id || (isKills ? 'obj-kills' : (isWaves ? 'obj-waves' : 'obj-distance'));
    const barKey = isKills ? 'kills' : (isWaves ? 'waves' : 'distance');
    const barColor = isCompleted ? '#10b981' : (isKills ? '#f59e0b' : (isWaves ? '#a855f7' : '#00f0ff'));

    html += `
      <div class="objective-item ${isCompleted ? 'completed' : ''}" id="${cardId}" data-objid="${cardId}">
        <div class="obj-header">
          <span>${idx + 1}. ${obj.title}</span>
          <span class="obj-status" id="status-${cardId}" style="color:${statusColor}; font-weight:bold;">${statusText}</span>
        </div>
        <div style="margin:2px 0 4px 0;">
          ${badgeHtml}
        </div>
        <div class="obj-bar-wrap">
          <div class="obj-bar" id="bar-${barKey}" style="width:${progressPct}%; background:${barColor};"></div>
        </div>
        <div style="font-size:0.64rem; color:var(--text-dim); margin-top:2px;">
          ${obj.desc || obj.description || ''}
        </div>
        <div class="obj-actions" style="margin-top:6px;">
          ${actionHtml}
        </div>
      </div>
    `;
  });

  listContainer.innerHTML = html;
  if (progressBadge) progressBadge.textContent = `${completedCount}/${totalCount} COMPLETE`;

  // Attach interactive click handlers for cards and action buttons
  listContainer.querySelectorAll('.objective-item').forEach(card => {
    card.addEventListener('click', (ev) => {
      if (ev.target.tagName.toLowerCase() === 'button') return;
      handleObjectiveCardClick(card.dataset.objid, card);
    });
  });

  listContainer.querySelectorAll('.btn-action').forEach(btn => {
    btn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const action = btn.dataset.action;
      const target = btn.dataset.target;
      handleObjectiveActionClick(action, btn, target);
    });
  });

  evaluateWarpReadiness(distKm);
}

function updateStageDistanceObjective(distKm) {
  if (typeof distKm !== 'number') {
    distKm = getWormholeDistanceKm();
  }
  const distCompleted = distKm <= state.stageTargetDistance;
  const distProgress = distCompleted ? 1.0 : Math.max(0, 1.0 - (distKm - state.stageTargetDistance) / 100000);

  const objDist = document.getElementById('obj-distance');
  const statusDist = document.getElementById('status-obj-distance');
  const barDist = document.getElementById('bar-distance');

  if (objDist) {
    if (distCompleted) {
      objDist.classList.add('completed');
    } else {
      objDist.classList.remove('completed');
    }
  }
  if (statusDist) {
    statusDist.style.color = distCompleted ? '#10b981' : '#00f0ff';
    statusDist.textContent = distCompleted ? '✓ IN RANGE' : `${distKm.toLocaleString()} KM`;
  }
  if (barDist) {
    barDist.style.width = `${Math.round(distProgress * 100)}%`;
    barDist.style.background = distCompleted ? '#10b981' : '#00f0ff';
  }

  evaluateWarpReadiness(distKm);
}

function evaluateWarpReadiness(distKm) {
  if (typeof distKm !== 'number') {
    distKm = getWormholeDistanceKm();
  }
  const killsMet = state.stageKills >= state.stageRequiredKills;
  const distMet = distKm <= state.stageTargetDistance;
  const reqWaves = Math.max(0, parseInt(state.stageRequiredWaves || 0, 10) || 0);
  const wavesMet = reqWaves <= 0 || (state.currentWave || 0) >= reqWaves;

  const missingRequirements = [];
  if (!killsMet) {
    missingRequirements.push(`${state.stageRequiredKills - state.stageKills} Hostile Kills Remaining`);
  }
  if (!distMet) {
    missingRequirements.push(`Approach Singularity < ${state.stageTargetDistance.toLocaleString()} KM (Current: ${distKm.toLocaleString()} KM)`);
  }
  if (!wavesMet) {
    missingRequirements.push(`Engage All ${reqWaves} Waves (Current: ${state.currentWave || 0}/${reqWaves})`);
  }

  // Warp authorization requires completing all configured stage mission objectives
  const isReady = killsMet && distMet && wavesMet;
  state.isWarpReady = isReady;

  // Trigger stage objective completion events when transitioning to completed
  if (!state.completedObjectiveEvents) state.completedObjectiveEvents = {};
  const stagePrefix = `s${currentActiveStage}_`;

  if (killsMet && !state.completedObjectiveEvents[stagePrefix + 'kills']) {
    state.completedObjectiveEvents[stagePrefix + 'kills'] = true;
    triggerAcquireEvent('objective_kills_complete', { stageLevel: currentActiveStage, kills: state.stageKills, target: state.stageRequiredKills });
    triggerAcquireEvent('kills', { stageLevel: currentActiveStage });
  }

  if (distMet && !state.completedObjectiveEvents[stagePrefix + 'distance']) {
    state.completedObjectiveEvents[stagePrefix + 'distance'] = true;
    triggerAcquireEvent('objective_distance_complete', { stageLevel: currentActiveStage, distanceKm: distKm, target: state.stageTargetDistance });
    triggerAcquireEvent('distance', { stageLevel: currentActiveStage });
  }

  if (isReady && !state.completedObjectiveEvents[stagePrefix + 'all_ready']) {
    state.completedObjectiveEvents[stagePrefix + 'all_ready'] = true;
    triggerAcquireEvent('all_required_objectives_complete', { stageLevel: currentActiveStage });
    const stageRec = STAGE_REGISTRY[currentActiveStage];
    const endEv = (stageRec && stageRec.endLevelEvent) || (activeStageModule && activeStageModule.stageConfig && activeStageModule.stageConfig.end_level_event);
    if (endEv) {
      triggerAcquireEvent(endEv, { stageLevel: currentActiveStage });
    }
    if (audioMgr && audioMgr.playObjectiveTone) {
      audioMgr.playObjectiveTone('action_complete');
    }
  }

  if (warpBtn) {
    if (isReady) {
      warpBtn.classList.add('btn-ready');
      warpBtn.innerHTML = '⚡ ENGAGE WARP JUMP [F]';
      warpBtn.style.boxShadow = '0 0 18px rgba(255,215,0,0.85)';
      warpBtn.style.borderColor = '#ffd700';
      warpBtn.removeAttribute('disabled');
    } else {
      warpBtn.classList.remove('btn-ready');
      warpBtn.innerHTML = '🚀 Engage Warp';
      warpBtn.style.boxShadow = '';
      warpBtn.style.borderColor = '';
    }
  }

  const touchWarpBtn = document.getElementById('touch-btn-warp');
  if (touchWarpBtn) {
    if (isReady) {
      touchWarpBtn.classList.add('btn-ready');
      touchWarpBtn.style.boxShadow = '0 0 18px rgba(255,215,0,0.85)';
      touchWarpBtn.style.borderColor = '#ffd700';
    } else {
      touchWarpBtn.classList.remove('btn-ready');
      touchWarpBtn.style.boxShadow = '';
      touchWarpBtn.style.borderColor = '';
    }
  }

  // Update bold yellow WARP AVAILABLE badges & dedicated top WARP AVAILABLE banner (only banner shown during gameplay)
  const warpBadges = document.querySelectorAll('.badge-warp-available');
  warpBadges.forEach(b => {
    b.style.display = isReady ? 'inline-flex' : 'none';
  });

  if (typeof document !== 'undefined') {
    let warpBanner = document.getElementById('warp-available-banner');
    if (!warpBanner && isReady) {
      warpBanner = document.createElement('div');
      warpBanner.id = 'warp-available-banner';
      warpBanner.style.cssText =
        'position:fixed;top:62px;left:50%;transform:translateX(-50%);z-index:140;pointer-events:none;' +
        'padding:8px 22px;border-radius:10px;background:rgba(16,12,0,0.88);border:2px solid #ffd700;' +
        'color:#ffd700;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;' +
        'font-size:17px;font-weight:900;letter-spacing:2.4px;box-shadow:0 0 24px rgba(255,215,0,0.55);';
      warpBanner.textContent = '⚡ WARP AVAILABLE';
      document.body.appendChild(warpBanner);
    }
    if (warpBanner) {
      warpBanner.style.display = isReady ? 'block' : 'none';
    }
  }

  const authStatusText = document.getElementById('warp-auth-status-text');
  const authSubtext = document.getElementById('warp-auth-subtext');
  const authBox = document.getElementById('warp-gate-authorization-box');
  if (authStatusText && authBox) {
    if (isReady) {
      authBox.style.background = 'rgba(255,215,0,0.15)';
      authBox.style.borderColor = '#ffd700';
      authStatusText.style.color = '#ffd700';
      authStatusText.style.fontWeight = 'bold';
      authStatusText.textContent = '⚡ WARP AVAILABLE: HYPER-WARP GATE AUTHORIZED!';
      if (authSubtext) {
        authSubtext.style.color = '#ffd700';
        authSubtext.textContent = 'ALL REQUIRED OBJECTIVES SATISFIED — PRESS [F] OR TAP ENGAGE WARP TO INITIATE TRANSIT';
      }
    } else {
      authBox.style.background = 'rgba(239,68,111,0.12)';
      authBox.style.borderColor = 'rgba(239,68,111,0.4)';
      authStatusText.style.color = '#ff6b8b';
      authStatusText.style.fontWeight = 'bold';
      authStatusText.textContent = '⛔ HYPER-WARP LOCKED: OBJECTIVES INCOMPLETE';
      if (authSubtext) {
        authSubtext.style.color = '#f87171';
        authSubtext.textContent = 'RESTRICTED: ' + (missingRequirements.join(' | ') || 'Requirements incomplete');
      }
    }
  }
}

function triggerWarpJump() {
  if (state.isPaused || state.isHyperWarping) return;
  if (audioMgr) audioMgr.init();

  const distKm = getWormholeDistanceKm();
  evaluateWarpReadiness(distKm);

  if (!state.isWarpReady) {
    const missing = [];
    if (state.stageKills < state.stageRequiredKills) {
      missing.push(`${state.stageRequiredKills - state.stageKills} MORE KILLS`);
    }
    if (distKm > state.stageTargetDistance) {
      missing.push(`APPROACH < ${state.stageTargetDistance.toLocaleString()} KM (CURRENT: ${distKm.toLocaleString()} KM)`);
    }
    const reqWaves = Math.max(0, parseInt(state.stageRequiredWaves || 0, 10) || 0);
    if (reqWaves > 0 && (state.currentWave || 0) < reqWaves) {
      missing.push(`WAVE ${state.currentWave || 0}/${reqWaves} ENGAGED`);
    }
    const missingNotice = missing.length > 0 ? missing.join(' | ') : 'OBJECTIVES INCOMPLETE';
    showToast(`⛔ HYPER-WARP LOCKED: ${missingNotice}`, 3500);

    if (audioMgr && audioMgr.playObjectiveTone) {
      audioMgr.playObjectiveTone('action_start');
    }

    // Auto-open Controls drawer to Missions tab so user sees pending objectives
    const drawer = document.getElementById('left-drawer-container');
    if (drawer && !drawer.classList.contains('open') && typeof toggleDrawer === 'function') {
      toggleDrawer(true);
    }
    return;
  }

  // Objectives satisfied: Authorize and launch seamless 3D curving CatmullRomCurve3 warp tunnel transit!
  if (typeof window !== 'undefined' && typeof window.enterCurvingWarpTunnel === 'function') {
    window.enterCurvingWarpTunnel({ durationSec: 3.5 });
    renderStageObjectivesUI();
    return;
  }
  state.isHyperWarping = true;
  if (audioMgr && typeof audioMgr.playWarp === 'function') {
    audioMgr.playWarp();
  }

  renderStageObjectivesUI();
}

if (warpBtn) {
  warpBtn.addEventListener('click', triggerWarpJump);
}

// Wire any bold yellow WARP AVAILEABLE badges to also trigger warp jump when clicked
document.querySelectorAll('.badge-warp-available').forEach(b => {
  b.addEventListener('click', () => {
    triggerWarpJump();
  });
});

// Sliders and Audio Toggle
const bloomSlider = document.getElementById('slider-bloom');
const bloomValDisplay = document.getElementById('val-bloom');
if (bloomSlider) {
  bloomSlider.addEventListener('input', (e) => {
    CONFIG.bloomStrength = parseFloat(e.target.value);
    compositeShader.uniforms.uBloomStrength.value = CONFIG.bloomStrength;
    if (bloomValDisplay) bloomValDisplay.textContent = CONFIG.bloomStrength.toFixed(2);
  });
}

const lensingSlider = document.getElementById('slider-lensing');
const lensingValDisplay = document.getElementById('val-lensing');
if (lensingSlider) {
  lensingSlider.addEventListener('input', (e) => {
    CONFIG.lensingStrength = parseFloat(e.target.value);
    compositeShader.uniforms.uLensingStrength.value = CONFIG.lensingStrength;
    if (lensingValDisplay) lensingValDisplay.textContent = CONFIG.lensingStrength.toFixed(1);
  });
}

// Crosshair Speed Slider (Adjusts Crosshair Aim Speed, Default 4.0x, Max 10.0x)
const crosshairSpeedSlider = document.getElementById('slider-crosshair-speed');
const crosshairSpeedValDisplay = document.getElementById('val-crosshair-speed');
const crosshairSpeedSliderBottom = document.getElementById('slider-crosshair-speed-bottom');
const crosshairSpeedValDisplayBottom = document.getElementById('val-crosshair-speed-bottom');

function updateCrosshairSpeedMultiplier(val) {
  const num = parseFloat(val);
  if (isNaN(num)) return;
  state.crosshairSpeedMultiplier = num;
  if (typeof snapGrid !== 'undefined') {
    snapGrid.pauseDuration = calculateSnapPauseDuration(num);
  }
  const formatted = num.toFixed(1) + 'x';
  if (crosshairSpeedSlider && crosshairSpeedSlider.value !== String(num)) crosshairSpeedSlider.value = num;
  if (crosshairSpeedValDisplay) crosshairSpeedValDisplay.textContent = formatted;
  if (crosshairSpeedSliderBottom && crosshairSpeedSliderBottom.value !== String(num)) crosshairSpeedSliderBottom.value = num;
  if (crosshairSpeedValDisplayBottom) crosshairSpeedValDisplayBottom.textContent = formatted;
}

if (crosshairSpeedSlider) {
  crosshairSpeedSlider.addEventListener('input', (e) => {
    updateCrosshairSpeedMultiplier(e.target.value);
  });
  crosshairSpeedSlider.addEventListener('change', (e) => {
    updateCrosshairSpeedMultiplier(e.target.value);
  });
}
if (crosshairSpeedSliderBottom) {
  crosshairSpeedSliderBottom.addEventListener('input', (e) => {
    updateCrosshairSpeedMultiplier(e.target.value);
  });
  crosshairSpeedSliderBottom.addEventListener('change', (e) => {
    updateCrosshairSpeedMultiplier(e.target.value);
  });
}

// Initialize crosshair speed sliders
updateCrosshairSpeedMultiplier(state.crosshairSpeedMultiplier || 4.00);

// Left-Handed Mode (Flip On-Screen Touch Controls)
function setLeftHandedMode(enabled) {
  state.leftHandedMode = !!enabled;
  document.body.classList.toggle('left-handed-controls', state.leftHandedMode);
  const touchControls = document.getElementById('mobile-touch-controls');
  if (touchControls) {
    touchControls.classList.toggle('left-handed', state.leftHandedMode);
  }
  const chkLeft = document.getElementById('chk-left-handed');
  if (chkLeft) chkLeft.checked = state.leftHandedMode;
  const chkLeftBottom = document.getElementById('chk-left-handed-bottom');
  if (chkLeftBottom) chkLeftBottom.checked = state.leftHandedMode;

  try {
    localStorage.setItem('wormhole_left_handed', state.leftHandedMode ? '1' : '0');
  } catch (e) {}
}

const chkLeftHanded = document.getElementById('chk-left-handed');
if (chkLeftHanded) {
  chkLeftHanded.addEventListener('change', (e) => {
    setLeftHandedMode(e.target.checked);
  });
}
const chkLeftHandedBottom = document.getElementById('chk-left-handed-bottom');
if (chkLeftHandedBottom) {
  chkLeftHandedBottom.addEventListener('change', (e) => {
    setLeftHandedMode(e.target.checked);
  });
}

// Target Grid Visibility Toggle
const chkShowGridBottom = document.getElementById('chk-show-grid-bottom');
if (chkShowGridBottom) {
  chkShowGridBottom.addEventListener('change', (e) => {
    setShowTargetGrid(e.target.checked);
  });
}
document.querySelectorAll('.chk-show-grid').forEach(chk => {
  chk.addEventListener('change', (e) => {
    setShowTargetGrid(e.target.checked);
  });
});

try {
  if (localStorage.getItem('wormhole_left_handed') === '1') {
    setLeftHandedMode(true);
  }
} catch (e) {}

const toggleAudioBtn = document.getElementById('btn-toggle-audio');
if (toggleAudioBtn) {
  toggleAudioBtn.addEventListener('click', () => {
    audioMgr.init();
    CONFIG.audioMuted = !CONFIG.audioMuted;
    if (CONFIG.audioMuted) {
      audioMgr.stopDrone();
      toggleAudioBtn.innerHTML = '<span class="icon">ðŸ”‡</span> Audio: OFF';
      toggleAudioBtn.classList.remove('active');
    } else {
      audioMgr.playDrone();
      toggleAudioBtn.innerHTML = '<span class="icon">ðŸ”Š</span> Audio: ON (.wav)';
      toggleAudioBtn.classList.add('active');
    }
  });
}

const toggleHudBtn = document.getElementById('btn-toggle-hud');
const flightPanel = document.getElementById('flight-panel');
  if (toggleHudBtn) {
  toggleHudBtn.addEventListener('click', () => {
    state.hudVisible = !state.hudVisible;
    const hudLayer = document.getElementById('hud-layer');
    if (hudLayer) hudLayer.style.display = state.hudVisible ? 'block' : 'none';
    const crosshairOverlay = document.getElementById('crosshair-overlay');
    if (crosshairOverlay) crosshairOverlay.style.display = state.hudVisible ? 'block' : 'none';
    if (!state.hudVisible) {
      closeAllPanels();
    }
  });
}

// =============================================================================
// ANIMATION & RENDER PIPELINE
// =============================================================================
const tempVec = new THREE.Vector3();
const wormholeScreenVec = new THREE.Vector3();

function renderPostProcessing() {
  if (!state.postProcessingEnabled || !sceneRenderTarget) {
    renderer.render(scene, camera);
    return;
  }
  try {
    if (state.isXR && renderer.xr && renderer.xr.isPresenting) {
      if (typeof renderer.xr.updateCamera === 'function') {
        renderer.xr.updateCamera(camera);
      }
      const xrOutputTarget = renderer.getRenderTarget();
      const xrCam = renderer.xr.getCamera();
      const subCameras = (xrCam && Array.isArray(xrCam.cameras) && xrCam.cameras.length > 0)
        ? xrCam.cameras.filter(c => c && c.viewport && c.viewport.width > 0 && c.viewport.height > 0)
        : [];

      if (xrOutputTarget && subCameras.length > 0) {
        const prevXrEnabled = renderer.xr.enabled;
        const prevAutoClear = renderer.autoClear;
        renderer.xr.enabled = false;
        try {
          for (let i = 0; i < subCameras.length; i++) {
            const subCam = subCameras[i];
            subCam.matrixWorldAutoUpdate = false;
            const vp = subCam.viewport;
            const vpW = Math.max(1, Math.floor(vp.width));
            const vpH = Math.max(1, Math.floor(vp.height));

            if (sceneRenderTarget.width !== vpW || sceneRenderTarget.height !== vpH) {
              sceneRenderTarget.setSize(vpW, vpH);
              const halfW = Math.max(128, Math.floor(vpW * 0.5));
              const halfH = Math.max(128, Math.floor(vpH * 0.5));
              renderTargetA.setSize(halfW, halfH);
              renderTargetB.setSize(halfW, halfH);
              blurShader.uniforms.uResolution.value.set(halfW, halfH);
            }

            tempVec.set(0, 0, 0);
            tempVec.project(subCam);
            const isBehind = tempVec.z > 1.0 ? 1.0 : 0.0;
            wormholeScreenVec.x = (tempVec.x * 0.5) + 0.5;
            wormholeScreenVec.y = (tempVec.y * 0.5) + 0.5;

            compositeShader.uniforms.uWormholeScreenPos.value.copy(wormholeScreenVec);
            compositeShader.uniforms.uIsBehind.value = isBehind;
            compositeShader.uniforms.uAspect.value = vpW / vpH;

            renderer.autoClear = true;
            renderer.setScissorTest(false);
            renderer.setRenderTarget(sceneRenderTarget);
            renderer.setViewport(0, 0, vpW, vpH);
            renderer.render(scene, subCam);

            highPassMaterial.uniforms.tDiffuse.value = sceneRenderTarget.texture;
            highPassMaterial.uniforms.uThreshold.value = CONFIG.bloomThreshold;
            postScene.clear();
            postScene.add(highPassQuad);
            renderer.setRenderTarget(renderTargetA);
            renderer.setViewport(0, 0, renderTargetA.width, renderTargetA.height);
            renderer.render(postScene, postCamera);

            blurMaterial.uniforms.tDiffuse.value = renderTargetA.texture;
            blurMaterial.uniforms.uDirection.value.set(1.0, 0.0);
            blurMaterial.uniforms.uRadius.value = CONFIG.bloomRadius;
            postScene.clear();
            postScene.add(blurQuad);
            renderer.setRenderTarget(renderTargetB);
            renderer.setViewport(0, 0, renderTargetB.width, renderTargetB.height);
            renderer.render(postScene, postCamera);

            blurMaterial.uniforms.tDiffuse.value = renderTargetB.texture;
            blurMaterial.uniforms.uDirection.value.set(0.0, 1.0);
            blurMaterial.uniforms.uRadius.value = CONFIG.bloomRadius;
            renderer.setRenderTarget(renderTargetA);
            renderer.setViewport(0, 0, renderTargetA.width, renderTargetA.height);
            renderer.render(postScene, postCamera);

            compositeMaterial.uniforms.tScene.value = sceneRenderTarget.texture;
            compositeMaterial.uniforms.tBloom.value = renderTargetA.texture;
            compositeMaterial.uniforms.uBloomStrength.value = CONFIG.bloomStrength;
            compositeMaterial.uniforms.uLensingStrength.value = CONFIG.lensingStrength;
            compositeMaterial.uniforms.uChromaticAberration.value = CONFIG.chromaticAberration;
            postScene.clear();
            postScene.add(compositeQuad);

            renderer.setRenderTarget(xrOutputTarget);
            renderer.setViewport(vp.x, vp.y, vp.width, vp.height);
            renderer.setScissor(vp.x, vp.y, vp.width, vp.height);
            renderer.setScissorTest(true);
            renderer.autoClear = (i === 0);
            renderer.render(postScene, postCamera);
          }
          renderer.setScissorTest(false);
          renderer.setViewport(0, 0, xrOutputTarget.width, xrOutputTarget.height);
        } finally {
          renderer.autoClear = prevAutoClear;
          renderer.xr.enabled = prevXrEnabled;
        }
        return;
      }
    }

    tempVec.set(0, 0, 0);
    tempVec.project(camera);

    const isBehind = tempVec.z > 1.0 ? 1.0 : 0.0;
    wormholeScreenVec.x = (tempVec.x * 0.5) + 0.5;
    wormholeScreenVec.y = (tempVec.y * 0.5) + 0.5;

    compositeShader.uniforms.uWormholeScreenPos.value.copy(wormholeScreenVec);
    compositeShader.uniforms.uIsBehind.value = isBehind;
    compositeShader.uniforms.uAspect.value = window.innerWidth / Math.max(1, window.innerHeight);

    renderer.setRenderTarget(sceneRenderTarget);
    renderer.render(scene, camera);
    if (typeof window !== 'undefined' && renderer.info && renderer.info.render) {
      window.__WORMHOLE_SCENE_DRAW_CALLS__ = renderer.info.render.calls;
      window.__WORMHOLE_SCENE_TRIANGLES__ = renderer.info.render.triangles;
    }

    const prevXrEnabled = renderer.xr.enabled;
    renderer.xr.enabled = false;
    try {
      highPassMaterial.uniforms.tDiffuse.value = sceneRenderTarget.texture;
      highPassMaterial.uniforms.uThreshold.value = CONFIG.bloomThreshold;
      postScene.clear();
      postScene.add(highPassQuad);
      renderer.setRenderTarget(renderTargetA);
      renderer.render(postScene, postCamera);

      blurMaterial.uniforms.tDiffuse.value = renderTargetA.texture;
      blurMaterial.uniforms.uDirection.value.set(1.0, 0.0);
      blurMaterial.uniforms.uRadius.value = CONFIG.bloomRadius;
      postScene.clear();
      postScene.add(blurQuad);
      renderer.setRenderTarget(renderTargetB);
      renderer.render(postScene, postCamera);

      blurMaterial.uniforms.tDiffuse.value = renderTargetB.texture;
      blurMaterial.uniforms.uDirection.value.set(0.0, 1.0);
      blurMaterial.uniforms.uRadius.value = CONFIG.bloomRadius;
      renderer.setRenderTarget(renderTargetA);
      renderer.render(postScene, postCamera);

      compositeMaterial.uniforms.tScene.value = sceneRenderTarget.texture;
      compositeMaterial.uniforms.tBloom.value = renderTargetA.texture;
      compositeMaterial.uniforms.uBloomStrength.value = CONFIG.bloomStrength;
      compositeMaterial.uniforms.uLensingStrength.value = CONFIG.lensingStrength;
      compositeMaterial.uniforms.uChromaticAberration.value = CONFIG.chromaticAberration;
      postScene.clear();
      postScene.add(compositeQuad);
      renderer.setRenderTarget(null);
      renderer.render(postScene, postCamera);
    } finally {
      renderer.xr.enabled = prevXrEnabled;
    }
  } catch (err) {
    console.warn('[Wormhole XR] Post-processing render failed, disabling:', err);
    state.postProcessingEnabled = false;
    if (!state.isXR) {
      renderer.setRenderTarget(null);
    }
    renderer.render(scene, camera);
  }
}

function updateFlight(delta) {
  if (state.isPaused || state.isGameOver || !state.hasStarted || state.isInWarpTunnel || state._mineDying) return;
  if (state.isAligningToWormhole) {
    const yawStep = state.targetYaw - state.yaw;
    const pitchStep = state.targetPitch - state.pitch;
    const factor = Math.min(1.0, delta * 7.5);
    state.yaw += yawStep * factor;
    state.pitch += pitchStep * factor;

    if (Math.abs(yawStep) < 0.005 && Math.abs(pitchStep) < 0.005) {
      state.yaw = state.targetYaw;
      state.pitch = state.targetPitch;
      state.isAligningToWormhole = false;
    }
  }

  if (state.isXR && cameraRig) {
    cameraRig.rotation.order = 'YXZ';
    cameraRig.rotation.y = state.yaw;
    cameraRig.rotation.x = state.pitch;
    cameraRig.updateMatrixWorld(true);
  } else {
    if (cameraRig) {
      cameraRig.position.set(0, 0, 0);
      cameraRig.rotation.set(0, 0, 0);
      cameraRig.quaternion.identity();
      cameraRig.updateMatrixWorld(true);
    }
    camera.rotation.order = 'YXZ';
    camera.rotation.y = state.yaw;
    camera.rotation.x = state.pitch;
  }

  const activeViewQuat = new THREE.Quaternion();
  if (state.isXR && camera) {
    camera.updateMatrixWorld(true);
    camera.getWorldQuaternion(activeViewQuat);
  } else {
    activeViewQuat.copy(camera.quaternion);
  }

  const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(activeViewQuat);
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(activeViewQuat);
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(activeViewQuat);

  const accel = new THREE.Vector3(0, 0, 0);
  const speed = CONFIG.flightSpeed * (keys['ShiftLeft'] || keys['ShiftRight'] ? CONFIG.boostMultiplier : 1.0);

  // Momentum-gated flight model:
  // - Desktop: Forward (W) / Reverse (S) thrust builds momentum. Whenever the ship has forward or backward
  //   momentum, Up/Down/Left/Right movement follows the crosshair (whether left/right mouse button is clicked or not)
  //   using comfortable inner screen bounds so the cursor never approaches the edges to lose pointer capture.
  //   Without forward/backward momentum, the ship simply floats in zero-G space.
  // - Mobile: Up/Down/Left/Right steering ONLY engages while the FWD button / forward throttle is activated.
  const isMobileRuntime = (typeof isMobileDeviceActive === 'function' && isMobileDeviceActive()) || currentActiveDeviceType === 'mobile' || state.xrMode === 'mobile-xr';
  const isDesktopFwdPressed = !isMobileRuntime && (Boolean(keys['KeyW']) || state.throttleValue > 0.05);
  const isDesktopRevPressed = !isMobileRuntime && (Boolean(keys['KeyS']) || state.throttleValue < -0.05);
  const isMobileFwdActivated = Boolean(
    state.throttleValue > 0.05 ||
    (btnThrottleFwd && btnThrottleFwd.classList.contains('active'))
  );

  if (!isMobileRuntime && keys['KeyW']) accel.add(forward);
  if (!isMobileRuntime && keys['KeyS']) accel.sub(forward);

  const fwdVelocityProj = state.velocity.dot(forward);
  const hasDesktopFwdMomentum = isDesktopFwdPressed || fwdVelocityProj > 0.45;
  const hasDesktopFwdOrRevMomentum = isDesktopFwdPressed || isDesktopRevPressed || Math.abs(fwdVelocityProj) > 0.45;
  const desktopMomentumGain = (isDesktopFwdPressed || isDesktopRevPressed)
    ? 1.0
    : THREE.MathUtils.clamp((Math.abs(fwdVelocityProj) - 0.45) / 7.5, 0.0, 1.0);

  if (!isMobileRuntime && hasDesktopFwdOrRevMomentum && desktopMomentumGain > 0.01) {
    // Keyboard directional overrides while moving with forward/backward momentum
    if (keys['KeyD'] || keys['ArrowRight']) accel.addScaledVector(right, desktopMomentumGain);
    if (keys['KeyA'] || keys['ArrowLeft']) accel.addScaledVector(right, -desktopMomentumGain);
    if ((keys['Space'] || keys['ArrowUp']) && hasDesktopFwdMomentum) accel.addScaledVector(up, desktopMomentumGain);
    if (keys['ControlLeft'] || keys['KeyC'] || keys['ArrowDown']) accel.addScaledVector(up, -desktopMomentumGain);

    // Crosshair-following Up / Down / Left / Right flight (active whether LMB/RMB is clicked or NOT clicked)
    // Inner deflection bounds reach 100% steering well inside screen edges so desktop never loses mouse capture!
    const viewW = Math.max(1, (typeof window !== 'undefined' && window.innerWidth) || 1920);
    const viewH = Math.max(1, (typeof window !== 'undefined' && window.innerHeight) || 1080);
    const cx = (state.crosshair && Number.isFinite(state.crosshair.x)) ? state.crosshair.x : viewW * 0.5;
    const cy = (state.crosshair && Number.isFinite(state.crosshair.y)) ? state.crosshair.y : viewH * 0.5;
    const shipCenterX = viewW * 0.50;
    const shipCenterY = viewH * 0.56; // Aligned with player ship sightline just below horizon center
    const deadX = viewW * 0.045;
    const deadY = viewH * 0.045;
    const spanX = viewW * 0.22;    // Reaches full left/right by ~24% clear of side screen edges
    const spanUp = viewH * 0.24;   // Reaches full up by ~27% clear of top screen edge (never loses capture)
    const spanDown = viewH * 0.16; // Reaches full down just below player ship (~24% clear of bottom edge)

    let steerX = 0;
    const dx = cx - shipCenterX;
    if (Math.abs(dx) > deadX) {
      steerX = Math.sign(dx) * THREE.MathUtils.clamp((Math.abs(dx) - deadX) / spanX, 0, 1);
    }

    let steerY = 0;
    const dy = shipCenterY - cy; // positive = crosshair ABOVE ship -> move UP; negative = BELOW ship -> move DOWN
    if (dy > deadY && hasDesktopFwdMomentum) {
      steerY = THREE.MathUtils.clamp((dy - deadY) / spanUp, 0, 1);
    } else if (dy < -deadY && hasDesktopFwdOrRevMomentum) {
      steerY = -THREE.MathUtils.clamp(((-dy) - deadY) / spanDown, 0, 1);
    }

    if (Math.abs(steerX) > 0.001) {
      accel.addScaledVector(right, steerX * 0.95 * desktopMomentumGain);
    }
    if (Math.abs(steerY) > 0.001) {
      accel.addScaledVector(up, steerY * 0.95 * desktopMomentumGain);
    }
  }

  if (keys['KeyQ'] && !isDesktopDeviceActive()) state.yaw += 0.02;
  if (keys['KeyE']) state.yaw -= 0.02;

  // Right joystick flight control lockout check (disabled for 2s after tapping fire or before navigating)
  const isFlightLockedOut = performance.now() < state.flightLockoutUntil;
  if (touchStickZone) {
    if (isFlightLockedOut && state.touchActive) {
      touchStickZone.classList.add('flight-locked');
    } else {
      touchStickZone.classList.remove('flight-locked');
    }
  }

  // Keep throttle unlocked so mobile players can engage FWD while steering up/down/left/right
  setThrottleLockout(false);

  // 1. Custom Cruise Throttle Slider / Mobile FWD button (Forward / Reverse speed cruise)
  if (Math.abs(state.throttleValue) > 0.005) {
    accel.addScaledVector(forward, state.throttleValue);
    state.laserEngineHaltNotified = false; // Engines are actively thrusting
  }

  // 2. Right Joystick Flight: Up/Down/Left/Right ONLY when FWD is activated on mobile (otherwise float in space)
  if (state.touchActive && !isFlightLockedOut && isMobileFwdActivated) {
    // Pushing stick up (-y): flies ship UP (ascend / climb)
    // Pulling stick down (+y): flies ship DOWN (descend / dive)
    accel.addScaledVector(up, -state.touchMove.y);

    // Deflecting stick left/right: smooth 360-degree horizontal yaw steering
    if (Math.abs(state.touchMove.x) > 0.06) {
      touchLookYaw -= state.touchMove.x * CONFIG.yawSpeed * 2.8 * (delta * 60);
      state.yaw = lastGyroYaw + touchLookYaw;
    }
    // Lateral strafe thrusters
    accel.addScaledVector(right, state.touchMove.x * 0.5);

    // Manual joystick movement overrides automated rotation
    if ((state.activeTurnType || state.isExecuting360Turn || state.isExecuting180Turn) && (Math.abs(state.touchMove.x) > 0.1 || Math.abs(state.touchMove.y) > 0.1)) {
      cancelTurn();
    }
  }

  // 3. Automated Thruster Rotation (180° or 360°)
  if (state.activeTurnType || state.isExecuting360Turn || state.isExecuting180Turn) {
    // Uniform angular velocity: 360° in ~2.8s, 180° in ~1.4s
    const turnRate = (Math.PI * 2) / 2.8;
    const step = turnRate * delta;
    const remaining = state.turnRotationTarget - state.turnRotationAccumulated;
    const actualStep = Math.min(step, remaining);

    touchLookYaw -= actualStep;
    state.yaw = lastGyroYaw + touchLookYaw;
    state.turnRotationAccumulated += actualStep;
    state.turn360Accumulated = state.turnRotationAccumulated;

    // Thruster stabilizer impulse while rotating
    accel.addScaledVector(right, 0.2);

    if (state.turnRotationAccumulated >= state.turnRotationTarget - 0.001) {
      const completedType = state.activeTurnType || (state.isExecuting180Turn ? '180' : '360');
      state.isExecuting360Turn = false;
      state.isExecuting180Turn = false;
      state.activeTurnType = null;
      state.turnRotationAccumulated = 0;
      state.turn360Accumulated = 0;

      if (touchBtnSpin180) touchBtnSpin180.classList.remove('active-spin');
      if (btnSpin180) btnSpin180.classList.remove('active');
      if (touchBtnSpin360) touchBtnSpin360.classList.remove('active-spin');
      if (btnSpin360) btnSpin360.classList.remove('active');
    }
  }

  pollGamepad(delta);

  if (state.isHyperWarping) {
    state.warpJumpTimer += delta;
    const targetWarpDir = new THREE.Vector3(0, 0, 0).sub(state.position).normalize();
    state.position.addScaledVector(targetWarpDir, delta * 320.0);
    if (!state.isXR) {
      camera.position.copy(state.position);
      camera.fov = THREE.MathUtils.lerp(camera.fov, 125, 0.05);
      camera.updateProjectionMatrix();
    } else if (cameraRig) {
      cameraRig.position.copy(state.position);
    }

    if (state.position.length() < CONFIG.eventHorizonRadius * 1.2) {
      state.position.set(0, 0, CONFIG.wormholeDistance);
      if (!state.isXR) {
        camera.position.copy(state.position);
      } else if (cameraRig) {
        cameraRig.position.copy(state.position);
      }
      state.velocity.set(0, 0, 0);
      stopThrottle();
      state.yaw = 0;
      state.pitch = 0;
      state.isHyperWarping = false;

      // Advance stage level dynamically through all stages in Game Manager database
      const availableLevels = Object.keys(STAGE_REGISTRY)
        .map(k => parseInt(k))
        .filter(n => !isNaN(n) && n > 0)
        .sort((a, b) => a - b);
      const currentIdx = availableLevels.indexOf(currentActiveStage);
      let nextStage = 1;
      let isVictoryCycle = false;

      if (currentIdx !== -1 && currentIdx < availableLevels.length - 1) {
        nextStage = availableLevels[currentIdx + 1];
      } else {
        // Cleared all campaign sectors (e.g. Stage 5 Final Boss)!
        isVictoryCycle = true;
        nextStage = availableLevels[0] || 1;
      }

      console.log(`[Wormhole XR Engine] Warp traversal complete. Advancing to Stage ${nextStage} (Victory cycle: ${isVictoryCycle})...`);
      triggerAcquireEvent('warp_horizon_jump');
      triggerAcquireEvent('core_collapse_breakthrough');

      if (isVictoryCycle) {
        state.score += 25000;
        if (typeof updateScoreHUD === 'function') updateScoreHUD();
        if (typeof showFloatingCombatText === 'function') {
          showFloatingCombatText('+25,000 CAMPAIGN VICTORY BONUS', '#ffd166');
        }
        if (typeof toastNotification === 'function') {
          toastNotification('🏆 CAMPAIGN COMPLETE! ALL WORMHOLE SECTORS LIBERATED! ENTERING NEW GAME+ OVERDRIVE!');
        }
      }

      // Store current shield, health, turned-on cockpit decals, and decal threshold in short-lived session variables
      // so they carry over cleanly into the next stage across all devices and stages.
      const savedCarryover = saveWormholeStageCarryoverSession({
        completedStage: currentActiveStage,
        nextStage,
        deviceType: currentActiveDeviceType
      });
      console.log('[Wormhole XR Engine] Saved short-lived stage carryover session for next stage:', savedCarryover);
      state.stageKills = 0;
      state.isWarpReady = false;
      if (typeof updatePlayerDefenseHUD === 'function') {
        updatePlayerDefenseHUD();
      }
      if (typeof despawnAllActivePowerups === 'function') {
        despawnAllActivePowerups();
      }
      abortCurrentStageAndStartFresh(nextStage, {
        launchImmediately: true,
        preserveCampaignScore: true,
        carryOverSessionState: true
      });
    }
  } else {
    if (accel.lengthSq() > 0) {
      const mag = Math.min(1.0, accel.length());
      accel.normalize();
      state.velocity.addScaledVector(accel, speed * delta * 4.0 * mag);
    }
    // Smooth zero-G damping (coasts gently to a halt when no forward thrust is held)
    state.velocity.multiplyScalar(Math.pow(0.92, delta * 60));
    state.position.addScaledVector(state.velocity, delta);

    // Free 3D space flight everywhere outside the wormhole event horizon;
    // hold safe standoff outside the warp entry threshold until required kills are met
    const killsNeeded = Math.max(0, Number(state.stageRequiredKills) || 0);
    const killsDone = killsNeeded <= 0 || (state.stageKills || 0) >= killsNeeded;
    const distToCenter = state.position.length();
    const minSafeDist = killsDone
      ? (CONFIG.eventHorizonRadius * 1.35)
      : Math.max(CONFIG.eventHorizonRadius * 1.85, 16.0);
    if (distToCenter < minSafeDist) {
      state.position.normalize().multiplyScalar(minSafeDist);
      state.velocity.multiplyScalar(0.5);
    }

    if (!state.isXR) {
      camera.position.copy(state.position);
    } else if (cameraRig) {
      cameraRig.position.copy(state.position);
      cameraRig.updateMatrixWorld(true);
    }
  }

  // Run stage-specific VR frame hook (calibrates HMD height offset, XR FOV/aspect, and VR controller inputs)
  if (typeof activeVrFrameHook === 'function') {
    try {
      activeVrFrameHook(delta, getEngineApi());
    } catch (vrHookErr) {
      console.warn('[Wormhole XR] VR frame hook warning:', vrHookErr);
    }
  }

  const distLength = state.position.length();
  const distKm = Math.round(distLength * 420);
  updateWormholeDistanceBadge(distKm);
  updateStageDistanceObjective(distKm);

  const toWormhole = distLength > 0.01
    ? new THREE.Vector3(0, 0, 0).sub(state.position).normalize()
    : new THREE.Vector3(0, 0, -1);
  const currentViewQuat = new THREE.Quaternion();
  if (state.isXR && camera) {
    camera.updateMatrixWorld(true);
    camera.getWorldQuaternion(currentViewQuat);
  } else {
    currentViewQuat.copy(camera.quaternion);
  }
  const forwardDir = new THREE.Vector3(0, 0, -1).applyQuaternion(currentViewQuat);
  const angleDeg = THREE.MathUtils.radToDeg(forwardDir.angleTo(toWormhole));

  if (hudVectorEl) hudVectorEl.textContent = `${angleDeg.toFixed(1)}°`;

  state.isVectorAligned = (angleDeg < 7.0);
  state.isInRange = (distKm < 50000);

  const objVector = document.getElementById('obj-vector');
  const barVector = document.getElementById('bar-vector');
  const statusVector = document.getElementById('status-vector');

  if (barVector) {
    const rangePct = Math.max(0, Math.min(100, Math.round((1.0 - (distKm / 120000)) * 100)));
    barVector.style.width = `${rangePct}%`;
  }

  if (state.isVectorAligned && state.isInRange) {
    if (objVector) objVector.classList.add('completed');
    if (statusVector) statusVector.textContent = 'VECTOR LOCKED & IN RANGE';
    if (vectorRingEl) {
      vectorRingEl.classList.add('locked');
      vectorRingEl.style.borderColor = '';
      vectorRingEl.style.boxShadow = '';
    }
  } else {
    if (objVector) objVector.classList.remove('completed');
    if (statusVector) statusVector.textContent = `${angleDeg.toFixed(1)}° / ${distKm.toLocaleString()} KM`;
    if (vectorRingEl) {
      const wasLocked = vectorRingEl.classList.contains('locked');
      vectorRingEl.classList.remove('locked');
      if (wasLocked && typeof weaponsSystem !== 'undefined' && weaponsSystem.updateCrosshairWeaponRing) {
        weaponsSystem.updateCrosshairWeaponRing();
      }
    }
  }

function checkObjectives() {
  if (typeof updateStageDistanceObjective === 'function') {
    updateStageDistanceObjective();
  } else if (typeof evaluateWarpReadiness === 'function') {
    evaluateWarpReadiness(distKm);
  }
  if (typeof checkDistanceStageEvents === 'function') {
    checkDistanceStageEvents(distKm);
  }
}

  checkObjectives();
  audioMgr.updateProximity(distKm);
}

// Nav Lock and Align Button Wiring
const btnAlignWormhole = document.getElementById('btn-align-wormhole');
if (btnAlignWormhole) {
  btnAlignWormhole.addEventListener('click', (e) => {
    e.preventDefault();
    alignToWormhole();
  });
}
const btnDrawerAlign = document.getElementById('btn-drawer-align');
if (btnDrawerAlign) {
  btnDrawerAlign.addEventListener('click', (e) => {
    e.preventDefault();
    alignToWormhole();
  });
}

function syncAndRenderCockpitOverlay() {
  if (!camera || !renderer) return;
  const inXrPresent = !!(state.isXR && renderer.xr && renderer.xr.isPresenting);

  if (cockpitOverlayRenderer && cockpitOverlayRenderer.domElement) {
    const desiredDisp = inXrPresent ? 'none' : 'block';
    if (cockpitOverlayRenderer.domElement.style.display !== desiredDisp) {
      cockpitOverlayRenderer.domElement.style.display = desiredDisp;
    }
  }

  let overlayMesh = (typeof window !== 'undefined' && typeof window.getActiveCockpitCracksOverlay === 'function')
    ? window.getActiveCockpitCracksOverlay()
    : null;
  if (!overlayMesh && currentStageObjectPool && typeof currentStageObjectPool.getCockpitCracksOverlay === 'function') {
    overlayMesh = currentStageObjectPool.getCockpitCracksOverlay(camera);
  }
  if (!overlayMesh) return;

  const hostCam = getCockpitOverlayHostCamera(camera);
  if (hostCam) {
    const otherCam = (hostCam === cockpitOverlayCamera) ? camera : cockpitOverlayCamera;
    if (otherCam) {
      const stray = otherCam.getObjectByName('cockpit_overlay_object') || otherCam.getObjectByName('cockpit_cracks_overlay');
      if (stray && stray !== overlayMesh) otherCam.remove(stray);
    }
    if (overlayMesh.parent && overlayMesh.parent !== hostCam) {
      overlayMesh.parent.remove(overlayMesh);
    }
    if (overlayMesh.parent !== hostCam) {
      hostCam.add(overlayMesh);
    }
  }

  let activeProjCam = camera;
  if (inXrPresent && renderer.xr && typeof renderer.xr.getCamera === 'function') {
    const xrCam = renderer.xr.getCamera();
    if (xrCam && Array.isArray(xrCam.cameras) && xrCam.cameras.length > 0) {
      activeProjCam = xrCam.cameras[0];
    } else if (xrCam) {
      activeProjCam = xrCam;
    }
  } else if (cockpitOverlayCamera) {
    const targetFov = (camera.fov && camera.fov > 0) ? camera.fov : 65;
    const targetAspect = (camera.aspect && camera.aspect > 0)
      ? camera.aspect
      : (window.innerWidth / Math.max(1, window.innerHeight));
    if (Math.abs(cockpitOverlayCamera.fov - targetFov) > 1e-4 || Math.abs(cockpitOverlayCamera.aspect - targetAspect) > 1e-4) {
      cockpitOverlayCamera.fov = targetFov;
      cockpitOverlayCamera.aspect = targetAspect;
      cockpitOverlayCamera.updateProjectionMatrix();
    }
  }

  const pm = (activeProjCam && activeProjCam.projectionMatrix && activeProjCam.projectionMatrix.elements)
    ? activeProjCam.projectionMatrix.elements
    : null;
  const aspectVal = (activeProjCam && activeProjCam.aspect > 0)
    ? activeProjCam.aspect
    : (window.innerWidth / Math.max(1, window.innerHeight));
  const sig = [
    ((activeProjCam && activeProjCam.fov) || 0).toFixed(3),
    aspectVal.toFixed(4),
    pm ? pm[0].toFixed(4) : '',
    pm ? pm[5].toFixed(4) : '',
    pm ? pm[8].toFixed(4) : '',
    pm ? pm[9].toFixed(4) : '',
    inXrPresent ? 'xr' : '2d'
  ].join('|');

  const fitFn = (typeof window !== 'undefined' && typeof window.fitCockpitCracksToCamera === 'function')
    ? window.fitCockpitCracksToCamera
    : fitCockpitCracksToCamera;
  if (typeof fitFn === 'function' && (!overlayMesh.userData || overlayMesh.userData._lastFitSig !== sig)) {
    fitFn(overlayMesh, activeProjCam);
  }

  if (!inXrPresent && cockpitOverlayRenderer && cockpitOverlayScene && cockpitOverlayCamera) {
    cockpitOverlayRenderer.render(cockpitOverlayScene, cockpitOverlayCamera);
  }
}

// Main Animation Loop
if (renderer) {
  renderer.setAnimationLoop((timestamp) => {
    if (state.isPaused) {
      state.lastFrameTime = timestamp;
      checkGamepadPauseOnly();
      if (state.isXR && typeof activeVrFrameHook === 'function') {
        try {
          activeVrFrameHook(0, getEngineApi());
        } catch (e) {}
      }
      if (typeof activeWormholeGraphic !== 'undefined' && activeWormholeGraphic) {
        activeWormholeGraphic.update(0, state.time, camera, state);
      }
      if (typeof activeSunGraphic !== 'undefined' && activeSunGraphic) {
        activeSunGraphic.update(0, state.time, camera, state, active3DEnemies);
      }
      syncAndRenderCockpitOverlay();
      if (!state.postProcessingEnabled) {
        renderer.render(scene, camera);
      } else {
        renderPostProcessing();
      }
      return;
    }

    // Clamp delta to prevent simulation spikes during tab changes or pauses
    const delta = Math.min(0.1, (timestamp - state.lastFrameTime) * 0.001);
    state.lastFrameTime = timestamp;
    state.time += delta;

    // During 5-second countdown, render the scene smoothly while holding combat and flight
    if (state.isCountdownActive) {
      if (typeof activeWormholeGraphic !== 'undefined' && activeWormholeGraphic) {
        activeWormholeGraphic.update(delta, state.time, camera, state);
      }
      if (typeof activeSunGraphic !== 'undefined' && activeSunGraphic) {
        activeSunGraphic.update(delta, state.time, camera, state, active3DEnemies);
      }
      updateCrosshairPosition(delta);
      syncAndRenderCockpitOverlay();
      if (!state.postProcessingEnabled) {
        renderer.render(scene, camera);
      } else {
        renderPostProcessing();
      }
      return;
    }

  state.frameCount++;
  if (timestamp - state.lastFpsUpdate >= 500) {
    state.fps = Math.round((state.frameCount * 1000) / (timestamp - state.lastFpsUpdate));
    state.frameCount = 0;
    state.lastFpsUpdate = timestamp;
    if (hudFpsEl) hudFpsEl.textContent = `${state.fps} FPS`;
  }

  updateFlight(delta);

  // Desktop rapid fire across all stages:
  // - Quick right-click fires a rapid 5-shot burst of the currently selected weapon
  // - Holding right mouse button continuously rapid-fires the currently selected weapon until released
  // Works on desktop regardless of whether pointer lock is currently engaged or released
  if (isDesktopMouseRapidFireEligible()) {
    if (state.isRightMouseDown) {
      const fired = fireLaserBeam({ rapidFire: true });
      if (fired && state.desktopRapidFireBurstRemaining > 0) {
        state.desktopRapidFireBurstRemaining = Math.max(0, state.desktopRapidFireBurstRemaining - 1);
      }
    } else if (state.desktopRapidFireBurstRemaining > 0) {
      if (
        state.isPaused ||
        state.isGameOver ||
        state.isCountdownActive ||
        !state.hasStarted ||
        !weaponsSystem.canFire()
      ) {
        state.desktopRapidFireBurstRemaining = 0;
      } else {
        const fired = fireLaserBeam({ rapidFire: true });
        if (fired) {
          state.desktopRapidFireBurstRemaining = Math.max(0, state.desktopRapidFireBurstRemaining - 1);
        }
      }
    }
  } else if (state.isRightMouseDown && state.isPointerLocked) {
    fireLaserBeam({ rapidFire: true });
  }

  updateCrosshairPosition(delta);
  updateLaserBolts(delta);
  if (state.hasStarted && !state.isInWarpTunnel && typeof updateEnemiesCombat === 'function') {
    updateEnemiesCombat(delta);
  }
  if (state.hasStarted && typeof update3DPowerups === 'function') {
    update3DPowerups(delta);
  }
  if (typeof updatePlayerDefenseHUD === 'function') {
    updatePlayerDefenseHUD();
  }
  if (typeof updateStageDistanceObjective === 'function') {
    updateStageDistanceObjective();
  }
  weaponsSystem.update(delta);

  if (typeof updateActiveSpecialEffects === 'function') {
    updateActiveSpecialEffects(delta, state.time);
  }
  if (currentStageObjectPool && typeof currentStageObjectPool.updateDecalPools === 'function') {
    currentStageObjectPool.updateDecalPools(delta, state.time);
  }
  if (fallbackSceneDecalPoolsMgr && typeof fallbackSceneDecalPoolsMgr.update === 'function') {
    fallbackSceneDecalPoolsMgr.update(delta, state.time);
  }

  if (typeof activeWormholeGraphic !== 'undefined' && activeWormholeGraphic) {
    activeWormholeGraphic.update(delta, state.time, camera, state);
  }
  if (typeof activeSunGraphic !== 'undefined' && activeSunGraphic) {
    activeSunGraphic.update(delta, state.time, camera, state, active3DEnemies);
  }
  if (deepSpaceScenery && typeof deepSpaceScenery.update === 'function') {
    const liveDistKm = (typeof getWormholeDistanceKm === 'function') ? getWormholeDistanceKm() : 92400;
    deepSpaceScenery.update(delta, state.time, state, camera, liveDistKm);
    if (relativisticWormholeTunnel && typeof relativisticWormholeTunnel.update === 'function') {
      relativisticWormholeTunnel.update(delta, state.time, state, camera, cameraRig, liveDistKm);
    }
    if (wormholeControls && typeof wormholeControls.update === 'function') {
      wormholeControls.update(delta);
    }
    if (vrCockpitSuite && typeof vrCockpitSuite.update === 'function') {
      vrCockpitSuite.update(delta, state.time);
    }
    if (arcoreSpatialSuite && typeof arcoreSpatialSuite.update === 'function') {
      arcoreSpatialSuite.update(delta, state.time);
    }
    if (dualPoolSystem && typeof dualPoolSystem.update === 'function') {
      dualPoolSystem.update(delta, camera);
    }
    if (overclockEndgame && typeof overclockEndgame.update === 'function') {
      overclockEndgame.update(delta, state.time);
    }
    if (typeof week5Synergy !== 'undefined' && week5Synergy && typeof week5Synergy.update === 'function') {
      week5Synergy.update(delta);
    }
    if (typeof week5StagePacing !== 'undefined' && week5StagePacing && typeof week5StagePacing.update === 'function') {
      week5StagePacing.update(delta, state.time);
    }
    if (typeof week5Formations !== 'undefined' && week5Formations && typeof week5Formations.update === 'function') {
      week5Formations.update(delta, state.time);
    }
    if (typeof week5EnemyKitbasher !== 'undefined' && week5EnemyKitbasher && typeof week5EnemyKitbasher.update === 'function') {
      week5EnemyKitbasher.update(delta, state.time);
    }
    if (typeof week5StageBosses !== 'undefined' && week5StageBosses && typeof week5StageBosses.update === 'function') {
      week5StageBosses.update(delta, state.time);
    }
    if (typeof week5OverlordTitan !== 'undefined' && week5OverlordTitan && typeof week5OverlordTitan.update === 'function') {
      week5OverlordTitan.update(delta, state.time);
    }
    if (typeof week5HeroStarfighters !== 'undefined' && week5HeroStarfighters && typeof week5HeroStarfighters.update === 'function') {
      week5HeroStarfighters.update(delta, state.time);
    }
    if (typeof week5Explosions !== 'undefined' && week5Explosions && typeof week5Explosions.update === 'function') {
      week5Explosions.update(delta);
    }
    if (typeof week5MagneticMines !== 'undefined' && week5MagneticMines && typeof week5MagneticMines.update === 'function') {
      week5MagneticMines.update(delta, state.time);
    }
  }

  // Dynamic Celestial Starfield: Keep stars tiny and push them more distant as ship approaches the wormhole
  const distToWormhole = state.position.length();
  const safeStandoff = (CONFIG.eventHorizonRadius || 7.2) * 1.35;
  const maxApproachDist = Math.max(1.0, CONFIG.wormholeDistance - safeStandoff);
  const approachProgress = Math.max(0.0, Math.min(1.0, (CONFIG.wormholeDistance - distToWormhole) / maxApproachDist));

  // 1. Keep celestial starfield centered on ship position so ship never flies into stars (skybox / infinite cosmic distance)
  starfield.position.copy(state.position);

  // 2. Outward celestial recession: As ship flies closer to the wormhole, push the stars further out into deep cosmos
  const starDistanceScale = 1.0 + approachProgress * 1.6;
  starfield.scale.set(starDistanceScale, starDistanceScale, starDistanceScale);

  // 3. Keep stars tiny: dynamically scale star material size so stars stay pinpoints and become even tinier near the singularity
  if (starfield.material) {
    starfield.material.size = Math.max(1.0, 2.0 - approachProgress * 0.8);
  }

  starfield.rotation.y = state.time * 0.0025;
  floatingDust.rotation.y = state.time * 0.006;

  if (hudFluxEl) {
    const flux = (14.2 + Math.sin(state.time * 4.0) * 1.8 + (state.isHyperWarping ? 18.0 : 0)).toFixed(1);
    hudFluxEl.textContent = `${flux} TeV`;
  }

  syncAndRenderCockpitOverlay();

  if (!state.postProcessingEnabled) {
    renderer.render(scene, camera);
  } else {
    renderPostProcessing();
  }
  if (typeof window !== 'undefined' && typeof window.__onWormholeFrameRendered === 'function') {
    window.__onWormholeFrameRendered();
  }
});

}

// Resize Handler
window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio, 2.0);

  camera.aspect = w / h;
  camera.updateProjectionMatrix();

  renderer.setSize(w, h);
  renderer.setPixelRatio(dpr);

  if (cockpitOverlayCamera) {
    cockpitOverlayCamera.fov = camera.fov || 65;
    cockpitOverlayCamera.aspect = w / Math.max(1, h);
    cockpitOverlayCamera.updateProjectionMatrix();
  }
  if (cockpitOverlayRenderer) {
    cockpitOverlayRenderer.setSize(w, h);
    cockpitOverlayRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  }

  sceneRenderTarget.setSize(w * dpr, h * dpr);
  renderTargetA.setSize(w * 0.5, h * 0.5);
  renderTargetB.setSize(w * 0.5, h * 0.5);

  blurShader.uniforms.uResolution.value.set(w * 0.5, h * 0.5);
  compositeShader.uniforms.uAspect.value = w / h;

  updateMobileSnapGrid();

  // Dynamically refit Cockpit Overlay to camera frustum on resize across all screen dimensions & FOVs
  const overlayMesh = (typeof window !== 'undefined' && typeof window.getActiveCockpitCracksOverlay === 'function' ? window.getActiveCockpitCracksOverlay() : null)
    || (typeof cockpitOverlayCamera !== 'undefined' && cockpitOverlayCamera && (cockpitOverlayCamera.getObjectByName('cockpit_overlay_object') || cockpitOverlayCamera.getObjectByName('cockpit_cracks_overlay')))
    || (typeof camera !== 'undefined' && camera && (camera.getObjectByName('cockpit_overlay_object') || camera.getObjectByName('cockpit_cracks_overlay')))
    || (typeof currentStageObjectPool !== 'undefined' && currentStageObjectPool && currentStageObjectPool.cockpitCracksMesh);
  if (overlayMesh && typeof fitCockpitCracksToCamera === 'function') {
    fitCockpitCracksToCamera(overlayMesh, camera);
  }

  const isLandscape = (w > h);
  if (isLandscape && state.hasStarted) {
    centerWormholeOnScreen();
  } else {
    state.crosshair.x = Math.max(20, Math.min(w - 20, state.crosshair.x));
    state.crosshair.y = Math.max(20, Math.min(h - 20, state.crosshair.y));
  }
});

// Splash Screen & Multi-Platform Runtime Verification Runner
// Physical Gamepad Detection for Splash Screen & HUD
function updateSplashGamepadStatus() {
  const badge = document.getElementById('state-badge-controller');
  if (!badge) return;
  const gamepads = (typeof navigator.getGamepads === 'function') ? navigator.getGamepads() : [];
  let foundPad = null;
  for (let i = 0; i < gamepads.length; i++) {
    if (gamepads[i] && gamepads[i].connected) {
      foundPad = gamepads[i];
      break;
    }
  }
  if (foundPad) {
    const padName = foundPad.id.length > 16 ? foundPad.id.slice(0, 16) + '...' : foundPad.id;
    badge.textContent = `✓ ${padName} DETECTED`;
    badge.className = 'splash-mode-pill pill-supported';
    const cell = document.getElementById('splash-controller-cell');
    if (cell) cell.style.borderColor = 'rgba(6, 214, 160, 0.6)';
  } else {
    badge.textContent = 'STANDBY (TOUCH / KB)';
    badge.className = 'splash-mode-pill pill-checking';
  }
}
window.addEventListener('gamepadconnected', (e) => {
  updateSplashGamepadStatus();
});
window.addEventListener('gamepaddisconnected', () => {
  updateSplashGamepadStatus();
});

async function runStartupDiagnosticsAndSplashScreen() {
  const splashEl = document.getElementById('wormhole-splash-screen');
  const splashStatus = document.getElementById('splash-status-text');
  const splashBar = document.getElementById('splash-progress-bar');
  const stateDesktop = document.getElementById('state-badge-desktop');
  const stateMobile = document.getElementById('state-badge-mobile');
  const stateVr = document.getElementById('state-badge-vr');
  const stateAr = document.getElementById('state-badge-ar');

  try {
    if (splashStatus) splashStatus.textContent = 'PROBING GRAPHICS HARDWARE ACCELERATION...';
    if (splashBar) splashBar.style.width = '25%';

    // 1. Test WebGL Runnable Capability
    const webglCheck = checkWebGLSupport();
    const isWebglRunnable = webglCheck.supported && !webglInitError;

    // 2. Hardware profile detection
    await detectHardwareDiagnostics();
    const descriptiveName = detectedHardware.descriptiveName || getDescriptiveDeviceName();
    detectedHardware.descriptiveName = descriptiveName;

    if (splashBar) splashBar.style.width = '50%';
    if (splashStatus) splashStatus.textContent = 'TESTING RUNTIME CAPABILITIES (MOBILE, DESKTOP, VR, ARCORE)...';

    const isVrSupported = detectedHardware.vrSupported;
    const isArSupported = detectedHardware.arSupported;
    const isMobileDevice = detectedHardware.type === 'mobile' || detectedHardware.type === 'tablet';

    // Immediately engage fullscreen on the initial splash screen as soon as mobile device is detected
    if (isMobileDevice) {
      currentActiveDeviceType = 'mobile';
      state.xrMode = 'mobile-xr';
      activateSplashMobileFullscreen();
    }
    const isDesktopDevice = detectedHardware.type === 'desktop';

    // Update Splash Capability Badges
    if (stateDesktop) {
      if (isDesktopDevice && isWebglRunnable) {
        stateDesktop.textContent = 'READY';
        stateDesktop.className = 'splash-mode-pill pill-supported';
      } else {
        stateDesktop.textContent = isWebglRunnable ? 'COMPATIBLE' : 'UNSUPPORTED';
        stateDesktop.className = `splash-mode-pill ${isWebglRunnable ? 'pill-checking' : 'pill-unsupported'}`;
      }
    }

    if (stateMobile) {
      if (isMobileDevice && isWebglRunnable) {
        stateMobile.textContent = 'READY';
        stateMobile.className = 'splash-mode-pill pill-supported';
      } else {
        stateMobile.textContent = isWebglRunnable ? 'STANDBY' : 'UNSUPPORTED';
        stateMobile.className = `splash-mode-pill ${isWebglRunnable ? 'pill-checking' : 'pill-unsupported'}`;
      }
    }

    if (stateVr) {
      stateVr.textContent = isVrSupported ? 'READY' : 'UNAVAILABLE';
      stateVr.className = `splash-mode-pill ${isVrSupported ? 'pill-supported' : 'pill-unsupported'}`;
    }

    if (stateAr) {
      stateAr.textContent = isArSupported ? 'ARCore READY' : 'UNAVAILABLE';
      stateAr.className = `splash-mode-pill ${isArSupported ? 'pill-supported' : 'pill-unsupported'}`;
    }

    if (splashBar) splashBar.style.width = '75%';
    if (splashStatus) splashStatus.textContent = 'SYNCING WORMHOLE DEVICE DATABASE REGISTRY...';

    // 3. Remote Telemetry Check with database
    const initialMode = isMobileDevice ? 'mobile-xr' : (detectedHardware.type === 'vr_hmd' ? 'desktop-vr' : 'desktop-xr');
    const dbPayload = {
      action: 'check',
      mode: initialMode,
      device_name: descriptiveName,
      device_type: detectedHardware.type,
      os_platform: detectedHardware.os,
      browser: detectedHardware.browser,
      gpu_renderer: detectedHardware.gpu,
      immersive_vr: isVrSupported,
      immersive_ar: isArSupported,
      has_touch: ('ontouchstart' in window) || navigator.maxTouchPoints > 0,
      has_gamepad: (typeof navigator.getGamepads === 'function'),
      is_supported: isWebglRunnable ? 1 : 0,
      reason: isWebglRunnable ? '' : webglCheck.reason
    };

    let dbResult = null;
    try {
      const ctrl = new AbortController();
      const tid = setTimeout(() => ctrl.abort(), 2000);
      const res = await fetch('https://api.calmchessgames.com/admin/wormhole_device_api.php?action=check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(dbPayload),
        signal: ctrl.signal
      });
      clearTimeout(tid);
      if (res && res.ok) {
        dbResult = await res.json().catch(() => null);
      }
    } catch (e) {}

    if (splashBar) splashBar.style.width = '100%';

    // 4. Verify whether device is runnable on current mobile, desktop, vr, or arcore
    // Any browser with active WebGL hardware acceleration is fully runnable
    const isRunnable = isWebglRunnable;

    if (!isRunnable) {
      const failureReason = webglCheck.reason || 'Hardware graphics acceleration (WebGL) is unavailable on this device.';

      if (splashStatus) splashStatus.textContent = 'HARDWARE INCOMPATIBLE - WEBGL UNAVAILABLE';

      setTimeout(() => {
        if (splashEl) {
          splashEl.classList.add('splash-fade-out');
          setTimeout(() => splashEl.remove(), 750);
        }
        showUnsupportedBadge(initialMode, failureReason, 'desktop-xr', true);
      }, 500);
      return false;
    }

    // 5. Device is RUNNABLE! Enable Start Game Button
    updateSplashGamepadStatus();
    if (splashStatus) splashStatus.textContent = 'SYSTEMS NOMINAL - READY TO ENTER COCKPIT';

    state.xrMode = initialMode;
    const selectModeEl = document.getElementById('select-mode');
    if (selectModeEl) selectModeEl.value = initialMode;
    activateModeParameters(state.xrMode);

    const detectedDevType = getDeviceTypeFromMode(initialMode);
    currentActiveDeviceType = detectedDevType;

    // Immediately engage mobile fullscreen on the initial splash screen as well
    if (detectedDevType === 'mobile') {
      activateSplashMobileFullscreen();
    }

    // At startup: check all admin console game manager database values and update the game values
    if (splashStatus) splashStatus.textContent = 'CHECKING ARSENAL & GAME MANAGER DATABASE...';
    try {
      await syncGameManagerFromDatabase(1);
    } catch (startupSyncErr) {
      console.warn('[Wormhole XR Engine] Startup Game Manager sync error:', startupSyncErr);
    }

    try {
      await loadStageDeviceModule(1, detectedDevType);
    } catch (stageErr) {
      console.warn('[Wormhole XR Engine] loadStageDeviceModule error:', stageErr);
    }

    if (splashStatus) splashStatus.textContent = 'SYSTEMS NOMINAL - READY TO ENTER COCKPIT';

    const startBtn = document.getElementById('btn-splash-start');
    if (startBtn) {
      startBtn.disabled = false;
      startBtn.innerHTML = '🚀 START MISSION / ENTER COCKPIT';
      startBtn.title = 'Click or press Enter/Space to launch mission';
      startBtn.classList.add('btn-ready');

      const launchGame = () => {
        if (startBtn.dataset.launched) return;
        startBtn.dataset.launched = 'true';
        startCountdownAndLaunchGame(false);
      };

      startBtn.addEventListener('click', launchGame);
      window.addEventListener('keydown', (e) => {
        if ((e.code === 'Enter' || e.code === 'Space') && splashEl && splashEl.parentNode) {
          launchGame();
        }
      });
    }

    centerWormholeOnScreen();
    return true;
  } catch (err) {
    console.error('[Wormhole XR] Startup verification exception:', err);
    // Emergency Fallback: If WebGL is present, never lock user out - enable Start button!
    const startBtn = document.getElementById('btn-splash-start');
    if (startBtn) {
      startBtn.disabled = false;
      startBtn.innerHTML = '🚀 START MISSION / ENTER COCKPIT';
      startBtn.title = 'Click or press Enter/Space to launch mission';
      startBtn.classList.add('btn-ready');
      const emergencyLaunch = () => {
        startCountdownAndLaunchGame(false);
      };
      startBtn.onclick = emergencyLaunch;
      window.addEventListener('keydown', (e) => {
        if (e.code === 'Enter' || e.code === 'Space') emergencyLaunch();
      });
    }
    return false;
  }
}

// Window exports for verification & diagnostics
if (typeof window !== 'undefined') {
  window.__WORMHOLE_JS_BUILD__ = '20261208_stage_carryover_session_v1';
  window.saveWormholeStageCarryoverSession = saveWormholeStageCarryoverSession;
  window.loadWormholeStageCarryoverSession = loadWormholeStageCarryoverSession;
  window.fetchWormholeStageCarryoverFromServer = fetchWormholeStageCarryoverFromServer;
  window.clearWormholeStageCarryoverSession = clearWormholeStageCarryoverSession;
  window.applyWormholeStageCarryoverToOverlay = applyWormholeStageCarryoverToOverlay;
  window.applyPendingWormholeCarryoverDecals = applyPendingWormholeCarryoverDecals;
  window.getActiveCockpitDecalNames = getActiveCockpitDecalNames;
  window.restoreCockpitOverlayDecals = restoreCockpitOverlayDecals;
  window.state = state;
  window.weaponsSystem = weaponsSystem;
  window.setCockpitTab = setCockpitTab;
  window.isControlLockedOut = isControlLockedOut;
  window.assertNotPaused = assertNotPaused;
  window.laserBolts = laserBolts;
  window.fireLaserBeam = fireLaserBeam;
  window.updateCrosshairPosition = updateCrosshairPosition;
  window.isFlightControlLocked = () => performance.now() < state.flightLockoutUntil;
  window.updateCrosshairSpeedMultiplier = updateCrosshairSpeedMultiplier;
  window.alignToWormhole = alignToWormhole;
  window.centerWormholeOnScreen = centerWormholeOnScreen;
  window.handleOrientation = handleOrientation;
  window.setLeftHandedMode = setLeftHandedMode;
  window.updateSplashGamepadStatus = updateSplashGamepadStatus;
  window.snapGrid = snapGrid;
  window.updateMobileSnapGrid = updateMobileSnapGrid;
  window.snapCrosshairToCurrentGridCenter = snapCrosshairToCurrentGridCenter;
  window.snapCrosshairToCenterAimGrid = snapCrosshairToCenterAimGrid;
  window.isMobileLeftPadTapCenterSnapActive = isMobileLeftPadTapCenterSnapActive;
  window.setMobileLeftPadTapCenterSnap = setMobileLeftPadTapCenterSnap;
  window.setMobileAimGridSpeedCurve = setMobileAimGridSpeedCurve;
  window.computeMobileEdgeTaperedAimMetrics = computeMobileEdgeTaperedAimMetrics;
  window.setMobileAutoFullscreenConfig = setMobileAutoFullscreenConfig;
  window.requestMobileAutoFullscreen = requestMobileAutoFullscreen;
  window.exitMobileFullscreen = exitMobileFullscreen;
  window.toggleMobileFullscreen = toggleMobileFullscreen;
  window.exitFullscreenAndQuitGame = exitFullscreenAndQuitGame;
  window.activateSplashMobileFullscreen = activateSplashMobileFullscreen;
  window.isMobileFullscreenActive = isMobileFullscreenActive;
  window.isMobileAutoFullscreenEnabled = isMobileAutoFullscreenEnabled;
  window.setShowTargetGrid = setShowTargetGrid;
  window.execute180Turn = execute180Turn;
  window.cancel180Turn = cancel180Turn;
  window.execute360Turn = execute360Turn;
  window.cancel360Turn = cancel360Turn;
  window.cancelTurn = cancelTurn;
  window.audioMgr = audioMgr;
  window.abortCurrentStageAndStartFresh = abortCurrentStageAndStartFresh;
  window.jumpToStage = (level) => abortCurrentStageAndStartFresh(level);
  window.loadStageDeviceModule = loadStageDeviceModule;
  window.reloadActiveStage = () => abortCurrentStageAndStartFresh(currentActiveStage);
  window.restartStage = () => abortCurrentStageAndStartFresh(currentActiveStage || 1);
  window.restartMission = () => restartGame();
  window.currentActiveStage = () => currentActiveStage;
  window.currentActiveDeviceType = () => currentActiveDeviceType;
  window.syncGameManagerFromDatabase = syncGameManagerFromDatabase;
  window.fetchGameManagerDatabaseValues = fetchGameManagerDatabaseValues;
  window.applyGameManagerValues = applyGameManagerValues;
  window.triggerAcquireEvent = triggerAcquireEvent;
  window.lastGameManagerData = () => lastGameManagerData;
  window.active3DEnemies = () => active3DEnemies;
  window.enemyBolts = () => enemyBolts;
  window.spawnEnemyFromWormhole = spawnEnemyFromWormhole;
  window.spawnEnemySwarmFromWormhole = spawnEnemySwarmFromWormhole;
  window.spawnEnemyWaveFromPool = spawnEnemyWaveFromPool;
  window.generateRandomStageWaves = generateRandomStageWaves;
  window.regenerateStageWavesForPlay = regenerateStageWavesForPlay;
  window.isTargetInCrosshairOutsideCircle = isTargetInCrosshairOutsideCircle;
  window.destroyEnemyInstance = destroyEnemyInstance;
  window.despawnAllActiveEnemies = despawnAllActiveEnemies;
  window.applyDamageToPlayer = applyDamageToPlayer;
  window.evaluateWarpReadiness = evaluateWarpReadiness;
  window.renderStageObjectivesUI = renderStageObjectivesUI;
  window.updateStageDistanceObjective = updateStageDistanceObjective;
  window.getWormholeDistanceKm = getWormholeDistanceKm;
  window.isMobileInUse = isMobileInUse;
  window.isDesktopDeviceActive = isDesktopDeviceActive;
  window.isPlayerMovingForwardOrBackward = isPlayerMovingForwardOrBackward;
  window.canDesktopMousePanCamera = canDesktopMousePanCamera;
  window.updateMobileControlsVisibility = updateMobileControlsVisibility;
  window.showShieldAndHealthOnHit = showShieldAndHealthOnHit;
  window.active3DPowerups = () => active3DPowerups;
  window.spawn3DPowerUp = spawn3DPowerUp;
  window.despawnAllActivePowerups = despawnAllActivePowerups;
  window.checkEnemyPowerupDrop = checkEnemyPowerupDrop;
  window.calculateSafeFarPowerupSpawnPos = calculateSafeFarPowerupSpawnPos;
  window.pruneUncollectedPowerupsByEnergyState = pruneUncollectedPowerupsByEnergyState;
  window.checkEventPowerupAppearance = checkEventPowerupAppearance;
  window.triggerGameOver = triggerGameOver;
  window.restartGame = restartGame;
  window.quitGame = quitGame;
  window.cleanupAllWeaponsAndCombatGraphics = cleanupAllWeaponsAndCombatGraphics;
  window.clearActiveEnemyBolts = clearActiveEnemyBolts;
  window.clearAllActiveExplosions = clearAllActiveExplosions;
  window.activeExplosionObjects = () => activeExplosionObjects;
  window.applyPowerupEffect = applyPowerupEffect;
  window.isTargetInCrosshairOutsideCircle = isTargetInCrosshairOutsideCircle;
  window.destroyEnemyInstance = destroyEnemyInstance;
  window.collectPowerupInstance = collectPowerupInstance;
  window.startCountdownAndLaunchGame = startCountdownAndLaunchGame;
  window.keys = keys;
  window.requestCrosshairCapture = requestCrosshairCapture;
  window.releaseCrosshairCapture = releaseCrosshairCapture;
  window.armDesktopPointerCaptureForStage = armDesktopPointerCaptureForStage;
  window.isContainerPointerLocked = isContainerPointerLocked;
  window.destroyAllRemainingEnemies = destroyAllRemainingEnemies;
  window.clearAllActiveExplosionIntervals = clearAllActiveExplosionIntervals;
  window.clearActiveLaserBolts = clearActiveLaserBolts;
  window.clearActiveSpecialEffects = clearActiveSpecialEffects;
  window.runGarbageCollection = runGarbageCollection;
  window.state = state;
  window.weaponsSystem = weaponsSystem;
  window.executeMissionCountdown = executeMissionCountdown;
  window.WEAPON_MAX_RANGE_KM = WEAPON_MAX_RANGE_KM;
  window.KM_PER_WORLD_UNIT = KM_PER_WORLD_UNIT;
  window.WEAPON_MAX_RANGE_UNITS = WEAPON_MAX_RANGE_UNITS;
  window.isEnemyWithinWeaponRange = isEnemyWithinWeaponRange;
  window.canEnemyHitPlayer = canEnemyHitPlayer;
  window.canPlayerDestroyEnemy = canPlayerDestroyEnemy;
}

// Smooth Desktop Controls, Mobile Touch Ergonomics, Continuous-Fire Decals & Haptics (Prompt c)
try {
  // Programmatic weapon & visor decal controller (matches Decal Skill & Prompt c/h API)
  const weaponDecalController = {
    continuousFireActive: false,
    setContinuousFire(active) {
      this.continuousFireActive = !!active;
      const ov = (typeof window.getActiveCockpitCracksOverlay === 'function') ? window.getActiveCockpitCracksOverlay() : null;
      if (ov && typeof ov.traverse === 'function') {
        ov.traverse((obj) => {
          if (obj.isMesh && (obj.name.startsWith('Decal_LaserBurn_') || obj.userData.decalType === 'weapon_continuous')) {
            if (obj.userData._continuousWeaponSlot) {
              obj.visible = this.continuousFireActive;
            }
          }
        });
      }
      if (state) state.continuousFireDecalActive = this.continuousFireActive;
      return this.continuousFireActive;
    },
    toggle(name, visible) {
      if (typeof window.toggleDecalMesh === 'function') {
        return window.toggleDecalMesh(name, visible);
      }
      return false;
    },
    clearAll() {
      this.continuousFireActive = false;
      const ov = (typeof window.getActiveCockpitCracksOverlay === 'function') ? window.getActiveCockpitCracksOverlay() : null;
      if (ov && typeof resetCockpitOverlayDecals === 'function') {
        resetCockpitOverlayDecals(ov);
      }
      if (state) state.continuousFireDecalActive = false;
    },
    list() {
      const names = [];
      const ov = (typeof window.getActiveCockpitCracksOverlay === 'function') ? window.getActiveCockpitCracksOverlay() : null;
      if (ov && typeof ov.traverse === 'function') {
        ov.traverse((obj) => {
          if (obj.isMesh && (obj.name.toLowerCase().includes('decal') || (obj.userData && obj.userData.isDecal))) {
            names.push(obj.name);
          }
        });
      }
      return names;
    }
  };
  if (typeof window !== 'undefined') {
    window.weaponDecalController = weaponDecalController;
    window.DECAL_CONFIG = window.DECAL_CONFIG || {
      allEnabled: true,
      spiderWebEnabled: true,
      burnsEnabled: true,
      strikesEnabled: true,
      opacity: 0.9
    };
    window.toggleDecalMesh = window.toggleDecalMesh || function toggleDecalMesh(name, visible) {
      const ov = (typeof window.getActiveCockpitCracksOverlay === 'function') ? window.getActiveCockpitCracksOverlay() : null;
      if (!ov) return false;
      const target = ov.getObjectByName(name);
      if (!target) return false;
      target.visible = (visible === undefined) ? !target.visible : Boolean(visible);
      return target.visible;
    };
    window.applyDecalsVisibility = window.applyDecalsVisibility || function applyDecalsVisibility() {
      const cfg = window.DECAL_CONFIG;
      const ov = (typeof window.getActiveCockpitCracksOverlay === 'function') ? window.getActiveCockpitCracksOverlay() : null;
      if (!ov || !cfg) return;
      ov.traverse((obj) => {
        if (!obj.isMesh || !obj.name.toLowerCase().includes('decal')) return;
        const lname = obj.name.toLowerCase();
        if (!cfg.allEnabled) {
          obj.visible = false;
        } else if (lname.includes('spider') || lname.includes('web')) {
          if (!cfg.spiderWebEnabled) obj.visible = false;
        } else if (lname.includes('burn')) {
          if (!cfg.burnsEnabled) obj.visible = false;
        } else if (lname.includes('strike')) {
          if (!cfg.strikesEnabled) obj.visible = false;
        }
        if (obj.material && obj.material.transparent && typeof cfg.opacity === 'number') {
          obj.material.opacity = cfg.opacity;
        }
      });
    };
  }

  wormholeControls = createControlsAndHapticsSuite({
    camera,
    state,
    weaponsSystem,
    scene,
    getEnemies: () => active3DEnemies,
    onFire: (opts) => { if (typeof fireLaserBeam === 'function') fireLaserBeam(opts); },
    onToast: (msg, ms) => { if (typeof showToast === 'function') showToast(msg, ms); },
    onDecalContinuousFire: (on) => weaponDecalController.setContinuousFire(on)
  });
  if (typeof window !== 'undefined') {
    window.wormholeControls = wormholeControls;
  }
} catch (ctrlErr) {
  console.warn('[Wormhole XR] Controls & haptics init warning:', ctrlErr);
}

// Native VR (WebXR / Meta Quest) 6DoF Cockpit & Motion-Comfort Suite (Prompt d)
try {
  vrCockpitSuite = createVRCockpitSuite({
    scene,
    renderer,
    camera,
    cameraRig,
    state,
    controllers,
    pbrSuite: sharedProceduralPBR,
    onFirePrimary: (opts) => { if (typeof fireLaserBeam === 'function') fireLaserBeam(opts); },
    onDecalContinuousFire: (on) => {
      if (typeof window !== 'undefined' && window.weaponDecalController) {
        window.weaponDecalController.setContinuousFire(on);
      }
    },
    onSelectWeaponIndex: (idx) => {
      if (wormholeControls && typeof wormholeControls.cycleWeapon === 'function') {
        wormholeControls.cycleWeapon(1);
      }
    },
    onToast: (msg, ms) => { if (typeof showToast === 'function') showToast(msg, ms); }
  });
  if (typeof window !== 'undefined') {
    window.vrCockpitSuite = vrCockpitSuite;
  }
} catch (vrErr) {
  console.warn('[Wormhole XR] VR cockpit suite init warning:', vrErr);
}

// Native ARCore (Mixed Reality) Tabletop & Room-Scale Spatial Mode (Prompt e)
try {
  arcoreSpatialSuite = createARCoreSpatialSuite({
    scene,
    renderer,
    camera,
    state,
    getEnemies: () => active3DEnemies,
    onFire: (opts) => { if (typeof fireLaserBeam === 'function') fireLaserBeam(opts); },
    onToast: (msg, ms) => { if (typeof showToast === 'function') showToast(msg, ms); }
  });
  if (typeof window !== 'undefined') {
    window.arcoreSpatialSuite = arcoreSpatialSuite;
  }
} catch (arErr) {
  console.warn('[Wormhole XR] ARCore spatial suite init warning:', arErr);
}

// Unified Dual Object Pooling (EnvironmentPool + CharacterPool at y = -10000) & < 80 Draw-Call Batching (Prompt f)
try {
  dualPoolSystem = createDualPoolSystem({
    scene,
    renderer,
    camera,
    device: currentActiveDeviceType
  });
  if (typeof window !== 'undefined') {
    window.dualPoolSystem = dualPoolSystem;
    window.EnvironmentPool = dualPoolSystem.environmentPool;
    window.CharacterPool = dualPoolSystem.characterPool;
    window.POOL_PARK_Y = POOL_PARK_Y;
    window.getWormholeDrawCallAudit = () => dualPoolSystem.getDrawCallAudit();
  }
} catch (poolErr) {
  console.warn('[Wormhole XR] Dual pool system init warning:', poolErr);
}

// Between-Stage 3D Holographic Overclock Cards, Endless Singularity Overdrive, Daily Seeded Runs & Platform Leaderboards (Prompt g)
try {
  overclockEndgame = createOverclockAndEndgameSuite({
    scene,
    camera,
    state,
    onToast: (msg, ms) => { if (typeof showToast === 'function') showToast(msg, ms); },
    onFireWingman: (origin, dir) => {
      if (dualPoolSystem && typeof dualPoolSystem.spawnInstancedBolt === 'function') {
        dualPoolSystem.spawnInstancedBolt(origin, dir, 260);
      }
    }
  });
  if (typeof window !== 'undefined') {
    window.overclockEndgame = overclockEndgame;
  }
} catch (ocErr) {
  console.warn('[Wormhole XR] Overclock & Endgame suite init warning:', ocErr);
}

// Week 5 Prompt a: Frequency-Matched Weapon Synergy, 0.42s ±34° Thruster Evade, Gravity Graze & [Q] Aegis Shield Pulse
let week5Synergy = null;
try {
  week5Synergy = createWeek5CombatSynergy({
    scene,
    camera,
    state,
    weaponsSystem,
    getActiveEnemies: () => active3DEnemies,
    getEnemyBolts: () => enemyBolts,
    getLaserBolts: () => laserBolts,
    getPlayerPosition: () => getActivePlayerPosition(),
    canDestroyEnemy: (e, pPos) => canPlayerDestroyEnemy(e, pPos),
    destroyEnemy: (e, idx, ignoreRange) => destroyEnemyInstance(e, idx, ignoreRange),
    triggerHitSpark: (pos, isShield) => triggerEnemyHitSpark(pos, isShield),
    triggerShieldDecalHit: (mesh, dir) => triggerEnemyShieldDecalHit(mesh, dir),
    triggerShieldDecimation: (e, dir, opts) => triggerEnemyShieldDecimationPooled(e, dir, opts),
    syncShieldDecals: (mesh, cur, max) => syncEnemyShieldDecals(mesh, cur, max),
    onToast: (msg, ms) => { if (typeof showToast === 'function') showToast(msg, ms); },
    audioMgr
  });
  if (typeof window !== 'undefined') {
    window.week5Synergy = week5Synergy;
  }
} catch (w5aErr) {
  console.warn('[Wormhole XR] Week 5 Combat Synergy init warning:', w5aErr);
}

// Week 5 Prompt b: Escalating 6-Stage Difficulty Rebalance & Zero-Dead-Zone < 5,000 KM 3.5s Warp Transitions
let week5StagePacing = null;
try {
  week5StagePacing = createWeek5StagePacing({
    scene,
    state,
    CONFIG,
    getCurrentStage: () => currentActiveStage,
    getActiveEnemies: () => active3DEnemies,
    getWormholeDistanceKm: () => getWormholeDistanceKm(),
    spawnReinforcementWave: (count, cfg) => spawnEnemyWaveFromPool(count, cfg),
    triggerWarpTunnel: (opts) => {
      if (typeof window !== 'undefined' && typeof window.enterCurvingWarpTunnel === 'function') {
        window.enterCurvingWarpTunnel({ durationSec: (opts && opts.durationSec) || 3.5 });
      } else {
        state.isHyperWarping = true;
      }
    },
    onToast: (msg, ms) => { if (typeof showToast === 'function') showToast(msg, ms); }
  });
  if (typeof window !== 'undefined') {
    window.week5StagePacing = week5StagePacing;
  }
} catch (w5bErr) {
  console.warn('[Wormhole XR] Week 5 Stage Pacing init warning:', w5bErr);
}

// Week 5 Prompt c: Platform-Aware Enemy Caps & Choreographed 3D Squad Formation Director
let week5Formations = null;
try {
  week5Formations = createWeek5FormationDirector({
    state,
    getDeviceType: () => currentActiveDeviceType,
    getActiveEnemies: () => active3DEnemies,
    getPlayerPosition: () => getActivePlayerPosition(),
    syncShieldDecals: (mesh, cur, max) => syncEnemyShieldDecals(mesh, cur, max),
    onToast: (msg, ms) => { if (typeof showToast === 'function') showToast(msg, ms); }
  });
  if (typeof window !== 'undefined') {
    window.week5Formations = week5Formations;
  }
} catch (w5cErr) {
  console.warn('[Wormhole XR] Week 5 Formation Director init warning:', w5cErr);
}

// Week 5 Prompt d: Procedural Modular Enemy Kitbasher & 8 Distinct Sci-Fi Archetypes
let week5EnemyKitbasher = null;
try {
  week5EnemyKitbasher = createWeek5EnemyKitbasher({
    scene,
    state,
    getActiveEnemies: () => active3DEnemies,
    getPlayerPosition: () => getActivePlayerPosition(),
    onToast: (msg, ms) => { if (typeof showToast === 'function') showToast(msg, ms); }
  });
  if (typeof window !== 'undefined') {
    window.week5EnemyKitbasher = week5EnemyKitbasher;
  }
} catch (w5dErr) {
  console.warn('[Wormhole XR] Week 5 Enemy Kitbasher init warning:', w5dErr);
}

// Week 5 Prompt e: Multi-Phase Stage Bosses for Stages 1-4 and 6
let week5StageBosses = null;
try {
  week5StageBosses = createWeek5StageBosses({
    scene,
    camera,
    state,
    getActiveEnemies: () => active3DEnemies,
    getPlayerPosition: () => getActivePlayerPosition(),
    getCurrentStage: () => currentActiveStage,
    destroyEnemy: (e, idx, ignoreRange) => destroyEnemyInstance(e, idx, ignoreRange),
    fireEnemyBolt: (e, wpn) => fireEnemyWeaponBolt(e, wpn),
    onToast: (msg, ms) => { if (typeof showToast === 'function') showToast(msg, ms); }
  });
  if (typeof window !== 'undefined') {
    window.week5StageBosses = week5StageBosses;
  }
} catch (w5eErr) {
  console.warn('[Wormhole XR] Week 5 Stage Bosses init warning:', w5eErr);
}

// Week 5 Prompt f: Stage 5 Final Boss Complete Rework — 34m 4-Phase SINGULARITY OVERLORD TITAN
let week5OverlordTitan = null;
try {
  week5OverlordTitan = createWeek5OverlordTitan({
    scene,
    camera,
    state,
    getActiveEnemies: () => active3DEnemies,
    getPlayerPosition: () => getActivePlayerPosition(),
    getCurrentStage: () => currentActiveStage,
    destroyEnemy: (e, idx, ignoreRange) => destroyEnemyInstance(e, idx, ignoreRange),
    fireEnemyBolt: (e, wpn) => fireEnemyWeaponBolt(e, wpn),
    onToast: (msg, ms) => { if (typeof showToast === 'function') showToast(msg, ms); }
  });
  if (typeof window !== 'undefined') {
    window.week5OverlordTitan = week5OverlordTitan;
  }
} catch (w5fErr) {
  console.warn('[Wormhole XR] Week 5 Overlord Titan init warning:', w5fErr);
}

// Week 5 Prompt g: 4 Unlockable Playable Hero Starfighters + Combo-Earned Wingman Micro-Drones
let week5HeroStarfighters = null;
try {
  week5HeroStarfighters = createWeek5HeroStarfighters({
    scene,
    camera,
    state,
    getActiveEnemies: () => active3DEnemies,
    onToast: (msg, ms) => { if (typeof showToast === 'function') showToast(msg, ms); }
  });
  if (typeof window !== 'undefined') {
    window.week5HeroStarfighters = week5HeroStarfighters;
  }
} catch (w5gErr) {
  console.warn('[Wormhole XR] Week 5 Hero Starfighters init warning:', w5gErr);
}

// Week 5 Prompt h: Pooled 3D Instanced Explosion VFX Overhaul (Hex Shards, Shockwave Rings, Spark Ribbons, Size-Limited Core Flashes)
let week5Explosions = null;
try {
  week5Explosions = createWeek5InstancedExplosions({
    scene,
    camera
  });
  if (typeof window !== 'undefined') {
    window.week5Explosions = week5Explosions;
  }
} catch (w5hErr) {
  console.warn('[Wormhole XR] Week 5 Instanced Explosions init warning:', w5hErr);
}

// Week 5 Magnetic Proximity Mines (8.5m magnetic pull, outrun & drift, 2.0m lethal explosion -> Game Over) + Roam-to-Clear Mission Incentive
let week5MagneticMines = null;
try {
  week5MagneticMines = createWeek5MagneticMines({
    scene,
    camera,
    state,
    getActiveEnemies: () => active3DEnemies,
    getPlayerPosition: () => getActivePlayerPosition(),
    triggerGameOver: () => { if (typeof triggerGameOver === 'function') triggerGameOver(); }
  });
  if (typeof window !== 'undefined') {
    window.week5MagneticMines = week5MagneticMines;
  }
} catch (w5mErr) {
  console.warn('[Wormhole XR] Week 5 Magnetic Mines init warning:', w5mErr);
}

// Quick Red X Exit buttons (HUD, Countdown, and Splash)
// Undoes fullscreen first (if active) and immediately returns to https://calmchessgames.com
let lastQuickExitActionAt = 0;
const handleXExitFullscreenAndReturnHome = (reason) => (e) => {
  if (e) {
    if (e.cancelable) e.preventDefault();
    e.stopPropagation();
  }
  const now = performance.now();
  if (now - lastQuickExitActionAt < 280) return;
  lastQuickExitActionAt = now;
  exitFullscreenAndQuitGame(reason);
};

const btnQuickExit = document.getElementById('btn-quick-exit');
if (btnQuickExit) {
  const onQuickExit = handleXExitFullscreenAndReturnHome('hud-x-button');
  btnQuickExit.addEventListener('click', onQuickExit);
  btnQuickExit.addEventListener('touchend', onQuickExit, { passive: false });
}

const btnCountdownExitFullscreen = document.getElementById('btn-countdown-exit-fullscreen');
if (btnCountdownExitFullscreen) {
  const onCountdownExit = handleXExitFullscreenAndReturnHome('countdown-x-button');
  btnCountdownExitFullscreen.addEventListener('click', onCountdownExit);
  btnCountdownExitFullscreen.addEventListener('touchend', onCountdownExit, { passive: false });
}

const btnSplashExit = document.getElementById('btn-splash-exit');
if (btnSplashExit) {
  const onSplashExit = handleXExitFullscreenAndReturnHome('splash-x-button');
  btnSplashExit.addEventListener('click', onSplashExit);
  btnSplashExit.addEventListener('touchend', onSplashExit, { passive: false });
}

// Restart button & keyboard shortcut listener for Game Over screen
const btnRestartGame = document.getElementById('btn-restart-game');
const gameOverModalEl = document.getElementById('game-over-modal');
let restartDebounceTime = 0;
const onRestartMissionTrigger = (e) => {
  if (e) {
    if (e.cancelable) e.preventDefault();
    e.stopPropagation();
  }
  const now = performance.now();
  if (now - restartDebounceTime < 500) return;
  restartDebounceTime = now;
  restartGame();
};
if (btnRestartGame) {
  btnRestartGame.addEventListener('click', onRestartMissionTrigger);
  btnRestartGame.addEventListener('touchend', onRestartMissionTrigger, { passive: false });
}
if (gameOverModalEl) {
  gameOverModalEl.addEventListener('click', (e) => {
    if (e && e.target && e.target.closest && e.target.closest('#btn-restart-game')) {
      onRestartMissionTrigger(e);
    }
  });
}

// Quit button listener for Game Over screen (returns to calmchessgames.com)
const btnQuitGame = document.getElementById('btn-quit-game');
if (btnQuitGame) {
  const onQuit = (e) => {
    if (e) {
      if (e.cancelable) e.preventDefault();
      e.stopPropagation();
    }
    quitGame();
  };
  btnQuitGame.addEventListener('click', onQuit);
  btnQuitGame.addEventListener('touchend', onQuit, { passive: false });
}

window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const modal = document.getElementById('game-over-modal');
  const isModalVisible = !!(modal && modal.style.display === 'flex');
  if (state.isGameOver && isModalVisible) {
    if (e.code === 'KeyR' || e.code === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      restartGame();
    } else if (e.code === 'Escape' || e.code === 'KeyQ') {
      e.preventDefault();
      quitGame();
    }
  }
});

// Initial mobile snap grid calculation
updateMobileSnapGrid();

// Auto-synchronize Game Manager whenever player switches back to game tab from Admin Console
if (typeof window !== 'undefined') {
  window.addEventListener('focus', () => {
    if (isStageTransitionInProgress || state.isGameOver || state.isCountdownActive) return;
    syncGameManagerFromDatabase(currentActiveStage, currentActiveDeviceType, activeStageTransitionSeq);
  });
}
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      if (isStageTransitionInProgress || state.isGameOver || state.isCountdownActive) return;
      syncGameManagerFromDatabase(currentActiveStage, currentActiveDeviceType, activeStageTransitionSeq);
    }
  });
}

runStartupDiagnosticsAndSplashScreen();
