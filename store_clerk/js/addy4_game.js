/**
 * Calm Chess Games — Addy's Walmart Store Clerk XR (store_clerk/addy4.html — Meshy 3D Edition)
 * Duplicated & upgraded from addy_game.js without altering addy.html or its .js files:
 *  - Procedural 3D props, environment, items, and characters replaced with Meshy-generated GLBs
 *  - Strictly Separated Pools: EnvironmentAssetPool, CharacterAssetPool, and ItemPropPool
 *  - 4 unique Meshy Auto-Rigged customers + 4 unique Meshy Auto-Rigged kids animated with
 *    48 industry-standard Meshy animation clips driven by NonRepeatingAnimationController
 *  - PA Mic Audio-Completion Guarantee: parent waits until the PA mic chime & spoken announcement
 *    finish completely before arriving to pick up the lost kid
 *  - Zero-Slide Checkout Clicking Fix: clicking anywhere on Checkout Lane #1, belt, register,
 *    scanner, or waiting shoppers NEVER triggers floor-click sliding movement
 */

import * as THREE from 'three';
import { XRControllerModelFactory } from 'three/addons/webxr/XRControllerModelFactory.js';
import { createAddyAudioEngine } from './addy4_audio.js';
import {
  PERF_PROFILE,
  ITEM_LIST,
  ITEM_META,
  LOST_KID_NAMES,
  AISLE_CONFIGS,
  createWalmartEnvironment,
  createStoreWallClock,
  createWalmartAisleBay,
  buildInstancedDecorativeItems,
  freezeStaticMatrices,
  createStockCart,
  createPaMicStation,
  createCheckoutAisle,
  createBreakroomArea,
  createNameBadgeTexture
} from './addy4_models.js?v=20261204_local_glbs';
import {
  createEnvironmentPool,
  createCharacterPool,
  createItemPropPool,
  deduplicateStaticProceduralTextures
} from './addy4_pool.js?v=20261204_local_glbs';

(function initAddy4WalmartMeshyXR() {
  'use strict';

  const canvas = document.getElementById('xr-canvas');
  const clockEl = document.getElementById('hud-clock');
  const tipsEl = document.getElementById('hud-tips');
  const tipsPillEl = document.getElementById('hud-tips-pill');
  const stockedEl = document.getElementById('hud-stocked');
  const checkoutsEl = document.getElementById('hud-checkouts');
  const kidsEl = document.getElementById('hud-kids');
  const reticleEl = document.getElementById('reticle');
  const paBannerEl = document.getElementById('pa-banner');
  const paTextEl = document.getElementById('pa-text');
  const fullLoaderEl = document.getElementById('full-page-loader');
  const loaderBarEl = document.getElementById('loader-bar');
  const loaderProgressEl = document.getElementById('loader-progress');
  const loaderPercentEl = document.getElementById('loader-percent');
  const loaderStatusEl = document.getElementById('loader-status');
  const loaderStageEnvEl = document.getElementById('loader-stage-env');
  const loaderStageItemsEl = document.getElementById('loader-stage-items');
  const loaderStageCharsEl = document.getElementById('loader-stage-chars');
  const btnMute = document.getElementById('btn-mute');
  const btnEnterVr = document.getElementById('btn-enter-vr');
  const btnEnterAr = document.getElementById('btn-enter-ar');
  const shiftDialog = document.getElementById('shift-complete-dialog');
  const summaryTipsEl = document.getElementById('summary-tips');
  const summaryStockedEl = document.getElementById('summary-stocked');
  const summaryCheckoutsEl = document.getElementById('summary-checkouts');
  const summaryKidsEl = document.getElementById('summary-kids');
  const summaryFoodEl = document.getElementById('summary-food');
  const btnPlayAgain = document.getElementById('btn-play-again');

  // Mobile Touch Controls
  const touchMoveZone = document.getElementById('touch-move-zone');
  const touchMoveKnob = document.getElementById('touch-move-knob');
  const touchLookZone = document.getElementById('touch-look-zone');
  const touchLookKnob = document.getElementById('touch-look-knob');
  const touchBtnInteract = document.getElementById('touch-btn-interact');
  const touchBtnSquish = document.getElementById('touch-btn-squish');
  const touchBtnTurn180 = document.getElementById('touch-btn-turn180');

  const audio = createAddyAudioEngine();

  // Main-thread yield helper (scheduler.yield with setTimeout fallback per web perf guidance)
  function yieldToMain() {
    if (typeof window !== 'undefined' && 'scheduler' in window && typeof window.scheduler.yield === 'function') {
      return window.scheduler.yield();
    }
    return new Promise((resolve) => setTimeout(resolve, 0));
  }

  // ---------------------------------------------------------------------------
  // Shift Timeline Constants
  // 0 min = 11:30 AM (Walmart Opens!)
  // 690 min = 11:00 PM (Lunch Break!)
  // 720 min = 11:30 PM (Lunch Ends)
  // 1456 min = 11:46 AM Next Day (Go Home & Lock Doors with Addy's Keys!)
  // ---------------------------------------------------------------------------
  const SHIFT_START_HOUR_MIN = 11 * 60 + 30;
  const LUNCH_START_MIN = 690;
  const LUNCH_END_MIN = 720;
  const SHIFT_END_MIN = 1456;

  const state = {
    worldReady: false,
    charactersReady: false,
    gameReady: false,
    shiftMinutes: 0,
    hasEnteredStore: false,
    phase: 'arriving',
    lunchTriggered: false,
    lunchCompleted: false,
    doorsLocked: false,
    lockAnimTimer: 0,
    tipsEarned: 0,
    stockedCount: 0,
    checkoutsCount: 0,
    kidsReunited: 0,
    freeFoodGiven: 0,
    combo: 0,
    lastStockTime: 0,
    heldItem: null,
    holdingKeys: false,
    cartEntries: [],
    activeLostKid: null,
    activeParent: null,
    flyingTipAnim: null,
    nextKidShiftMin: 75,
    kidSeedCounter: 0,
    micActiveTimer: 0,
    paAnnouncementInProgress: false,
    paCallToken: 0,
    paBannerTimer: 0,
    doorOpenAmount: 0,
    doorsWereOpen: false,
    laserFlashTimer: 0,
    cashDrawerTimer: 0,
    isInXR: false,
    xrMode: null,
    vrSupported: false,
    arSupported: false,
    isMobile: false,
    touchMove: { x: 0, y: 0 },
    touchLook: { x: 0, y: 0 },
    quickTurnRemaining: 0,
    moveTarget: null,
    footstepAccum: 0,
    checkoutShoppers: [],
    beltItems: [],
    scanningAnims: [],
    checkoutRunningTotal: 0,
    nextShopperSpawnTimer: 1.5
  };

  // ---------------------------------------------------------------------------
  // Mobile Device Detection (auto-hide touch controls on Desktop & VR)
  // ---------------------------------------------------------------------------
  let hasTouchInteraction = false;

  function isVrHeadsetUA() {
    const ua = navigator.userAgent || '';
    return /Quest|Oculus|Vision|Pico|Vive|Wolvic/i.test(ua);
  }

  function detectMobileInUse() {
    if (state.isInXR || isVrHeadsetUA()) return false;
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('mobile') === '1') return true;
      if (params.get('mobile') === '0') return false;
    } catch (_) {}
    const ua = navigator.userAgent || '';
    if (/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobi/i.test(ua) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ||
      Boolean(navigator.userAgentData && navigator.userAgentData.mobile)) {
      return true;
    }
    const hasTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
    if (hasTouch && window.matchMedia && window.matchMedia('(pointer: coarse)').matches) {
      return true;
    }
    if (hasTouch && (hasTouchInteraction || Math.min(window.innerWidth, window.innerHeight) <= 1024)) {
      return true;
    }
    return hasTouchInteraction;
  }

  function updateMobileTouchVisibility() {
    const isMobile = detectMobileInUse();
    state.isMobile = isMobile;
    document.body.classList.toggle('show-touch-controls', isMobile);
    if (!isMobile) resetTouchControls();
    return isMobile;
  }

  // ---------------------------------------------------------------------------
  // Formatting & HUD Helpers
  // ---------------------------------------------------------------------------
  function formatMoney(amount) {
    return '$' + Number(amount || 0).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  function formatShiftClock(minsFromStart) {
    const clamped = Math.min(SHIFT_END_MIN, Math.max(0, Math.floor(minsFromStart)));
    const totalMins = (SHIFT_START_HOUR_MIN + clamped) % (24 * 60);
    const h24 = Math.floor(totalMins / 60);
    const m = totalMins % 60;
    const ampm = h24 >= 12 ? 'PM' : 'AM';
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${h12}:${String(m).padStart(2, '0')} ${ampm}`;
  }

  function updateHudCounters(popTip = false) {
    if (tipsEl) tipsEl.textContent = formatMoney(state.tipsEarned);
    if (stockedEl) stockedEl.textContent = String(state.stockedCount);
    if (checkoutsEl) checkoutsEl.textContent = String(state.checkoutsCount);
    if (kidsEl) kidsEl.textContent = String(state.kidsReunited);
    if (popTip && tipsPillEl) {
      tipsPillEl.classList.remove('is-pop');
      void tipsPillEl.offsetWidth;
      tipsPillEl.classList.add('is-pop');
    }
  }

  function showPaBanner(text, duration = 5.4) {
    if (!paBannerEl || !paTextEl) return;
    paTextEl.textContent = text;
    paBannerEl.hidden = false;
    state.paBannerTimer = duration;
  }

  // ---------------------------------------------------------------------------
  // Three.js Renderer (Adaptive Mobile / Tablet / Desktop), Scene & Lighting
  // ---------------------------------------------------------------------------
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: PERF_PROFILE.antialias,
      alpha: false,
      stencil: false,
      powerPreference: 'high-performance'
    });
  } catch (err) {
    console.error('[Addy4WalmartMeshyXR] WebGL unavailable:', err);
    if (loaderStatusEl) loaderStatusEl.textContent = 'WebGL is unavailable in this browser.';
    return;
  }

  let currentDpr = Math.min(window.devicePixelRatio || 1, PERF_PROFILE.maxDpr);
  renderer.setPixelRatio(currentDpr);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = PERF_PROFILE.isMobile ? THREE.LinearToneMapping : THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = PERF_PROFILE.isMobile ? 1.04 : 1.06;
  renderer.shadowMap.enabled = PERF_PROFILE.useShadows;
  if (PERF_PROFILE.useShadows) {
    renderer.shadowMap.type = THREE.PCFShadowMap;
  }
  renderer.xr.enabled = true;

  const scene = new THREE.Scene();
  const skyColorDay = new THREE.Color(0x7dd3fc);
  const skyColorSunset = new THREE.Color(0xf97316);
  const skyColorNight = new THREE.Color(0x0b1530);
  const skyColorDawn = new THREE.Color(0xfda4af);
  const activeSkyColor = skyColorDay.clone();
  scene.background = activeSkyColor;
  scene.fog = new THREE.FogExp2(0x7dd3fc, PERF_PROFILE.isMobile ? 0.011 : 0.0082);

  // Player Rig — Starts outside in the Walmart Parking Lot facing the Walmart Storefront!
  const playerRig = new THREE.Group();
  playerRig.position.set(0, 0, 25.5);
  scene.add(playerRig);

  const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.08, PERF_PROFILE.cameraFar);
  camera.position.set(0, 1.56, 0);
  playerRig.add(camera);

  // Hand Hold Anchors
  const heldAnchorDesktop = new THREE.Group();
  heldAnchorDesktop.position.set(0.36, -0.26, -0.62);
  camera.add(heldAnchorDesktop);

  // Adaptive Lighting Budget (cuts fragment shader light loops by >50% on mobile & tablet!)
  const hemiLight = new THREE.HemisphereLight(0xfffdf5, 0xcbd5e1, PERF_PROFILE.isMobile ? 1.42 : (PERF_PROFILE.isTablet ? 1.18 : 1.02));
  scene.add(hemiLight);

  const sunDirLight = new THREE.DirectionalLight(0xffffff, PERF_PROFILE.isMobile ? 1.22 : 1.35);
  sunDirLight.position.set(12, 18, 16);
  if (PERF_PROFILE.useShadows) {
    sunDirLight.castShadow = true;
    sunDirLight.shadow.mapSize.set(1024, 1024);
    sunDirLight.shadow.camera.near = 1;
    sunDirLight.shadow.camera.far = 55;
    sunDirLight.shadow.camera.left = -22;
    sunDirLight.shadow.camera.right = 22;
    sunDirLight.shadow.camera.top = 22;
    sunDirLight.shadow.camera.bottom = -22;
  }
  scene.add(sunDirLight);

  let interiorLight1 = null;
  let interiorLight2 = null;
  let lunchSpotLight = null;
  let lockGlowLight = null;

  if (PERF_PROFILE.isMobile) {
    // Single bright interior fill light on mobile keeps store crisp with minimal PBR cost
    interiorLight1 = new THREE.PointLight(0xfffaf0, 0.95, 36);
    interiorLight1.position.set(0, 5.4, -3);
    scene.add(interiorLight1);
  } else if (PERF_PROFILE.isTablet) {
    interiorLight1 = new THREE.PointLight(0xfffaf0, 1.15, 28);
    interiorLight1.position.set(0, 5.2, 2);
    scene.add(interiorLight1);

    interiorLight2 = new THREE.PointLight(0xfffaf0, 1.1, 28);
    interiorLight2.position.set(0, 5.2, -10);
    scene.add(interiorLight2);
  } else {
    interiorLight1 = new THREE.PointLight(0xfffaf0, 1.2, 28);
    interiorLight1.position.set(0, 5.2, 2);
    scene.add(interiorLight1);

    interiorLight2 = new THREE.PointLight(0xfffaf0, 1.15, 28);
    interiorLight2.position.set(0, 5.2, -10);
    scene.add(interiorLight2);

    lunchSpotLight = new THREE.PointLight(0xfef08a, 0.35, 10);
    lunchSpotLight.position.set(-14.6, 3.8, 7.6);
    scene.add(lunchSpotLight);

    lockGlowLight = new THREE.PointLight(0xffc220, 0.0, 8);
    lockGlowLight.position.set(2.26, 2.0, 13.0);
    scene.add(lockGlowLight);
  }

  // ---------------------------------------------------------------------------
  // STRICTLY SEPARATE POOLS: Environment Pool, Character Pool & Item Pool!
  // ---------------------------------------------------------------------------
  const envPool = createEnvironmentPool(scene);
  const characterPool = createCharacterPool(scene);
  const itemPool = createItemPropPool(scene);

  if (typeof window !== 'undefined') {
    window.__envPool = envPool;
    window.__characterPool = characterPool;
    window.__itemPool = itemPool;
  }

  let envProg = { done: 0, total: envPool.totalCount };
  let itemProg = { done: 0, total: itemPool.totalCount };
  let charProg = { done: 0, total: characterPool.totalFiles };
  let hydrationWeight = 0; // 0..10 for hydration + shader warmup

  function updateFullPageLoaderUi(customStatus = null) {
    const envFrac = envProg.total > 0 ? Math.min(1, envProg.done / envProg.total) : 1;
    const itemFrac = itemProg.total > 0 ? Math.min(1, itemProg.done / itemProg.total) : 1;
    const charFrac = charProg.total > 0 ? Math.min(1, charProg.done / charProg.total) : 1;
    const pct = Math.min(100, Math.round(envFrac * 35 + itemFrac * 25 + charFrac * 30 + hydrationWeight));

    if (loaderBarEl) loaderBarEl.style.width = `${pct}%`;
    if (loaderProgressEl) loaderProgressEl.setAttribute('aria-valuenow', String(pct));
    if (loaderPercentEl) loaderPercentEl.textContent = `${pct}%`;

    if (loaderStageEnvEl) loaderStageEnvEl.classList.toggle('is-ready', envPool.ready || envFrac >= 1);
    if (loaderStageItemsEl) loaderStageItemsEl.classList.toggle('is-ready', itemPool.ready || itemFrac >= 1);
    if (loaderStageCharsEl) loaderStageCharsEl.classList.toggle('is-ready', characterPool.ready || charFrac >= 1);

    if (loaderStatusEl) {
      if (customStatus) {
        loaderStatusEl.textContent = customStatus;
      } else if (!envPool.ready || !itemPool.ready) {
        loaderStatusEl.textContent = `Loading 3D Store (${envProg.done}/${envProg.total}) & Items (${itemProg.done}/${itemProg.total})...`;
      } else if (!characterPool.ready) {
        loaderStatusEl.textContent = `Loading Animated Characters (${charProg.done}/${charProg.total})...`;
      } else {
        loaderStatusEl.textContent = 'Preparing Storefront...';
      }
    }
  }

  function dismissFullPageLoader() {
    hydrationWeight = 10;
    updateFullPageLoaderUi('Store Open — Welcome, Addy!');
    if (fullLoaderEl) {
      fullLoaderEl.classList.add('is-done');
      setTimeout(() => {
        if (fullLoaderEl) fullLoaderEl.hidden = true;
      }, 420);
    }
  }

  // World component references (hydrated once envPool + itemPool finish)
  let env = null;
  let backClock = null;
  let frontClock = null;
  let aisleBays = [];
  let allShelfSlots = [];
  let stockCarts = [];
  let paMic = null;
  let checkout = null;
  let breakroom = null;
  let storeKeysMesh = new THREE.Group();
  storeKeysMesh.visible = false;
  heldAnchorDesktop.add(storeKeysMesh);

  // ---------------------------------------------------------------------------
  // Pooled Particle Burst Helper
  // ---------------------------------------------------------------------------
  const activeParticles = [];

  function spawnSparkleBurst(worldPos, colors = [0xffc220, 0x0071ce, 0x4ade80], count = 16) {
    for (let i = 0; i < count; i++) {
      const col = colors[i % colors.length];
      const mesh = itemPool.spawnParticle(worldPos, col);
      if (!mesh) continue;
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.2 + Math.random() * 2.8;
      const maxLife = 0.55 + Math.random() * 0.55;
      activeParticles.push({
        mesh,
        vel: new THREE.Vector3(Math.cos(angle) * speed, 1.8 + Math.random() * 2.8, Math.sin(angle) * speed),
        life: maxLife,
        maxLife
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Populate Stock Carts from ItemPropPool
  // ---------------------------------------------------------------------------
  function populateCart(cartIndex) {
    const cart = stockCarts[cartIndex];
    if (!cart || !itemPool.ready) return;

    const usedSlots = new Set(
      state.cartEntries.filter((e) => e.cartIndex === cartIndex).map((e) => e.slotIndex)
    );

    const maxSlots = Math.min(cart.slotPositions.length, PERF_PROFILE.cartItemsPerCart || cart.slotPositions.length);
    for (let s = 0; s < maxSlots; s++) {
      if (usedSlots.has(s)) continue;
      const itemType = ITEM_LIST[(s + cartIndex * 2) % ITEM_LIST.length];
      const homePos = cart.slotPositions[s].clone();
      const mesh = itemPool.spawnItem(itemType, homePos, cart.group);
      if (!mesh) continue;

      const entry = {
        mesh,
        itemType,
        cartIndex,
        slotIndex: s,
        homePos,
        bobPhase: Math.random() * Math.PI * 2
      };
      mesh.userData.interactable = true;
      mesh.userData.kind = 'cart_item';
      mesh.userData.cartEntry = entry;
      if (mesh.userData.hitProxy) {
        mesh.userData.hitProxy.userData.interactable = true;
        mesh.userData.hitProxy.userData.kind = 'cart_item';
        mesh.userData.hitProxy.userData.cartEntry = entry;
      }
      state.cartEntries.push(entry);
    }
  }

  function populateAllCarts() {
    for (let i = 0; i < stockCarts.length; i++) {
      populateCart(i);
    }
  }

  // ---------------------------------------------------------------------------
  // Holding, Playing With & Restocking Items
  // ---------------------------------------------------------------------------
  function getActiveHoldAnchor() {
    return state.isInXR ? xrRightHoldAnchor : heldAnchorDesktop;
  }

  function grabCartItem(entry) {
    if (!entry || state.heldItem || state.doorsLocked) return;
    const idx = state.cartEntries.indexOf(entry);
    if (idx !== -1) state.cartEntries.splice(idx, 1);

    const mesh = entry.mesh;
    mesh.userData.interactable = false;
    delete mesh.userData.kind;
    delete mesh.userData.cartEntry;
    if (mesh.userData.hitProxy) {
      mesh.userData.hitProxy.userData.interactable = false;
      delete mesh.userData.hitProxy.userData.kind;
      delete mesh.userData.hitProxy.userData.cartEntry;
    }

    const anchor = getActiveHoldAnchor();
    anchor.add(mesh);
    mesh.position.set(0, 0, 0);
    mesh.rotation.set(0, 0, 0);
    mesh.scale.set(1, 1, 1);

    state.heldItem = {
      mesh,
      itemType: entry.itemType,
      squishTime: 0.35,
      clickTime: entry.itemType === 'clicker' ? 0.3 : 0
    };

    audio.playPickup(entry.itemType);
    vibrateGamepad(65, 0.2, 0.4);

    const remainingOnCart = state.cartEntries.filter((e) => e.cartIndex === entry.cartIndex).length;
    if (remainingOnCart <= 2) {
      setTimeout(() => populateCart(entry.cartIndex), 850);
    }
  }

  function returnHeldItemToCart() {
    if (!state.heldItem) return;
    itemPool.despawnItem(state.heldItem.mesh);
    state.heldItem = null;
    audio.playErrorBump();
    populateAllCarts();
  }

  function playWithHeldItem() {
    if (!state.heldItem) return;
    const h = state.heldItem;
    h.squishTime = 0.42;
    if (h.itemType === 'clicker') {
      h.clickTime = 0.3;
      audio.playClicker();
      vibrateGamepad(45, 0.35, 0.6);
    } else if (h.itemType === 'needoh' || h.itemType === 'squishy') {
      audio.playSquish(h.itemType === 'squishy');
      vibrateGamepad(65, 0.25, 0.35);
    } else if (h.itemType === 'cup') {
      audio.playCupClink();
      vibrateGamepad(45, 0.15, 0.4);
    } else {
      audio.playFabricRustle(h.itemType === 'sweatshirt_adult');
      vibrateGamepad(50, 0.15, 0.25);
    }
  }

  function placeHeldItemOnSlot(slot) {
    if (!state.heldItem || !slot || slot.occupied) return false;
    if (slot.itemType !== state.heldItem.itemType) {
      audio.playErrorBump();
      vibrateGamepad(70, 0.4, 0.2);
      return false;
    }

    const mesh = state.heldItem.mesh;
    state.heldItem = null;

    slot.parentBay.add(mesh);
    mesh.position.copy(slot.localPos);
    mesh.rotation.set(0, 0, 0);
    mesh.scale.set(1.3, 0.72, 1.3);
    mesh.userData.landingPop = 0.42;
    slot.occupied = true;
    slot.itemMesh = mesh;

    state.stockedCount++;
    const nowSec = performance.now() * 0.001;
    state.combo = (nowSec - state.lastStockTime < 9.0) ? Math.min(state.combo + 1, 6) : 1;
    state.lastStockTime = nowSec;
    updateHudCounters();

    audio.playRestockSuccess(state.combo);
    vibrateGamepad(85, 0.25, 0.55);

    const worldSlotPos = slot.localPos.clone().applyMatrix4(slot.parentBay.matrixWorld);
    spawnSparkleBurst(worldSlotPos.add(new THREE.Vector3(0, 0.25, 0)), [ITEM_META[slot.itemType].colorHex, 0xffc220, 0xffffff], 14);

    advanceShiftProgress(16);

    const emptyCount = allShelfSlots.filter((s) => !s.occupied).length;
    if (emptyCount <= 4) {
      let cleared = 0;
      for (const s of allShelfSlots) {
        if (s.occupied && s !== slot && cleared < 10) {
          itemPool.despawnItem(s.itemMesh);
          s.itemMesh = null;
          s.occupied = false;
          cleared++;
        }
      }
    }
    return true;
  }

  // ---------------------------------------------------------------------------
  // Checkout Aisle (Lane #1) — 4 Unique Animated Meshy Customers!
  // ---------------------------------------------------------------------------
  const QUEUE_POSITIONS = [
    new THREE.Vector3(5.05, 0, 6.95),
    new THREE.Vector3(5.05, 0, 5.2),
    new THREE.Vector3(5.05, 0, 3.5)
  ];

  const leavingShoppers = [];

  function spawnCheckoutShopper() {
    if (!characterPool.ready || !checkout || state.doorsLocked || state.checkoutShoppers.length >= 3) return;
    const spawnPos = new THREE.Vector3(3.8, 0, 1.4);
    const char = characterPool.spawnShopper(spawnPos);
    if (!char) return;
    const queueIdx = state.checkoutShoppers.length;
    const itemCount = 2 + Math.floor(Math.random() * 3);
    const shopper = {
      char,
      state: 'walking_to_line',
      queueIndex: queueIdx,
      itemCount,
      beltLoaded: false,
      bagMesh: null,
      celebrateTimer: 0
    };
    state.checkoutShoppers.push(shopper);
  }

  function loadShopperItemsOntoBelt(shopper) {
    if (!shopper || shopper.beltLoaded || !checkout) return;
    shopper.beltLoaded = true;
    state.checkoutRunningTotal = 0;

    for (let i = 0; i < shopper.itemCount; i++) {
      const type = ITEM_LIST[Math.floor(Math.random() * ITEM_LIST.length)];
      const localPos = new THREE.Vector3(0, 1.08, -1.75 + i * 0.52);
      const mesh = itemPool.spawnItem(type, localPos, checkout.group);
      if (!mesh) continue;
      mesh.userData.interactable = true;
      mesh.userData.kind = 'checkout_scan';
      mesh.userData.checkoutItem = true;
      mesh.userData.isCheckoutArea = true;
      if (mesh.userData.hitProxy) {
        mesh.userData.hitProxy.userData.interactable = true;
        mesh.userData.hitProxy.userData.kind = 'checkout_scan';
        mesh.userData.hitProxy.userData.checkoutItem = true;
        mesh.userData.hitProxy.userData.isCheckoutArea = true;
      }
      state.beltItems.push({
        mesh,
        itemType: type,
        targetZ: -0.3 - (shopper.itemCount - 1 - i) * 0.48
      });
    }
    checkout.updatePosScreen(
      `${shopper.itemCount} Items Waiting`,
      '',
      '$0.00',
      'CLERK: ADDY'
    );
  }

  function scanNextCheckoutItem() {
    const frontShopper = state.checkoutShoppers[0];
    if (!frontShopper || frontShopper.state !== 'at_counter' || state.beltItems.length === 0 || !checkout) {
      return false;
    }

    const entry = state.beltItems.pop();
    const meta = ITEM_META[entry.itemType];
    state.checkoutRunningTotal += meta.price;

    state.laserFlashTimer = 0.28;
    audio.playBarcodeBeep();
    vibrateGamepad(55, 0.2, 0.55);

    checkout.updatePosScreen(
      meta.label,
      formatMoney(meta.price),
      formatMoney(state.checkoutRunningTotal),
      state.beltItems.length > 0 ? 'SCANNED!' : 'PAID • THANK YOU!'
    );

    const worldScannerPos = checkout.scannerLocal.clone().applyMatrix4(checkout.group.matrixWorld);
    spawnSparkleBurst(worldScannerPos.add(new THREE.Vector3(0, 0.25, 0)), [0xff2244, 0xffc220, 0xffffff], 8);

    state.scanningAnims.push({
      mesh: entry.mesh,
      startPos: entry.mesh.position.clone(),
      progress: 0
    });

    if (state.beltItems.length === 0) {
      state.checkoutsCount++;
      updateHudCounters();
      state.cashDrawerTimer = 0.9;
      audio.playCashRegisterKaChing();
      vibrateGamepad(110, 0.3, 0.6);

      const bag = itemPool.spawnShoppingBag(new THREE.Vector3(0, 0, 0), frontShopper.char.handAnchor);
      frontShopper.bagMesh = bag;
      frontShopper.state = 'celebrating_checkout';
      frontShopper.celebrateTimer = 0.85;
      if (frontShopper.char.animController) {
        frontShopper.char.animController.setMode('celebrate', { forceSwitch: true });
      }

      spawnSparkleBurst(
        checkout.group.position.clone().add(new THREE.Vector3(0, 1.5, 1.5)),
        [0x4ade80, 0xffc220, 0x0071ce],
        16
      );

      advanceShiftProgress(20);

      state.checkoutShoppers.shift();
      state.checkoutShoppers.forEach((s, idx) => {
        s.queueIndex = idx;
        if (s.state !== 'leaving' && s.state !== 'celebrating_checkout') {
          s.state = 'walking_to_line';
        }
      });
      leavingShoppers.push(frontShopper);
    }
    return true;
  }

  // ---------------------------------------------------------------------------
  // Lost Kids (4 Unique Animated Meshy Kids) + PA Mic Audio-Complete -> Parent!
  // ---------------------------------------------------------------------------
  const KID_SPAWN_SPOTS = [
    new THREE.Vector3(-4.8, 0, -0.2),
    new THREE.Vector3(4.8, 0, -4.2),
    new THREE.Vector3(-4.8, 0, -8.2),
    new THREE.Vector3(4.8, 0, -12.2),
    new THREE.Vector3(-4.8, 0, -12.2),
    new THREE.Vector3(4.8, 0, -0.2)
  ];

  function spawnLostKid() {
    if (!characterPool.ready || state.activeLostKid || state.doorsLocked) return;
    const name = LOST_KID_NAMES[state.kidSeedCounter % LOST_KID_NAMES.length];
    const spot = KID_SPAWN_SPOTS[state.kidSeedCounter % KID_SPAWN_SPOTS.length].clone();
    state.kidSeedCounter++;

    const char = characterPool.spawnLostKid(name, spot);
    if (!char) return;
    char.group.userData.interactable = true;
    char.group.userData.kind = 'lost_kid';

    state.activeLostKid = {
      char,
      name,
      following: false,
      paged: false,
      reunited: false,
      walkTimer: 0
    };

    audio.playLostKidCue();
    showPaBanner(`${name} is lost in the aisles!`, 4.2);
  }

  /**
   * Uses the PA Microphone to page a lost kid's parent.
   * STRICT AUDIO-COMPLETION GUARANTEE:
   * Awaits audio.playMicAnnouncement(kid.name) to finish the entire chime + spoken message
   * BEFORE spawning and walking the parent in to pick up the kid!
   */
  function usePaMicrophone() {
    // Do not interrupt an already-speaking lost-kid PA call
    if (state.paAnnouncementInProgress) {
      return;
    }

    vibrateGamepad(95, 0.25, 0.55);

    if (state.activeLostKid && !state.activeLostKid.paged && characterPool.ready) {
      const kid = state.activeLostKid;
      kid.paged = true;
      kid.following = true;
      state.paAnnouncementInProgress = true;
      state.micActiveTimer = 10.0; // Kept active for visual sound rings until audio finishes!
      const callToken = ++state.paCallToken;

      showPaBanner(`"Attention Walmart shoppers, we have found ${kid.name}! Please come to the front mic to meet Addy!"`, 9.0);

      audio.playMicAnnouncement(kid.name).then(() => {
        if (callToken !== state.paCallToken) return;
        state.paAnnouncementInProgress = false;
        state.micActiveTimer = 0;

        if (!state.activeLostKid || state.activeLostKid !== kid || kid.reunited || state.doorsLocked) {
          return;
        }
        if (state.activeParent) return;

        // Mic call audio has 100% completed! Now dispatch the parent through the front doors!
        const parentChar = characterPool.spawnParent(kid.name, new THREE.Vector3(0, 0, 14.8));
        if (!parentChar) return;
        const tipMesh = itemPool.spawnTipBundle(new THREE.Vector3(0, 0.08, 0), parentChar.handAnchor);

        state.activeParent = {
          char: parentChar,
          state: 'approaching',
          hugTimer: 0,
          tipMesh,
          foodMesh: null,
          dispatchedAfterAudio: true
        };
        showPaBanner(`${kid.name}'s Parent heard the call and is coming to pick up ${kid.name}!`, 4.2);
      });
    } else {
      state.micActiveTimer = 3.8;
      audio.playMicAnnouncement(null).then(() => {
        state.micActiveTimer = 0;
      });
      showPaBanner('Welcome to Walmart! Fresh stock in all 10 aisles!', 3.6);
    }
  }

  // ---------------------------------------------------------------------------
  // 11:00 PM Breakroom Lunch & 11:46 AM Lock Doors with Addy's Keys!
  // ---------------------------------------------------------------------------
  function eatLunchItem(foodObj) {
    if (!foodObj || !foodObj.visible || !breakroom) return;
    foodObj.visible = false;
    audio.playEatBite(Boolean(foodObj.userData.isDrink));
    vibrateGamepad(65, 0.2, 0.45);

    const worldPos = new THREE.Vector3();
    foodObj.getWorldPosition(worldPos);
    spawnSparkleBurst(worldPos, [0xffc220, 0xf472b6, 0x4ade80], 12);

    const remaining = breakroom.foodItems.filter((f) => f.visible).length;
    if (remaining === 0 && state.phase === 'lunch') {
      finishLunchBreak();
    }
  }

  function finishLunchBreak() {
    if (state.lunchCompleted) return;
    state.lunchCompleted = true;
    state.phase = 'shift_night';
    state.shiftMinutes = Math.max(state.shiftMinutes, LUNCH_END_MIN);
    audio.playRestockSuccess(4);
    showPaBanner('11:30 PM — Break Over! Great energy, Addy!', 4.0);
  }

  function equipAddyKeys() {
    if (state.holdingKeys) return;
    if (state.heldItem) {
      itemPool.despawnItem(state.heldItem.mesh);
      state.heldItem = null;
    }
    state.holdingKeys = true;
    const anchor = getActiveHoldAnchor();
    anchor.add(storeKeysMesh);
    storeKeysMesh.visible = true;
  }

  function lockDoorsAndGoHome() {
    if (state.doorsLocked || !env) return;
    if (playerRig.position.z < 12.15) {
      playerRig.position.z = 13.0;
    }
    state.doorsLocked = true;
    state.phase = 'complete';
    state.lockAnimTimer = 1.65;

    audio.playKeyLockDoors();
    vibrateGamepad(220, 0.55, 0.85);

    env.lockIndicatorMat.color.setHex(0xef4444);
    env.lockIndicatorMat.emissive.setHex(0xef4444);
    env.updateStoreMarquee('CLOSED • LOCKED BY ADDY!', '#b91c1c', '#ffc220');
    showPaBanner('11:46 AM — Doors Locked! Heading Home, Addy!', 5.0);

    spawnSparkleBurst(new THREE.Vector3(2.26, 1.5, 12.6), [0xffc220, 0x0071ce, 0x4ade80, 0xffffff], 32);
    spawnSparkleBurst(new THREE.Vector3(0, 2.2, 12.6), [0xffc220, 0x38bdf8, 0xf472b6], 28);

    setTimeout(() => {
      if (state.phase === 'complete') {
        openShiftCompleteDialog();
      }
    }, 1650);
  }

  function openShiftCompleteDialog() {
    if (summaryTipsEl) summaryTipsEl.textContent = formatMoney(state.tipsEarned);
    if (summaryStockedEl) summaryStockedEl.textContent = String(state.stockedCount);
    if (summaryCheckoutsEl) summaryCheckoutsEl.textContent = String(state.checkoutsCount);
    if (summaryKidsEl) summaryKidsEl.textContent = String(state.kidsReunited);
    if (summaryFoodEl) summaryFoodEl.textContent = String(state.freeFoodGiven);
    if (shiftDialog && !shiftDialog.open) {
      try { shiftDialog.showModal(); } catch (_) {}
    }
  }

  function restartNewShift() {
    if (shiftDialog && shiftDialog.open) {
      try { shiftDialog.close(); } catch (_) {}
    }

    // Cancel any pending PA mic dispatch token
    state.paCallToken++;
    state.paAnnouncementInProgress = false;
    state.micActiveTimer = 0;

    if (state.heldItem) {
      itemPool.despawnItem(state.heldItem.mesh);
      state.heldItem = null;
    }
    state.holdingKeys = false;
    storeKeysMesh.visible = false;

    for (const e of state.cartEntries) itemPool.despawnItem(e.mesh);
    state.cartEntries = [];

    for (const s of allShelfSlots) {
      if (s.itemMesh) itemPool.despawnItem(s.itemMesh);
      s.itemMesh = null;
      s.occupied = false;
    }

    for (const b of state.beltItems) itemPool.despawnItem(b.mesh);
    state.beltItems = [];
    for (const a of state.scanningAnims) itemPool.despawnItem(a.mesh);
    state.scanningAnims = [];
    for (const s of state.checkoutShoppers) characterPool.despawnShopper(s.char, itemPool);
    state.checkoutShoppers = [];
    for (const s of leavingShoppers) characterPool.despawnShopper(s.char, itemPool);
    leavingShoppers.length = 0;

    if (state.activeLostKid) {
      characterPool.despawnLostKid(state.activeLostKid.char, itemPool);
      state.activeLostKid = null;
    }
    if (state.activeParent) {
      characterPool.despawnParent(state.activeParent.char, itemPool);
      state.activeParent = null;
    }
    if (state.flyingTipAnim) {
      itemPool.tipBundlePool.despawn(state.flyingTipAnim.mesh);
      state.flyingTipAnim = null;
    }

    if (breakroom) {
      breakroom.foodItems.forEach((f) => { f.visible = true; });
    }

    state.shiftMinutes = 0;
    state.hasEnteredStore = false;
    state.phase = 'arriving';
    state.lunchTriggered = false;
    state.lunchCompleted = false;
    state.doorsLocked = false;
    state.tipsEarned = 0;
    state.stockedCount = 0;
    state.checkoutsCount = 0;
    state.kidsReunited = 0;
    state.freeFoodGiven = 0;
    state.combo = 0;
    state.nextKidShiftMin = 75;
    state.checkoutRunningTotal = 0;
    state.moveTarget = null;

    if (env) {
      env.lockIndicatorMat.color.setHex(0x22c55e);
      env.lockIndicatorMat.emissive.setHex(0x22c55e);
      env.lockCylinder.rotation.z = 0;
      env.updateStoreMarquee('OPEN 11:30 AM • WELCOME!', '#15803d', '#fef08a');
    }
    if (checkout) {
      checkout.updatePosScreen('Walmart Register', '', '$0.00', 'CLERK: ADDY');
    }

    playerRig.position.set(0, 0, 25.5);
    lookYaw = 0;
    lookPitch = -0.04;

    populateAllCarts();
    updateHudCounters();
    lastClockStr = '';
  }

  function advanceShiftProgress(bonusMinutes) {
    if (state.phase === 'shift_day') {
      state.shiftMinutes = Math.min(LUNCH_START_MIN - 2, state.shiftMinutes + bonusMinutes);
    } else if (state.phase === 'shift_night') {
      state.shiftMinutes = Math.min(SHIFT_END_MIN - 2, state.shiftMinutes + bonusMinutes);
    }
  }

  // ---------------------------------------------------------------------------
  // Primary Interaction Raycast (O(1) Lightweight Hitboxes — ZERO high-poly traversals!)
  // & Zero-Slide Checkout Protection
  // ---------------------------------------------------------------------------
  const raycaster = new THREE.Raycaster();
  raycaster.far = 22;
  const tempVec = new THREE.Vector3();
  const tempVec2 = new THREE.Vector3();
  const _vForward = new THREE.Vector3();
  const _vRight = new THREE.Vector3();
  const _vUp = new THREE.Vector3(0, 1, 0);
  const _vPlayerWorld = new THREE.Vector3();
  const _vOne = new THREE.Vector3(1, 1, 1);
  const _vDest = new THREE.Vector3();
  const _vCenterNdc = new THREE.Vector2(0, 0);
  const _vClickNdc = new THREE.Vector2(0, 0);

  let staticInteractableTargets = [];
  let floorAndBlockerTargets = [];
  const _dynTargetBuf = [];

  function rebuildStaticRaycastLists() {
    staticInteractableTargets = [];
    floorAndBlockerTargets = [];

    if (env) {
      if (env.doorLockHitBox) staticInteractableTargets.push(env.doorLockHitBox);
      if (env.floorMeshes) {
        for (const fm of env.floorMeshes) floorAndBlockerTargets.push(fm);
      }
    }
    if (paMic && paMic.hitBox) {
      staticInteractableTargets.push(paMic.hitBox);
      floorAndBlockerTargets.push(paMic.hitBox);
    }
    if (checkout) {
      if (checkout.scanHitBox) {
        staticInteractableTargets.push(checkout.scanHitBox);
        floorAndBlockerTargets.push(checkout.scanHitBox);
      }
      if (checkout.clerkMatMesh) {
        floorAndBlockerTargets.push(checkout.clerkMatMesh);
      }
    }
    if (breakroom && breakroom.foodHitBoxes) {
      for (const fhb of breakroom.foodHitBoxes) staticInteractableTargets.push(fhb);
    }
    for (const bay of aisleBays) {
      if (bay.blockerBox) floorAndBlockerTargets.push(bay.blockerBox);
    }
    for (const slot of allShelfSlots) {
      if (slot.hitBox) staticInteractableTargets.push(slot.hitBox);
    }
  }

  function collectInteractableTargets() {
    _dynTargetBuf.length = 0;
    for (let i = 0; i < staticInteractableTargets.length; i++) {
      _dynTargetBuf.push(staticInteractableTargets[i]);
    }
    for (let i = 0; i < state.cartEntries.length; i++) {
      const hp = state.cartEntries[i].mesh && state.cartEntries[i].mesh.userData.hitProxy;
      if (hp) _dynTargetBuf.push(hp);
    }
    for (let i = 0; i < state.beltItems.length; i++) {
      const hp = state.beltItems[i].mesh && state.beltItems[i].mesh.userData.hitProxy;
      if (hp) _dynTargetBuf.push(hp);
    }
    for (let i = 0; i < state.checkoutShoppers.length; i++) {
      const hp = state.checkoutShoppers[i].char && state.checkoutShoppers[i].char.hitProxy;
      if (hp) _dynTargetBuf.push(hp);
    }
    if (state.activeLostKid && state.activeLostKid.char && state.activeLostKid.char.hitProxy) {
      _dynTargetBuf.push(state.activeLostKid.char.hitProxy);
    }
    return _dynTargetBuf;
  }

  function findOwnerInteractable(obj) {
    let cur = obj;
    while (cur) {
      if (cur.userData && cur.userData.interactable) return cur;
      cur = cur.parent;
    }
    return null;
  }

  function isCheckoutObject(obj) {
    let cur = obj;
    while (cur) {
      if (
        cur.userData &&
        (cur.userData.isCheckoutArea ||
          cur.userData.kind === 'checkout_scan' ||
          cur.userData.isCheckoutShopper ||
          cur.userData.checkoutItem)
      ) {
        return true;
      }
      cur = cur.parent;
    }
    return false;
  }

  function performPrimaryInteraction(customRay = null, clickFloorAllowed = false) {
    audio.unlock();
    if (!state.worldReady || !state.gameReady) return;

    if (state.phase === 'complete') {
      restartNewShift();
      return;
    }

    if (customRay) {
      raycaster.ray.copy(customRay);
    } else {
      raycaster.setFromCamera(_vCenterNdc, camera);
    }

    playerRig.getWorldPosition(_vPlayerWorld);

    // 1. Direct Raycast Hit Priority against lightweight hitboxes ONLY (0 high-poly Meshy mesh traversals!)
    const targets = collectInteractableTargets();
    const hits = raycaster.intersectObjects(targets, false);
    for (let i = 0; i < hits.length; i++) {
      const hit = hits[i];
      if (hit.distance > 6.2) break;

      // ZERO-SLIDE CHECKOUT PROTECTION:
      // Clicking ANY part of Checkout Lane #1 (belt, counter, register, scanner, hitbox, or waiting shopper)
      // scans if an item is ready and ALWAYS returns cleanly without moving the player!
      if (isCheckoutObject(hit.object)) {
        state.moveTarget = null;
        scanNextCheckoutItem();
        return;
      }

      const owner = findOwnerInteractable(hit.object);
      if (!owner) continue;
      const kind = owner.userData.kind;

      if (kind === 'door_lock' && state.phase === 'lock_up_ready') {
        lockDoorsAndGoHome();
        return;
      }
      if (kind === 'pa_mic') {
        usePaMicrophone();
        return;
      }
      if (kind === 'checkout_scan') {
        state.moveTarget = null;
        scanNextCheckoutItem();
        return;
      }
      if (kind === 'lost_kid' && state.activeLostKid) {
        if (!state.activeLostKid.following) {
          state.activeLostKid.following = true;
          audio.playLostKidCue();
          vibrateGamepad(65, 0.2, 0.45);
          showPaBanner(`${state.activeLostKid.name} is following Addy to the PA Mic!`, 3.6);
        }
        return;
      }
      if (kind === 'lunch_food') {
        const fg = owner.userData.foodGroup || owner;
        if (fg && fg.visible) {
          eatLunchItem(fg);
          return;
        }
      }
      if (kind === 'cart_item' && !state.heldItem && !state.holdingKeys) {
        grabCartItem(owner.userData.cartEntry);
        return;
      }
      if (kind === 'shelf_slot' && state.heldItem) {
        if (placeHeldItemOnSlot(owner.userData.slot)) return;
      }
    }

    // 2. Smart Proximity Fallbacks
    if (state.phase === 'lock_up_ready' && env) {
      env.doorLockGroup.getWorldPosition(tempVec);
      if (tempVec.distanceTo(_vPlayerWorld) < 4.5) {
        lockDoorsAndGoHome();
        return;
      }
    }

    if (checkout) {
      checkout.group.getWorldPosition(tempVec);
      const distToCheckout = tempVec.distanceTo(_vPlayerWorld);
      if (distToCheckout < 4.4) {
        if (state.beltItems.length > 0) {
          state.moveTarget = null;
          if (scanNextCheckoutItem()) return;
        }
        // Standing at the checkout lane & clicking toward checkout while next shopper walks up:
        // NEVER slide the player away!
        if (hits.some((h) => h.distance < 8.5 && isCheckoutObject(h.object))) {
          state.moveTarget = null;
          return;
        }
      }
    }

    if (paMic) {
      paMic.group.getWorldPosition(tempVec);
      if (tempVec.distanceTo(_vPlayerWorld) < 3.6) {
        usePaMicrophone();
        return;
      }
    }

    if (state.activeLostKid && !state.activeLostKid.following) {
      state.activeLostKid.char.group.getWorldPosition(tempVec);
      if (tempVec.distanceTo(_vPlayerWorld) < 3.4) {
        state.activeLostKid.following = true;
        audio.playLostKidCue();
        vibrateGamepad(65, 0.2, 0.45);
        showPaBanner(`${state.activeLostKid.name} is following Addy to the PA Mic!`, 3.6);
        return;
      }
    }

    if (breakroom) {
      breakroom.group.getWorldPosition(tempVec);
      if (tempVec.distanceTo(_vPlayerWorld) < 3.2) {
        const nextFood = breakroom.foodItems.find((f) => f.visible);
        if (nextFood) {
          eatLunchItem(nextFood);
          return;
        }
      }
    }

    if (state.heldItem) {
      let bestSlot = null;
      let bestDist = 3.4;
      for (let i = 0; i < allShelfSlots.length; i++) {
        const slot = allShelfSlots[i];
        if (slot.occupied || slot.itemType !== state.heldItem.itemType) continue;
        tempVec.copy(slot.localPos).applyMatrix4(slot.parentBay.matrixWorld);
        const d = tempVec.distanceTo(_vPlayerWorld);
        if (d < bestDist) {
          bestDist = d;
          bestSlot = slot;
        }
      }
      if (bestSlot) {
        placeHeldItemOnSlot(bestSlot);
        return;
      }
    } else if (!state.holdingKeys) {
      let bestEntry = null;
      let bestDist = 3.0;
      for (let i = 0; i < state.cartEntries.length; i++) {
        const entry = state.cartEntries[i];
        entry.mesh.getWorldPosition(tempVec);
        const d = tempVec.distanceTo(_vPlayerWorld);
        if (d < bestDist) {
          bestDist = d;
          bestEntry = entry;
        }
      }
      if (bestEntry) {
        grabCartItem(bestEntry);
        return;
      }
    }

    if (state.heldItem && !clickFloorAllowed) {
      playWithHeldItem();
      return;
    }

    // 3. Click/Tap Floor to Walk Smoothly — raycasts ONLY floor planes + lightweight blocker boxes!
    if (clickFloorAllowed && floorAndBlockerTargets.length > 0) {
      const floorHits = raycaster.intersectObjects(floorAndBlockerTargets, false);
      const firstHit = floorHits[0];

      if (firstHit && isCheckoutObject(firstHit.object)) {
        state.moveTarget = null;
        scanNextCheckoutItem();
        return;
      }

      if (
        firstHit &&
        firstHit.object.userData &&
        firstHit.object.userData.isFloor &&
        firstHit.distance < 22
      ) {
        if (firstHit.object.userData.isCheckoutClerkMat && checkout) {
          checkout.group.getWorldPosition(tempVec);
          if (tempVec.distanceTo(_vPlayerWorld) < 2.8) {
            state.moveTarget = null;
            scanNextCheckoutItem();
            return;
          }
        }
        state.moveTarget = new THREE.Vector3(firstHit.point.x, 0, firstHit.point.z);
        spawnSparkleBurst(tempVec.copy(firstHit.point).setY(firstHit.point.y + 0.08), [0x0071ce, 0xffc220], 5);
      } else if (state.heldItem) {
        playWithHeldItem();
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Xbox Controller (Standard Gamepad API) + Dual-Rumble Haptics
  // ---------------------------------------------------------------------------
  const prevGamepadButtons = new Array(18).fill(false);
  let activeGamepadIndex = null;

  window.addEventListener('gamepadconnected', (e) => {
    activeGamepadIndex = e.gamepad.index;
  });
  window.addEventListener('gamepaddisconnected', (e) => {
    if (activeGamepadIndex === e.gamepad.index) activeGamepadIndex = null;
  });

  function getActiveGamepad() {
    if (!navigator.getGamepads) return null;
    const pads = navigator.getGamepads();
    if (!pads) return null;
    if (activeGamepadIndex !== null && pads[activeGamepadIndex] && pads[activeGamepadIndex].connected) {
      return pads[activeGamepadIndex];
    }
    for (let i = 0; i < pads.length; i++) {
      if (pads[i] && pads[i].connected) {
        activeGamepadIndex = i;
        return pads[i];
      }
    }
    return null;
  }

  function vibrateGamepad(duration = 70, strong = 0.25, weak = 0.45) {
    const pad = getActiveGamepad();
    if (!pad || !pad.vibrationActuator || typeof pad.vibrationActuator.playEffect !== 'function') return;
    try {
      pad.vibrationActuator.playEffect('dual-rumble', {
        startDelay: 0,
        duration,
        strongMagnitude: strong,
        weakMagnitude: weak
      }).catch(() => {});
    } catch (_) {}
  }

  function applyDeadzone(val, dz = 0.16) {
    if (Math.abs(val) < dz) return 0;
    return Math.sign(val) * ((Math.abs(val) - dz) / (1 - dz));
  }

  // ---------------------------------------------------------------------------
  // Keyboard, Mouse Drag & Mobile Dual Virtual Touch Joysticks
  // ---------------------------------------------------------------------------
  let lookYaw = 0;
  let lookPitch = -0.04;
  const keysPressed = new Set();

  window.addEventListener('keydown', (e) => {
    keysPressed.add(e.code);
    if (e.code === 'Space' || e.code === 'KeyE' || e.code === 'Enter') {
      if (state.phase === 'complete') {
        restartNewShift();
      } else if (e.code !== 'Enter') {
        performPrimaryInteraction(null, false);
      }
    } else if (e.code === 'KeyQ' || e.code === 'KeyF') {
      if (state.heldItem) playWithHeldItem();
    } else if (e.code === 'KeyR') {
      if (state.heldItem) returnHeldItemToCart();
    }
  });

  window.addEventListener('keyup', (e) => {
    keysPressed.delete(e.code);
  });

  let activeCanvasPointerId = null;
  let pointerDragged = false;
  let downX = 0;
  let downY = 0;
  let lastX = 0;
  let lastY = 0;

  canvas.addEventListener('pointerdown', (e) => {
    audio.unlock();
    if (e.pointerType === 'touch' && !hasTouchInteraction && !isVrHeadsetUA()) {
      hasTouchInteraction = true;
      updateMobileTouchVisibility();
    }
    if (activeCanvasPointerId !== null) return;
    activeCanvasPointerId = e.pointerId;
    pointerDragged = false;
    downX = lastX = e.clientX;
    downY = lastY = e.clientY;
    try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
  });

  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== activeCanvasPointerId || state.isInXR) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;

    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 7) {
      pointerDragged = true;
      state.moveTarget = null;
      state.quickTurnRemaining = 0;
    }
    lookYaw -= dx * 0.0042;
    lookPitch = Math.max(-0.95, Math.min(0.85, lookPitch - dy * 0.0036));
  });

  function endCanvasPointer(e, isCancel) {
    if (e.pointerId !== activeCanvasPointerId) return;
    activeCanvasPointerId = null;
    try { canvas.releasePointerCapture(e.pointerId); } catch (_) {}
    if (!isCancel && !pointerDragged && !state.isInXR && state.gameReady) {
      const rect = canvas.getBoundingClientRect();
      _vClickNdc.set(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(_vClickNdc, camera);
      performPrimaryInteraction(raycaster.ray.clone(), true);
    }
  }

  canvas.addEventListener('pointerup', (e) => endCanvasPointer(e, false));
  canvas.addEventListener('pointercancel', (e) => endCanvasPointer(e, true));

  // Mobile Virtual Touch Joysticks
  let moveStickPointerId = null;
  let moveStickCenter = { x: 0, y: 0 };
  let moveStickMaxRadius = 36;
  let lookStickPointerId = null;
  let lookStickCenter = { x: 0, y: 0 };
  let lookStickMaxRadius = 36;
  let lookStickStartX = 0;
  let lookStickStartY = 0;
  let lookStickStartTime = 0;
  let lookStickMoved = false;
  let lookTapFlashTimer = null;

  function resetTouchControls() {
    moveStickPointerId = null;
    lookStickPointerId = null;
    state.touchMove.x = 0;
    state.touchMove.y = 0;
    state.touchLook.x = 0;
    state.touchLook.y = 0;
    if (touchMoveKnob) touchMoveKnob.style.transform = 'translate(0px, 0px)';
    if (touchLookKnob) touchLookKnob.style.transform = 'translate(0px, 0px)';
    if (touchMoveZone) touchMoveZone.classList.remove('is-active');
    if (touchLookZone) touchLookZone.classList.remove('is-active');
  }

  function updateMoveStick(clientX, clientY) {
    const dx = clientX - moveStickCenter.x;
    const dy = clientY - moveStickCenter.y;
    const dist = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx);
    const clamped = Math.min(dist, moveStickMaxRadius);
    if (touchMoveKnob) {
      touchMoveKnob.style.transform = `translate(${Math.cos(angle) * clamped}px, ${Math.sin(angle) * clamped}px)`;
    }
    const dz = moveStickMaxRadius * 0.14;
    if (clamped < dz) {
      state.touchMove.x = 0;
      state.touchMove.y = 0;
    } else {
      const mag = (clamped - dz) / (moveStickMaxRadius - dz);
      state.touchMove.x = Math.cos(angle) * mag;
      state.touchMove.y = Math.sin(angle) * mag;
      state.moveTarget = null;
    }
  }

  function updateLookStick(clientX, clientY) {
    const dx = clientX - lookStickCenter.x;
    const dy = clientY - lookStickCenter.y;
    const dist = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx);
    const clamped = Math.min(dist, lookStickMaxRadius);
    if (touchLookKnob) {
      touchLookKnob.style.transform = `translate(${Math.cos(angle) * clamped}px, ${Math.sin(angle) * clamped}px)`;
    }
    if (Math.hypot(clientX - lookStickStartX, clientY - lookStickStartY) > 14) {
      lookStickMoved = true;
    }
    const dz = lookStickMaxRadius * 0.16;
    if (clamped < dz) {
      state.touchLook.x = 0;
      state.touchLook.y = 0;
    } else {
      const mag = (clamped - dz) / (lookStickMaxRadius - dz);
      state.touchLook.x = Math.cos(angle) * mag;
      state.touchLook.y = Math.sin(angle) * mag;
      state.quickTurnRemaining = 0;
    }
  }

  if (touchMoveZone) {
    touchMoveZone.addEventListener('contextmenu', (e) => e.preventDefault());
    touchMoveZone.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      audio.unlock();
      if (moveStickPointerId !== null) return;
      const r = touchMoveZone.getBoundingClientRect();
      moveStickCenter = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      moveStickMaxRadius = Math.max(26, r.width * 0.34);
      moveStickPointerId = e.pointerId;
      touchMoveZone.classList.add('is-active');
      try { touchMoveZone.setPointerCapture(e.pointerId); } catch (_) {}
      updateMoveStick(e.clientX, e.clientY);
    });
    touchMoveZone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== moveStickPointerId) return;
      e.preventDefault();
      e.stopPropagation();
      updateMoveStick(e.clientX, e.clientY);
    });
    const relMove = (e) => {
      if (e.pointerId !== moveStickPointerId) return;
      moveStickPointerId = null;
      state.touchMove.x = 0;
      state.touchMove.y = 0;
      touchMoveZone.classList.remove('is-active');
      if (touchMoveKnob) touchMoveKnob.style.transform = 'translate(0px, 0px)';
      try { touchMoveZone.releasePointerCapture(e.pointerId); } catch (_) {}
    };
    touchMoveZone.addEventListener('pointerup', relMove);
    touchMoveZone.addEventListener('pointercancel', relMove);
  }

  if (touchLookZone) {
    touchLookZone.addEventListener('contextmenu', (e) => e.preventDefault());
    touchLookZone.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      audio.unlock();
      if (lookStickPointerId !== null) return;
      const r = touchLookZone.getBoundingClientRect();
      lookStickCenter = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      lookStickMaxRadius = Math.max(26, r.width * 0.34);
      lookStickPointerId = e.pointerId;
      lookStickStartX = e.clientX;
      lookStickStartY = e.clientY;
      lookStickStartTime = performance.now();
      lookStickMoved = false;
      touchLookZone.classList.add('is-active');
      try { touchLookZone.setPointerCapture(e.pointerId); } catch (_) {}
      updateLookStick(e.clientX, e.clientY);
    });
    touchLookZone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== lookStickPointerId) return;
      e.preventDefault();
      e.stopPropagation();
      updateLookStick(e.clientX, e.clientY);
    });
    const relLook = (e, isCancel) => {
      if (e.pointerId !== lookStickPointerId) return;
      const dur = performance.now() - lookStickStartTime;
      const delta = Math.hypot(e.clientX - lookStickStartX, e.clientY - lookStickStartY);
      const wasTap = !isCancel && !lookStickMoved && dur < 360 && delta < 24;
      lookStickPointerId = null;
      state.touchLook.x = 0;
      state.touchLook.y = 0;
      touchLookZone.classList.remove('is-active');
      if (touchLookKnob) touchLookKnob.style.transform = 'translate(0px, 0px)';
      try { touchLookZone.releasePointerCapture(e.pointerId); } catch (_) {}
      if (wasTap) {
        touchLookZone.classList.add('tap-flash');
        if (lookTapFlashTimer) clearTimeout(lookTapFlashTimer);
        lookTapFlashTimer = setTimeout(() => touchLookZone.classList.remove('tap-flash'), 180);
        performPrimaryInteraction(null, false);
      }
    };
    touchLookZone.addEventListener('pointerup', (e) => relLook(e, false));
    touchLookZone.addEventListener('pointercancel', (e) => relLook(e, true));
  }

  function bindTouchBtn(btn, fn) {
    if (!btn) return;
    let lastAt = 0;
    const fire = (e) => {
      e.preventDefault();
      e.stopPropagation();
      const now = performance.now();
      if (now - lastAt < 120) return;
      lastAt = now;
      audio.unlock();
      btn.classList.add('is-pressed');
      setTimeout(() => btn.classList.remove('is-pressed'), 140);
      fn();
    };
    btn.addEventListener('pointerdown', fire);
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (performance.now() - lastAt > 250) fire(e);
    });
  }

  bindTouchBtn(touchBtnInteract, () => performPrimaryInteraction(null, false));
  bindTouchBtn(touchBtnSquish, () => { if (state.heldItem) playWithHeldItem(); });
  bindTouchBtn(touchBtnTurn180, () => {
    if (state.isInXR) playerRig.rotation.y += Math.PI;
    else state.quickTurnRemaining += Math.PI;
  });

  window.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch' && !hasTouchInteraction && !isVrHeadsetUA()) {
      hasTouchInteraction = true;
      updateMobileTouchVisibility();
    }
  }, { passive: true });
  window.addEventListener('blur', resetTouchControls);
  updateMobileTouchVisibility();

  // ---------------------------------------------------------------------------
  // Smooth World Collision & Doorway Clamping
  // ---------------------------------------------------------------------------
  function resolveBoxCollision(cx, cz, halfW, halfD) {
    const dx = playerRig.position.x - cx;
    const dz = playerRig.position.z - cz;
    if (Math.abs(dx) < halfW && Math.abs(dz) < halfD) {
      if (Math.abs(dx) / halfW > Math.abs(dz) / halfD) {
        playerRig.position.x = cx + Math.sign(dx || 1) * halfW;
      } else {
        playerRig.position.z = cz + Math.sign(dz || 1) * halfD;
      }
    }
  }

  function clampPlayerPosition() {
    playerRig.position.x = Math.max(-18.1, Math.min(18.1, playerRig.position.x));
    playerRig.position.z = Math.max(-17.1, Math.min(28.5, playerRig.position.z));

    const inDoorwayX = Math.abs(playerRig.position.x) < 1.8 && !state.doorsLocked;
    if (!inDoorwayX) {
      const dzWall = playerRig.position.z - 12.0;
      if (Math.abs(dzWall) < 0.72) {
        playerRig.position.z = 12.0 + Math.sign(dzWall || 1) * 0.72;
      }
    }

    for (const bay of aisleBays) {
      resolveBoxCollision(bay.group.position.x, bay.group.position.z, 2.8, 0.92);
    }
    for (const cart of stockCarts) {
      resolveBoxCollision(cart.group.position.x, cart.group.position.z, 1.25, 0.85);
    }
    if (paMic) {
      resolveBoxCollision(paMic.group.position.x, paMic.group.position.z, 2.05, 0.98);
    }
    if (checkout) {
      resolveBoxCollision(checkout.group.position.x, checkout.group.position.z, 0.95, 2.62);
    }
    if (breakroom) {
      const brDx = playerRig.position.x - breakroom.group.position.x;
      const brDz = playerRig.position.z - breakroom.group.position.z;
      const brDist = Math.hypot(brDx, brDz);
      if (brDist < 1.3 && brDist > 0.001) {
        playerRig.position.x = breakroom.group.position.x + (brDx / brDist) * 1.3;
        playerRig.position.z = breakroom.group.position.z + (brDz / brDist) * 1.3;
      }
    }

    if (!state.hasEnteredStore && playerRig.position.z < 10.8) {
      state.hasEnteredStore = true;
      state.phase = 'shift_day';
      showPaBanner('11:30 AM — Welcome to Walmart, Addy! Store is Open!', 4.2);
      audio.playRestockSuccess(2);
    }
  }

  // ---------------------------------------------------------------------------
  // WebXR VR & AR Controllers + Addy's 3D Wrist Name Badge
  // ---------------------------------------------------------------------------
  const controllerModelFactory = new XRControllerModelFactory();
  const xrRightHoldAnchor = new THREE.Group();
  xrRightHoldAnchor.position.set(0, 0.02, -0.18);

  const laserGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0, -5.0)
  ]);

  for (let i = 0; i < 2; i++) {
    const ctrl = renderer.xr.getController(i);
    const grip = renderer.xr.getControllerGrip(i);
    grip.add(controllerModelFactory.createControllerModel(grip));

    const laser = new THREE.Line(
      laserGeo,
      new THREE.LineBasicMaterial({ color: i === 1 ? 0xffc220 : 0x38bdf8, transparent: true, opacity: 0.75 })
    );
    ctrl.add(laser);

    if (i === 0) {
      const wristBadge = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.09, 0.008),
        new THREE.MeshBasicMaterial({ map: createNameBadgeTexture() })
      );
      wristBadge.position.set(0, 0.06, 0.04);
      wristBadge.rotation.x = -0.65;
      ctrl.add(wristBadge);
    } else {
      ctrl.add(xrRightHoldAnchor);
    }

    ctrl.addEventListener('selectstart', () => {
      const origin = new THREE.Vector3();
      const dir = new THREE.Vector3(0, 0, -1);
      const rotMat = new THREE.Matrix4().extractRotation(ctrl.matrixWorld);
      origin.setFromMatrixPosition(ctrl.matrixWorld);
      dir.applyMatrix4(rotMat).normalize();
      performPrimaryInteraction(new THREE.Ray(origin, dir), false);
    });

    ctrl.addEventListener('squeezestart', () => {
      if (state.heldItem) playWithHeldItem();
    });

    playerRig.add(ctrl);
    playerRig.add(grip);
  }

  async function checkXRSupport() {
    if (!navigator.xr) return;
    try {
      state.vrSupported = await navigator.xr.isSessionSupported('immersive-vr');
      if (state.vrSupported && btnEnterVr) btnEnterVr.hidden = false;
    } catch (_) {}
    try {
      state.arSupported = await navigator.xr.isSessionSupported('immersive-ar');
      if (state.arSupported && btnEnterAr) btnEnterAr.hidden = false;
    } catch (_) {}
  }
  checkXRSupport();

  async function startXR(mode) {
    if (!navigator.xr) return;
    audio.unlock();
    try {
      const session = await navigator.xr.requestSession(mode, {
        optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking']
      });
      state.isInXR = true;
      state.xrMode = mode;
      document.body.classList.add('in-xr-session');
      resetTouchControls();
      if (mode === 'immersive-ar') {
        scene.background = null;
        scene.fog = null;
      }
      session.addEventListener('end', () => {
        state.isInXR = false;
        state.xrMode = null;
        document.body.classList.remove('in-xr-session');
        updateMobileTouchVisibility();
        scene.background = activeSkyColor;
        scene.fog = new THREE.FogExp2(activeSkyColor.getHex(), 0.0082);
        if (state.heldItem) heldAnchorDesktop.add(state.heldItem.mesh);
        if (state.holdingKeys) heldAnchorDesktop.add(storeKeysMesh);
      });
      await renderer.xr.setSession(session);
      if (state.heldItem) xrRightHoldAnchor.add(state.heldItem.mesh);
      if (state.holdingKeys) xrRightHoldAnchor.add(storeKeysMesh);
    } catch (err) {
      console.warn('[Addy4WalmartMeshyXR] Could not start XR:', err);
    }
  }

  if (btnEnterVr) btnEnterVr.addEventListener('click', () => startXR('immersive-vr'));
  if (btnEnterAr) btnEnterAr.addEventListener('click', () => startXR('immersive-ar'));
  if (btnMute) {
    btnMute.addEventListener('click', () => {
      audio.unlock();
      const next = audio.setMuted(!audio.isMuted());
      btnMute.textContent = next ? '\uD83D\uDD07' : '\uD83D\uDD0A';
      btnMute.setAttribute('aria-pressed', String(!next));
    });
  }
  if (btnPlayAgain) btnPlayAgain.addEventListener('click', restartNewShift);
  if (shiftDialog) {
    shiftDialog.addEventListener('close', () => {
      const val = shiftDialog.returnValue;
      shiftDialog.returnValue = '';
      if (val === 'again') restartNewShift();
    });
  }

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    updateMobileTouchVisibility();
  });

  // ---------------------------------------------------------------------------
  // Parallel Hydration of Strictly Separate Meshy Pools + Shader Warmup!
  // ---------------------------------------------------------------------------
  let instancedDecoGroup = null;

  async function hydrateWorldFromEnvAndItemPools() {
    if (state.worldReady) return;

    hydrationWeight = 2;
    updateFullPageLoaderUi('Building Walmart Store & Parking Lot...');
    await yieldToMain();

    env = createWalmartEnvironment(envPool);
    scene.add(env.group);

    backClock = createStoreWallClock();
    backClock.group.position.set(0, 4.45, -17.62);
    scene.add(backClock.group);

    frontClock = createStoreWallClock();
    frontClock.group.position.set(0, 4.35, 11.65);
    frontClock.group.rotation.y = Math.PI;
    scene.add(frontClock.group);

    hydrationWeight = 4;
    updateFullPageLoaderUi('Stocking 10 Aisles...');
    await yieldToMain();

    aisleBays = [];
    allShelfSlots = [];
    for (const cfg of AISLE_CONFIGS) {
      const bay = createWalmartAisleBay(cfg, envPool, itemPool);
      deduplicateStaticProceduralTextures(bay.group, 'walmart_aisle_deco', itemPool.sharedTextures);
      scene.add(bay.group);
      aisleBays.push(bay);
      for (const slot of bay.slots) {
        allShelfSlots.push(slot);
      }
    }

    // Batch ALL static decorative shelf items into <= 6 GPU InstancedMesh draw calls!
    instancedDecoGroup = buildInstancedDecorativeItems(aisleBays, itemPool);
    scene.add(instancedDecoGroup);

    const cartZPositions = [1.6, -5.6, -12.6];
    stockCarts = cartZPositions.map((cz, idx) => {
      const cart = createStockCart(idx, envPool);
      cart.group.position.set(0, 0, cz);
      scene.add(cart.group);
      return cart;
    });

    paMic = createPaMicStation(envPool, itemPool);
    scene.add(paMic.group);

    checkout = createCheckoutAisle(envPool);
    scene.add(checkout.group);

    breakroom = createBreakroomArea(envPool);
    scene.add(breakroom.group);

    if (itemPool.storeKeysMesh) {
      heldAnchorDesktop.remove(storeKeysMesh);
      storeKeysMesh = itemPool.storeKeysMesh;
      storeKeysMesh.visible = state.holdingKeys;
      storeKeysMesh.position.set(-0.02, 0.04, 0.0);
      heldAnchorDesktop.add(storeKeysMesh);
    }

    populateAllCarts();
    rebuildStaticRaycastLists();

    // Freeze matrix recomputations on static world fixtures (massive CPU savings on mobile!)
    const dynamicEnvNodes = new Set([
      env.leftDoor,
      env.rightDoor,
      env.lockCylinder,
      env.sunMesh,
      env.moonMesh,
      ...(env.cloudGroup ? env.cloudGroup.children : [])
    ]);
    freezeStaticMatrices(env.group, dynamicEnvNodes);
    freezeStaticMatrices(backClock.group);
    freezeStaticMatrices(frontClock.group);
    freezeStaticMatrices(instancedDecoGroup);
    for (const bay of aisleBays) {
      const dynSlots = new Set();
      for (const s of bay.slots) dynSlots.add(s.pad);
      freezeStaticMatrices(bay.group, dynSlots);
    }

    state.worldReady = true;
    lastClockStr = '';
  }

  // Launch ALL THREE SEPARATE POOLS concurrently (independent GLTFLoaders & pools!)
  updateFullPageLoaderUi('Loading 3D Store, Items & Characters...');

  const envLoadPromise = envPool.preloadAll((done, total) => {
    envProg = { done, total };
    updateFullPageLoaderUi();
  });

  const itemLoadPromise = itemPool.preloadAll((done, total) => {
    itemProg = { done, total };
    updateFullPageLoaderUi();
  });

  const charLoadPromise = characterPool.preloadAll((done, total) => {
    charProg = { done, total };
    updateFullPageLoaderUi();
  });

  const worldHydratePromise = Promise.all([envLoadPromise, itemLoadPromise]).then(async () => {
    await hydrateWorldFromEnvAndItemPools();
    updateFullPageLoaderUi();
  });

  charLoadPromise.then(() => {
    state.charactersReady = true;
    updateFullPageLoaderUi();
  });

  // Dismiss the full-page loading screen ONLY after world + characters + GPU shader warmup finish!
  Promise.all([worldHydratePromise, charLoadPromise]).then(async () => {
    hydrationWeight = 8;
    updateFullPageLoaderUi('Warming Up 3D Shaders...');
    await yieldToMain();

    try {
      updateZoneCulling();
      if (typeof renderer.compileAsync === 'function') {
        await renderer.compileAsync(scene, camera);
      } else {
        renderer.compile(scene, camera);
      }
      renderer.render(scene, camera);
    } catch (err) {
      console.warn('[Addy4WalmartMeshyXR] Shader warmup skipped:', err);
    }

    prevTime = performance.now();
    state.gameReady = true;
    dismissFullPageLoader();
  });

  // ---------------------------------------------------------------------------
  // Main Frame Loop, Smart Zone Culling & Adaptive Dynamic Resolution Scaling
  // ---------------------------------------------------------------------------
  let prevTime = performance.now();
  let lastClockStr = '';
  let xrSnapCooldown = 0;
  let lastReticleCheckAt = 0;
  let lastHeldItemRef = null;
  let frameTimeAccum = 0;
  let frameCountAccum = 0;

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      prevTime = performance.now();
      frameTimeAccum = 0;
      frameCountAccum = 0;
    }
  });

  function updateZoneCulling() {
    if (!env || !env.exteriorGroup) return;
    const pz = playerRig.position.z;
    camera.getWorldDirection(_vForward);

    // Hide exterior parking lot when deep inside the store or inside facing away from front glass
    const hideExterior = (pz < -3.0) || (pz < 8.5 && _vForward.z < -0.25);
    if (env.exteriorGroup.visible === hideExterior) {
      env.exteriorGroup.visible = !hideExterior;
    }

    // Hide far back aisles & decorative shelf instances when outside in the parking lot
    // (keeps all 10 aisles & their instanced shelf items 100% synced inside the store — zero floating items!)
    const hideFarAisles = pz > 14.2;
    for (let i = 0; i < aisleBays.length; i++) {
      const bay = aisleBays[i];
      if (bay.config.z < -5.0) {
        bay.group.visible = !hideFarAisles;
      }
    }
    if (instancedDecoGroup) {
      instancedDecoGroup.visible = !hideFarAisles;
    }
  }

  function updateGamepadAndMovement(dt) {
    let moveX = 0;
    let moveZ = 0;

    if (keysPressed.has('KeyW') || keysPressed.has('ArrowUp')) moveZ -= 1;
    if (keysPressed.has('KeyS') || keysPressed.has('ArrowDown')) moveZ += 1;
    if (keysPressed.has('KeyA') || keysPressed.has('ArrowLeft')) moveX -= 1;
    if (keysPressed.has('KeyD') || keysPressed.has('ArrowRight')) moveX += 1;

    if (!state.isInXR) {
      moveX += state.touchMove.x;
      moveZ += state.touchMove.y;
      if (Math.abs(state.touchLook.x) > 0.001 || Math.abs(state.touchLook.y) > 0.001) {
        lookYaw -= state.touchLook.x * 2.15 * dt;
        lookPitch = Math.max(-0.95, Math.min(0.85, lookPitch - state.touchLook.y * 1.45 * dt));
      }
      if (state.quickTurnRemaining > 0.001) {
        const step = Math.min(state.quickTurnRemaining, Math.PI * 3.2 * dt);
        lookYaw += step;
        state.quickTurnRemaining -= step;
      }
    }

    const pad = getActiveGamepad();
    if (pad) {
      const lx = applyDeadzone(pad.axes[0] || 0, 0.16);
      const ly = applyDeadzone(pad.axes[1] || 0, 0.16);
      const rx = applyDeadzone(pad.axes[2] || 0, 0.16);
      const ry = applyDeadzone(pad.axes[3] || 0, 0.16);

      moveX += lx;
      moveZ += ly;

      if (pad.buttons[12]?.pressed) moveZ -= 1;
      if (pad.buttons[13]?.pressed) moveZ += 1;
      if (pad.buttons[14]?.pressed) lookYaw += 2.2 * dt;
      if (pad.buttons[15]?.pressed) lookYaw -= 2.2 * dt;

      if (!state.isInXR) {
        lookYaw -= rx * 2.4 * dt;
        lookPitch = Math.max(-0.95, Math.min(0.85, lookPitch - ry * 1.75 * dt));
      } else if (Math.abs(rx) > 0.5 && xrSnapCooldown <= 0) {
        playerRig.rotation.y -= Math.sign(rx) * (Math.PI / 4);
        xrSnapCooldown = 0.28;
      }

      const pressedNow = (idx) => {
        const b = pad.buttons[idx];
        return Boolean(b && (b.pressed || b.value > 0.55));
      };
      const justPressed = (idx) => pressedNow(idx) && !prevGamepadButtons[idx];

      if (justPressed(0) || justPressed(2) || justPressed(7)) {
        performPrimaryInteraction(null, false);
      }
      if (justPressed(1) || justPressed(6) || justPressed(3)) {
        if (state.heldItem) {
          let nearCart = false;
          for (let i = 0; i < stockCarts.length; i++) {
            if (stockCarts[i].group.position.distanceTo(playerRig.position) < 2.6) {
              nearCart = true;
              break;
            }
          }
          if (justPressed(1) && nearCart) returnHeldItemToCart();
          else playWithHeldItem();
        }
      }
      if (justPressed(4)) {
        if (state.isInXR) playerRig.rotation.y += Math.PI / 4;
        else lookYaw += Math.PI / 4;
      }
      if (justPressed(5)) {
        if (state.isInXR) playerRig.rotation.y -= Math.PI / 4;
        else lookYaw -= Math.PI / 4;
      }
      if (justPressed(9) && state.phase === 'complete') {
        restartNewShift();
      }

      for (let i = 0; i < prevGamepadButtons.length; i++) {
        prevGamepadButtons[i] = pressedNow(i);
      }
    }

    const session = renderer.xr.getSession();
    if (state.isInXR && session) {
      for (const source of session.inputSources) {
        if (!source.gamepad) continue;
        const axes = source.gamepad.axes;
        const axX = applyDeadzone(axes[2] ?? axes[0] ?? 0, 0.2);
        const axY = applyDeadzone(axes[3] ?? axes[1] ?? 0, 0.2);
        if (source.handedness === 'left') {
          moveX += axX;
          moveZ += axY;
        } else if (source.handedness === 'right' && Math.abs(axX) > 0.55 && xrSnapCooldown <= 0) {
          playerRig.rotation.y -= Math.sign(axX) * (Math.PI / 4);
          xrSnapCooldown = 0.3;
        }
      }
    }
    if (xrSnapCooldown > 0) xrSnapCooldown -= dt;

    if (!state.isInXR) {
      camera.rotation.order = 'YXZ';
      camera.rotation.y = lookYaw;
      camera.rotation.x = lookPitch;
    }

    const moveMag = Math.hypot(moveX, moveZ);
    const speed = state.lunchCompleted ? 4.9 : 4.4;
    if (moveMag > 0.01) {
      state.moveTarget = null;
      const norm = moveMag > 1 ? 1 / moveMag : 1;
      const fx = moveX * norm;
      const fz = moveZ * norm;

      camera.getWorldDirection(_vForward);
      _vForward.y = 0;
      if (_vForward.lengthSq() > 0.0001) _vForward.normalize();
      else _vForward.set(0, 0, -1);

      _vRight.crossVectors(_vForward, _vUp).normalize();
      playerRig.position.addScaledVector(_vRight, fx * speed * dt);
      playerRig.position.addScaledVector(_vForward, -fz * speed * dt);
      clampPlayerPosition();

      state.footstepAccum += dt * moveMag;
      if (state.footstepAccum > 0.44) {
        state.footstepAccum = 0;
        audio.playFootstep(playerRig.position.z > 12.2);
      }
    } else if (state.moveTarget) {
      const toTarget = tempVec.copy(state.moveTarget).sub(playerRig.position);
      toTarget.y = 0;
      const dist = toTarget.length();
      if (dist < 0.22) {
        state.moveTarget = null;
      } else {
        toTarget.normalize();
        playerRig.position.addScaledVector(toTarget, Math.min(dist, speed * dt));
        clampPlayerPosition();
      }
    }
  }

  function updateSkyAndLighting(dt) {
    if (!env) return;
    if (state.isInXR && state.xrMode === 'immersive-ar') return;

    const dayFraction = (state.shiftMinutes % 1440) / 1440;
    const sunElev = Math.cos(dayFraction * Math.PI * 2);

    if (sunElev > 0.25) {
      activeSkyColor.copy(skyColorDay);
    } else if (sunElev > -0.15) {
      const t = (sunElev + 0.15) / 0.4;
      const horizonCol = dayFraction < 0.5 ? skyColorSunset : skyColorDawn;
      activeSkyColor.copy(horizonCol).lerp(skyColorDay, t);
    } else {
      const t = Math.min(1, (-0.15 - sunElev) / 0.35);
      const horizonCol = dayFraction < 0.5 ? skyColorSunset : skyColorDawn;
      activeSkyColor.copy(horizonCol).lerp(skyColorNight, t);
    }

    scene.background = activeSkyColor;
    if (scene.fog) scene.fog.color.copy(activeSkyColor);

    if (env.exteriorGroup && env.exteriorGroup.visible) {
      env.sunMesh.position.set(Math.sin(dayFraction * Math.PI * 2) * 32, sunElev * 30, 38);
      env.moonMesh.position.set(-Math.sin(dayFraction * Math.PI * 2) * 32, -sunElev * 28, 38);

      const nightFactor = Math.max(0, Math.min(1, (-sunElev + 0.1) * 1.4));
      env.starMat.opacity = nightFactor * 0.92;
      const clouds = env.cloudGroup.children;
      for (let i = 0; i < clouds.length; i++) {
        clouds[i].position.x += dt * (0.28 + (i % 3) * 0.12);
        if (clouds[i].position.x > 42) clouds[i].position.x = -42;
      }

      for (let i = 0; i < env.streetLampBulbs.length; i++) {
        env.streetLampBulbs[i].emissiveIntensity = 0.15 + nightFactor * 1.6;
      }
      for (let i = 0; i < env.streetLampLights.length; i++) {
        env.streetLampLights[i].intensity = nightFactor * 2.2;
      }
    }
    sunDirLight.intensity = 0.45 + Math.max(0, sunElev) * 0.95;
  }

  function updateShiftTimeline(dt) {
    if (!state.worldReady || !state.gameReady || state.phase === 'complete') return;

    if (state.phase === 'shift_day') {
      state.shiftMinutes += dt * 5.8;
      if (state.shiftMinutes >= state.nextKidShiftMin && !state.activeLostKid && characterPool.ready) {
        spawnLostKid();
        state.nextKidShiftMin += 240;
      }
      if (state.shiftMinutes >= LUNCH_START_MIN && !state.lunchTriggered) {
        state.lunchTriggered = true;
        state.phase = 'lunch';
        state.shiftMinutes = LUNCH_START_MIN;
        audio.playLunchBell();
        vibrateGamepad(140, 0.3, 0.55);
        showPaBanner("11:00 PM — Lunch Break in Addy's Breakroom!", 4.8);
      }
    } else if (state.phase === 'lunch') {
      state.shiftMinutes = Math.min(LUNCH_END_MIN, state.shiftMinutes + dt * 1.35);
      if (state.shiftMinutes >= LUNCH_END_MIN) {
        finishLunchBreak();
      }
    } else if (state.phase === 'shift_night') {
      state.shiftMinutes += dt * 6.4;
      if (state.shiftMinutes >= state.nextKidShiftMin && !state.activeLostKid && characterPool.ready) {
        spawnLostKid();
        state.nextKidShiftMin += 240;
      }
      if (state.shiftMinutes >= SHIFT_END_MIN) {
        state.shiftMinutes = SHIFT_END_MIN;
        state.phase = 'lock_up_ready';
        equipAddyKeys();
        audio.playShiftReadyBell();
        vibrateGamepad(180, 0.35, 0.7);
        showPaBanner('11:46 AM — Time to go home! Lock the front doors with your keys, Addy!', 6.5);
      }
    }

    const clockStr = formatShiftClock(state.shiftMinutes);
    if (clockStr !== lastClockStr) {
      lastClockStr = clockStr;
      if (clockEl) clockEl.textContent = clockStr;

      let sub = 'WALMART • 11:30 AM – 11:46 AM';
      let col = '#ffc220';
      if (state.phase === 'lunch') {
        sub = '11:00 PM • LUNCH BREAK!';
        col = '#4ade80';
      } else if (state.phase === 'lock_up_ready' || state.phase === 'complete') {
        sub = '11:46 AM • LOCK DOORS & GO HOME!';
        col = '#38bdf8';
      }
      if (backClock) backClock.update(clockStr, sub, col);
      if (frontClock) frontClock.update(clockStr, sub, col);
    }
  }

  function updateWorldAnimations(dt, elapsed, nowMs) {
    if (!state.worldReady || !env) return;

    // 1. Automatic Sliding Glass Entrance Doors
    let someoneAtDoor = false;
    if (!state.doorsLocked) {
      if (Math.abs(playerRig.position.x) < 3.6 && playerRig.position.z > 8.0 && playerRig.position.z < 16.5) {
        someoneAtDoor = true;
      }
      if (state.activeParent && state.activeParent.char.group.position.z > 8.5 && state.activeParent.char.group.position.z < 16.0) {
        someoneAtDoor = true;
      }
      for (let i = 0; i < leavingShoppers.length; i++) {
        const ls = leavingShoppers[i];
        if (ls.char.group.position.z > 8.5 && ls.char.group.position.z < 16.0) {
          someoneAtDoor = true;
          break;
        }
      }
    }
    if (someoneAtDoor && !state.doorsWereOpen) {
      audio.playDoorSlide();
    }
    state.doorsWereOpen = someoneAtDoor;

    const targetOpen = someoneAtDoor ? 1.65 : 0;
    if (Math.abs(state.doorOpenAmount - targetOpen) > 0.002) {
      state.doorOpenAmount = THREE.MathUtils.lerp(state.doorOpenAmount, targetOpen, Math.min(1, dt * 4.5));
      env.leftDoor.position.x = -0.98 - state.doorOpenAmount;
      env.rightDoor.position.x = 0.98 + state.doorOpenAmount;
    }

    // 11:46 AM Door Lock Glow & Addy's Keys Animation
    const lockReady = state.phase === 'lock_up_ready';
    env.lockRingMat.opacity = lockReady ? (0.45 + 0.4 * Math.sin(elapsed * 7)) : 0;
    env.exitPadMat.opacity = lockReady ? (0.4 + 0.35 * Math.sin(elapsed * 5.5)) : 0;
    if (lockGlowLight) {
      lockGlowLight.intensity = lockReady ? (1.8 + 0.8 * Math.sin(elapsed * 6)) : 0;
    }
    if (state.holdingKeys && storeKeysMesh.visible) {
      storeKeysMesh.rotation.z = Math.sin(elapsed * 4.2) * 0.14;
      storeKeysMesh.rotation.y = Math.sin(elapsed * 2.5) * 0.25;
    }
    if (state.doorsLocked) {
      env.lockCylinder.rotation.z = THREE.MathUtils.lerp(env.lockCylinder.rotation.z, Math.PI / 2, dt * 8);
    }

    // 2. Cart Items Float & Held Item Squish / Click Animation
    for (let i = 0; i < state.cartEntries.length; i++) {
      const entry = state.cartEntries[i];
      entry.bobPhase += dt * 2.5;
      entry.mesh.position.y = entry.homePos.y + Math.sin(entry.bobPhase) * 0.018;
      entry.mesh.rotation.y = Math.sin(entry.bobPhase * 0.5) * 0.16;
    }

    if (state.heldItem) {
      const h = state.heldItem;
      if (h.squishTime > 0) {
        h.squishTime = Math.max(0, h.squishTime - dt);
        const s = Math.sin(h.squishTime * 28) * (h.squishTime * 0.45);
        h.mesh.scale.set(1 + s, Math.max(0.65, 1 - s * 1.15), 1 + s);
      } else {
        h.mesh.scale.lerp(_vOne, Math.min(1, dt * 12));
      }
      h.mesh.rotation.y = Math.sin(elapsed * 2.0) * 0.12;
    }

    // 3. 10-Aisle Shelf Slots Pulse (fast path: skip static resets when heldItem unchanged!)
    const heldChanged = state.heldItem !== lastHeldItemRef;
    lastHeldItemRef = state.heldItem;
    const pulseSin = state.heldItem ? Math.sin(elapsed * 8) : 0;
    for (let i = 0; i < allShelfSlots.length; i++) {
      const slot = allShelfSlots[i];
      if (slot.occupied && slot.itemMesh) {
        if (heldChanged) {
          slot.pad.material.opacity = 0.08;
          slot.dot.material.opacity = 0.03;
          slot.pad.scale.setScalar(1.0);
        }
        if (slot.itemMesh.userData.landingPop > 0) {
          slot.itemMesh.userData.landingPop = Math.max(0, slot.itemMesh.userData.landingPop - dt);
          slot.itemMesh.scale.lerp(_vOne, Math.min(1, dt * 14));
        }
      } else {
        const match = state.heldItem && state.heldItem.itemType === slot.itemType;
        if (match) {
          slot.pad.material.opacity = 0.68 + 0.32 * pulseSin;
          slot.dot.material.opacity = 0.45;
          slot.pad.scale.setScalar(1.08 + 0.1 * pulseSin);
        } else if (heldChanged) {
          slot.pad.material.opacity = 0.32;
          slot.dot.material.opacity = 0.12;
          slot.pad.scale.setScalar(1.0);
        }
      }
    }

    // 4. Checkout Aisle Belt, Laser Scanner Flash, 4 Unique Meshy Customers & Bagging Animation
    if (state.hasEnteredStore && !state.doorsLocked && characterPool.ready) {
      state.nextShopperSpawnTimer -= dt;
      if (state.nextShopperSpawnTimer <= 0 && state.checkoutShoppers.length < 3) {
        spawnCheckoutShopper();
        state.nextShopperSpawnTimer = 5.5;
      }
    }

    if (checkout) {
      if (state.beltItems.length > 0) {
        checkout.beltTex.offset.y -= dt * 0.55;
        for (let i = 0; i < state.beltItems.length; i++) {
          const b = state.beltItems[i];
          b.mesh.position.z = THREE.MathUtils.lerp(b.mesh.position.z, b.targetZ, Math.min(1, dt * 3.5));
        }
      }

      if (state.laserFlashTimer > 0) {
        state.laserFlashTimer = Math.max(0, state.laserFlashTimer - dt);
        checkout.laserBeamMat.opacity = (state.laserFlashTimer / 0.28) * 0.78;
        checkout.laserGlassMat.emissiveIntensity = 2.8;
      } else {
        checkout.laserBeamMat.opacity = 0;
        checkout.laserGlassMat.emissiveIntensity = 0.85;
      }

      if (state.cashDrawerTimer > 0) {
        state.cashDrawerTimer = Math.max(0, state.cashDrawerTimer - dt);
        checkout.cashDrawer.position.x = THREE.MathUtils.lerp(checkout.cashDrawer.position.x, 0.72, dt * 14);
      } else {
        checkout.cashDrawer.position.x = THREE.MathUtils.lerp(checkout.cashDrawer.position.x, 0.38, dt * 10);
      }

      checkout.laneBoxMat.emissiveIntensity = state.beltItems.length > 0 ? (0.65 + 0.45 * Math.sin(elapsed * 6)) : 0.25;
      checkout.clerkRingMat.opacity = state.beltItems.length > 0 ? (0.45 + 0.35 * Math.sin(elapsed * 6)) : 0.18;

      for (let i = state.scanningAnims.length - 1; i >= 0; i--) {
        const anim = state.scanningAnims[i];
        anim.progress += dt * 3.2;
        if (anim.progress >= 1) {
          itemPool.despawnItem(anim.mesh);
          state.scanningAnims.splice(i, 1);
        } else {
          const t = anim.progress;
          anim.mesh.position.lerpVectors(anim.startPos, checkout.bagLocal, t);
          anim.mesh.position.y += Math.sin(t * Math.PI) * 0.38;
          anim.mesh.rotation.y += dt * 8;
          anim.mesh.scale.setScalar(1 - t * 0.45);
        }
      }

      for (let i = 0; i < state.checkoutShoppers.length; i++) {
        const shopper = state.checkoutShoppers[i];
        const targetPos = QUEUE_POSITIONS[Math.min(shopper.queueIndex, QUEUE_POSITIONS.length - 1)];
        const pos = shopper.char.group.position;
        const toT = tempVec.copy(targetPos).sub(pos);
        toT.y = 0;
        const d = toT.length();
        if (d > 0.15) {
          toT.normalize();
          pos.addScaledVector(toT, Math.min(d, 2.5 * dt));
          shopper.char.group.lookAt(targetPos.x, 0, targetPos.z);
          if (shopper.char.animController) {
            shopper.char.animController.setMode('locomotion');
          }
        } else {
          shopper.char.group.lookAt(checkout.group.position.x, 0, checkout.group.position.z);
          if (shopper.char.animController) {
            shopper.char.animController.setMode('idle');
          }
          if (shopper.queueIndex === 0) {
            shopper.state = 'at_counter';
            if (!shopper.beltLoaded) loadShopperItemsOntoBelt(shopper);
          }
        }
      }
    }

    for (let i = leavingShoppers.length - 1; i >= 0; i--) {
      const ls = leavingShoppers[i];
      if (ls.state === 'celebrating_checkout') {
        ls.celebrateTimer -= dt;
        if (ls.celebrateTimer <= 0) {
          ls.state = 'leaving';
          if (ls.char.animController) {
            ls.char.animController.setMode('locomotion', { forceSwitch: true });
          }
        }
        continue;
      }

      const pos = ls.char.group.position;
      const waypoint = pos.z < 11.2 ? tempVec.set(0.3, 0, 11.8) : tempVec.set(0.3, 0, 18.5);
      const dir = tempVec2.copy(waypoint).sub(pos);
      dir.y = 0;
      if (pos.z > 17.5) {
        characterPool.despawnShopper(ls.char, itemPool);
        leavingShoppers.splice(i, 1);
      } else {
        dir.normalize();
        pos.addScaledVector(dir, 2.9 * dt);
        ls.char.group.lookAt(waypoint.x, 0, waypoint.z);
        if (ls.char.animController) {
          ls.char.animController.setMode('locomotion');
        }
      }
    }

    // 5. PA Microphone Beacon & Expanding Sound Wave Rings
    if (paMic) {
      const kidWaitingForMic = Boolean(state.activeLostKid && !state.activeLostKid.paged);
      if (kidWaitingForMic || state.micActiveTimer > 0 || state.paAnnouncementInProgress) {
        const p = 0.5 + 0.5 * Math.sin(elapsed * 9);
        paMic.beaconMat.emissiveIntensity = 0.85 + p * 1.6;
        if (paMic.beaconLight) paMic.beaconLight.intensity = 1.4 + p * 2.2;
      } else {
        paMic.beaconMat.emissiveIntensity = 0.3;
        if (paMic.beaconLight) paMic.beaconLight.intensity = 0.35;
      }

      if (state.micActiveTimer > 0 || state.paAnnouncementInProgress) {
        if (!state.paAnnouncementInProgress) {
          state.micActiveTimer = Math.max(0, state.micActiveTimer - dt);
        }
        for (let idx = 0; idx < paMic.soundRings.length; idx++) {
          const ring = paMic.soundRings[idx];
          const ph = (elapsed * 1.7 + idx * 0.33) % 1;
          ring.scale.setScalar(0.5 + ph * 2.6);
          ring.material.opacity = (1 - ph) * 0.85;
        }
      } else {
        for (let idx = 0; idx < paMic.soundRings.length; idx++) {
          paMic.soundRings[idx].material.opacity = 0;
        }
      }
    }

    // 6. Lost Kid & Parent Reunion (Non-Repeating Meshy Skeletal Animations + Audio-Complete Guarantee)
    if (state.activeLostKid) {
      const kid = state.activeLostKid;
      const kPos = kid.char.group.position;
      kid.walkTimer += dt;

      if (kid.following && !kid.reunited) {
        const toP = tempVec.copy(playerRig.position).sub(kPos);
        toP.y = 0;
        const d = toP.length();
        if (d > 1.75) {
          toP.normalize();
          kPos.addScaledVector(toP, Math.min(d - 1.6, 3.1 * dt));
          kid.char.group.lookAt(playerRig.position.x, 0, playerRig.position.z);
          if (kid.char.animController) kid.char.animController.setMode('locomotion');
        } else if (kid.char.animController) {
          kid.char.animController.setMode('idle');
        }
      } else if (!kid.reunited) {
        kid.char.group.lookAt(playerRig.position.x, 0, playerRig.position.z);
        if (kid.char.animController) kid.char.animController.setMode('lost');
      }
    }

    if (state.activeParent && state.activeLostKid) {
      const parent = state.activeParent;
      const kid = state.activeLostKid;
      const pPos = parent.char.group.position;
      const kPos = kid.char.group.position;

      if (parent.state === 'approaching') {
        const toK = tempVec.copy(kPos).sub(pPos);
        toK.y = 0;
        const d = toK.length();
        if (d > 1.15 || state.paAnnouncementInProgress || audio.isMicAnnouncementActive()) {
          if (d > 1.15) {
            toK.normalize();
            pPos.addScaledVector(toK, 4.1 * dt);
            parent.char.group.lookAt(kPos.x, 0, kPos.z);
            if (parent.char.animController) parent.char.animController.setMode('locomotion');
          } else if (parent.char.animController) {
            parent.char.animController.setMode('idle');
          }
        } else {
          parent.state = 'rewarding';
          parent.hugTimer = 2.4;
          kid.reunited = true;

          if (parent.char.animController) parent.char.animController.setMode('celebrate', { forceSwitch: true });
          if (kid.char.animController) kid.char.animController.setMode('celebrate', { forceSwitch: true });

          state.kidsReunited++;
          state.tipsEarned += 100000;
          state.freeFoodGiven++;
          updateHudCounters(true);

          audio.playBigTipAndFreeFood(kid.name);
          vibrateGamepad(200, 0.45, 0.85);
          showPaBanner(`+$100,000.00 Tip from ${kid.name}'s Parent! Addy gave them Free Food!`, 5.8);

          if (parent.tipMesh) {
            const tipWorld = new THREE.Vector3();
            parent.tipMesh.getWorldPosition(tipWorld);
            scene.add(parent.tipMesh);
            parent.tipMesh.position.copy(tipWorld);
            state.flyingTipAnim = {
              mesh: parent.tipMesh,
              startPos: tipWorld.clone(),
              progress: 0
            };
            parent.tipMesh = null;
          }

          parent.foodMesh = itemPool.spawnFreeFood(new THREE.Vector3(0, 0.04, 0.06), parent.char.handAnchor);

          spawnSparkleBurst(_vDest.set(kPos.x, kPos.y + 1.4, kPos.z), [0x22c55e, 0xffd700, 0xffc220, 0x38bdf8, 0xf472b6], PERF_PROFILE.isMobile ? 20 : 34);
          advanceShiftProgress(45);
        }
      } else if (parent.state === 'rewarding') {
        parent.hugTimer -= dt;
        if (parent.hugTimer <= 0) {
          parent.state = 'leaving';
          if (parent.char.animController) parent.char.animController.setMode('locomotion', { forceSwitch: true });
          if (kid.char.animController) kid.char.animController.setMode('locomotion', { forceSwitch: true });
        }
      } else if (parent.state === 'leaving') {
        const target = pPos.z < 11.2 ? tempVec.set(-0.2, 0, 11.8) : tempVec.set(-0.2, 0, 18.8);
        const dir = tempVec2.copy(target).sub(pPos);
        dir.y = 0;
        if (pPos.z > 17.8) {
          characterPool.despawnParent(parent.char, itemPool);
          characterPool.despawnLostKid(kid.char, itemPool);
          state.activeParent = null;
          state.activeLostKid = null;
        } else {
          dir.normalize();
          pPos.addScaledVector(dir, 3.2 * dt);
          kPos.set(pPos.x - 0.7, pPos.y, pPos.z + 0.2);
          parent.char.group.lookAt(target.x, 0, target.z);
          kid.char.group.lookAt(target.x, 0, target.z);
          if (parent.char.animController) parent.char.animController.setMode('locomotion');
          if (kid.char.animController) kid.char.animController.setMode('locomotion');
        }
      }
    }

    // Advance ALL Meshy Skeletal AnimationMixers in the dedicated CharacterAssetPool!
    characterPool.updateAllAnimations(dt);

    // Animate the $100,000.00 golden tip flying toward Addy
    if (state.flyingTipAnim) {
      const f = state.flyingTipAnim;
      f.progress += dt * 1.15;
      if (f.progress >= 1) {
        itemPool.tipBundlePool.despawn(f.mesh);
        state.flyingTipAnim = null;
      } else {
        _vDest.set(playerRig.position.x, playerRig.position.y + 1.35, playerRig.position.z);
        f.mesh.position.lerpVectors(f.startPos, _vDest, f.progress);
        f.mesh.position.y += Math.sin(f.progress * Math.PI) * 1.1;
        f.mesh.rotation.y += dt * 7;
      }
    }

    // 7. 11:00 PM Breakroom Glow & Bobbing Lunch Food
    if (breakroom) {
      const isLunch = state.phase === 'lunch';
      if (lunchSpotLight) {
        lunchSpotLight.intensity = THREE.MathUtils.lerp(lunchSpotLight.intensity, isLunch ? 2.6 : 0.35, dt * 3);
      }
      breakroom.lunchRingMat.opacity = isLunch ? (0.48 + 0.38 * Math.sin(elapsed * 5.5)) : 0.1;
      if (isLunch) {
        for (let idx = 0; idx < breakroom.foodItems.length; idx++) {
          const food = breakroom.foodItems[idx];
          if (food.visible) food.rotation.y = elapsed * 0.9 + idx;
        }
      }
    }

    // 8. PA Banner auto-hide
    if (state.paBannerTimer > 0) {
      state.paBannerTimer -= dt;
      if (state.paBannerTimer <= 0 && paBannerEl) paBannerEl.hidden = true;
    }

    // 9. Update Pooled Sparkle / Cash Particles
    for (let i = activeParticles.length - 1; i >= 0; i--) {
      const p = activeParticles[i];
      p.life -= dt;
      if (p.life <= 0) {
        itemPool.despawnParticle(p.mesh);
        activeParticles.splice(i, 1);
      } else {
        p.vel.y -= 5.8 * dt;
        p.mesh.position.addScaledVector(p.vel, dt);
        p.mesh.rotation.x += 5 * dt;
        p.mesh.rotation.y += 6 * dt;
        p.mesh.material.opacity = Math.min(1, p.life / p.maxLife);
      }
    }

    // 10. Throttled Reticle Glow against lightweight primitive hitboxes ONLY (ZERO high-poly raycasts!)
    const reticleIntervalMs = PERF_PROFILE.isMobile ? 200 : 125;
    if (reticleEl && !state.isInXR && (nowMs - lastReticleCheckAt >= reticleIntervalMs)) {
      lastReticleCheckAt = nowMs;
      raycaster.setFromCamera(_vCenterNdc, camera);
      const hitList = raycaster.intersectObjects(collectInteractableTargets(), false);
      let isTarget = false;
      for (let i = 0; i < hitList.length; i++) {
        if (hitList[i].distance > 6.2) break;
        if (findOwnerInteractable(hitList[i].object) || isCheckoutObject(hitList[i].object)) {
          isTarget = true;
          break;
        }
      }
      reticleEl.classList.toggle('is-active', isTarget);
      if (touchBtnInteract) touchBtnInteract.classList.toggle('is-ready', isTarget);
    }
    if (touchBtnSquish) {
      const shouldHide = !state.heldItem;
      if (touchBtnSquish.hidden !== shouldHide) touchBtnSquish.hidden = shouldHide;
    }
  }

  // Expose runtime inspection hook for automated verification
  if (typeof window !== 'undefined') {
    window.__addy4WalmartDebug = {
      state,
      perfProfile: PERF_PROFILE,
      envPool,
      characterPool,
      itemPool,
      playerRig,
      camera,
      setLook: (yaw, pitch) => { lookYaw = yaw; lookPitch = pitch; },
      getLook: () => ({ lookYaw, lookPitch }),
      spawnLostKid,
      spawnCheckoutShopper,
      usePaMicrophone,
      scanNextCheckoutItem,
      performPrimaryInteraction,
      getPerfInfo: () => ({
        tier: PERF_PROFILE.tier,
        currentDpr,
        antialias: PERF_PROFILE.antialias,
        shadows: renderer.shadowMap.enabled,
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        geometries: renderer.info.memory.geometries,
        textures: renderer.info.memory.textures
      }),
      getStats: () => ({
        worldReady: state.worldReady,
        charactersReady: state.charactersReady,
        gameReady: state.gameReady,
        tier: PERF_PROFILE.tier,
        aisleCount: aisleBays.length,
        shelfSlotCount: allShelfSlots.length,
        envPool: envPool.getStats(),
        characterPool: characterPool.getStats(),
        itemPool: itemPool.getStats()
      })
    };
  }

  renderer.setAnimationLoop(() => {
    // Pause background WebGL rendering when tab is hidden (battery & CPU friendly!)
    if (document.hidden && !state.isInXR) return;
    // Do not burn GPU rendering empty frames before world + shaders finish hydrating
    if (!state.gameReady && !state.isInXR) return;

    const now = performance.now();
    const rawDtMs = now - prevTime;
    const dt = Math.min(0.05, rawDtMs / 1000);
    prevTime = now;
    const elapsed = now * 0.001;

    // Adaptive Dynamic Resolution Scaling on Mobile & Tablet (keeps Moto 2024 silky smooth!)
    if (PERF_PROFILE.isTouchPerf && !state.isInXR && rawDtMs > 4 && rawDtMs < 200) {
      frameTimeAccum += rawDtMs;
      frameCountAccum++;
      if (frameCountAccum >= 24) {
        const avgMs = frameTimeAccum / frameCountAccum;
        frameTimeAccum = 0;
        frameCountAccum = 0;
        if (avgMs > 22 && currentDpr > PERF_PROFILE.minDpr) {
          currentDpr = Math.max(PERF_PROFILE.minDpr, Number((currentDpr - 0.08).toFixed(2)));
          renderer.setPixelRatio(currentDpr);
        } else if (avgMs < 14.5 && currentDpr < PERF_PROFILE.maxDpr) {
          currentDpr = Math.min(PERF_PROFILE.maxDpr, Number((currentDpr + 0.05).toFixed(2)));
          renderer.setPixelRatio(currentDpr);
        }
      }
    }

    updateGamepadAndMovement(dt);
    updateZoneCulling();
    updateShiftTimeline(dt);
    updateSkyAndLighting(dt);
    updateWorldAnimations(dt, elapsed, now);

    renderer.render(scene, camera);
  });
})();
