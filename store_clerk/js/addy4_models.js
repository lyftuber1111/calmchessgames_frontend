/**
 * Calm Chess Games — Addy's Walmart Store Clerk XR (Meshy 3D GLB Models, Rigged Characters & Non-Repeating Animations)
 * Duplicated & upgraded from addy_models.js for store_clerk/addy4.html:
 *  - All procedural props, environment furniture, vehicles, items, and characters replaced with Meshy-generated GLBs
 *    stored under ../meshy_test_0/models/<name>/<name>.glb with textures linked to ./meshy_test_0/models/<name>/<name>_textures
 *  - 4 unique Meshy Auto-Rigged customers (addy_shopper..4) and 4 unique Meshy Auto-Rigged kids (addy_lost_kid..4)
 *  - 48 industry-standard Meshy animation GLB clips (6 unique clips per character: 2 locomotion + 4 expressive/idle/celebrate)
 *  - NonRepeatingAnimationController ensures smooth cross-fading across clips with ZERO back-to-back repeats
 *  - Separate GLTF manifests by pool domain: ENVIRONMENT_GLB_MANIFEST, ITEM_GLB_MANIFEST, CUSTOMER_CHARACTER_MANIFEST, KID_CHARACTER_MANIFEST
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

export const MESHY_MODEL_BASE = '../meshy_test_0/models';

// ---------------------------------------------------------------------------
// Adaptive Multi-Device Performance Profile (Mobile / Tablet / Desktop / XR)
// ---------------------------------------------------------------------------

function detectDeviceTier() {
  if (typeof window === 'undefined') return 'desktop';
  const ua = (typeof navigator !== 'undefined' && navigator.userAgent) || '';
  if (/Quest|Oculus|Vision|Pico|Vive|Wolvic/i.test(ua)) return 'desktop';
  try {
    const params = new URLSearchParams(window.location.search);
    const perfParam = (params.get('perf') || '').toLowerCase();
    if (perfParam === 'low' || perfParam === 'mobile') return 'mobile';
    if (perfParam === 'med' || perfParam === 'tablet') return 'tablet';
    if (perfParam === 'high' || perfParam === 'desktop') return 'desktop';
    if (params.get('mobile') === '1') return 'mobile';
    if (params.get('mobile') === '0') return 'desktop';
  } catch (_) {}

  const shortSide = Math.min(window.innerWidth || 1024, window.innerHeight || 768);
  const isIPad = /iPad/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isAndroidTablet = /Android/i.test(ua) && !/Mobile/i.test(ua);
  const isPhoneUA = /iPhone|iPod|BlackBerry|IEMobile|Opera Mini|Mobi|Moto/i.test(ua) ||
    (/Android/i.test(ua) && /Mobile/i.test(ua));
  const isUADataMobile = Boolean(typeof navigator !== 'undefined' && navigator.userAgentData && navigator.userAgentData.mobile);
  const hasTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
  const isCoarse = Boolean(window.matchMedia && window.matchMedia('(pointer: coarse)').matches) && hasTouch;

  if (isPhoneUA || isUADataMobile || (isCoarse && shortSide <= 620)) {
    return 'mobile';
  }
  if (isIPad || isAndroidTablet || (isCoarse && shortSide > 620)) {
    return 'tablet';
  }
  return 'desktop';
}

const DEVICE_TIER = detectDeviceTier();
const IS_MOBILE = DEVICE_TIER === 'mobile';
const IS_TABLET = DEVICE_TIER === 'tablet';

export const PERF_PROFILE = {
  tier: DEVICE_TIER,
  isMobile: IS_MOBILE,
  isTablet: IS_TABLET,
  isTouchPerf: IS_MOBILE || IS_TABLET,
  maxDpr: IS_MOBILE ? 1.0 : (IS_TABLET ? 1.45 : 1.75),
  minDpr: IS_MOBILE ? 0.75 : (IS_TABLET ? 0.95 : 1.0),
  antialias: !IS_MOBILE,
  useShadows: DEVICE_TIER === 'desktop',
  useContactShadows: DEVICE_TIER !== 'desktop',
  cameraFar: IS_MOBILE ? 56 : (IS_TABLET ? 86 : 112),
  decoItemsPerAisle: IS_MOBILE ? 2 : (IS_TABLET ? 4 : 8),
  cartItemsPerCart: IS_MOBILE ? 4 : 6,
  parkedCarCount: IS_MOBILE ? 4 : (IS_TABLET ? 6 : 8),
  poolItemSize: IS_MOBILE ? 8 : (IS_TABLET ? 10 : 14),
  poolParticleSize: IS_MOBILE ? 48 : (IS_TABLET ? 72 : 110),
  simplifySmallMaterials: IS_MOBILE || IS_TABLET,
  simplifyEnvMaterials: IS_MOBILE,
  simplifyCharMaterials: IS_MOBILE
};

// ---------------------------------------------------------------------------
// Shared Baked Radial Contact Shadow (Zero dynamic shadow-map cost!)
// ---------------------------------------------------------------------------

let sharedContactShadowMat = null;
let sharedContactShadowGeo = null;

export function getContactShadowMesh(radiusX = 0.55, radiusZ = 0.55) {
  if (!sharedContactShadowMat) {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(32, 32, 4, 32, 32, 30);
    grad.addColorStop(0, 'rgba(15, 23, 42, 0.34)');
    grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.16)');
    grad.addColorStop(1, 'rgba(15, 23, 42, 0.0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    sharedContactShadowMat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false
    });
    sharedContactShadowGeo = new THREE.PlaneGeometry(2, 2);
    sharedContactShadowGeo.rotateX(-Math.PI / 2);
  }
  const mesh = new THREE.Mesh(sharedContactShadowGeo, sharedContactShadowMat);
  mesh.scale.set(radiusX, 1, radiusZ);
  mesh.position.y = 0.015;
  mesh.raycast = () => {};
  return mesh;
}

// Shared invisible hitbox material (zero allocations per hitbox!)
const SHARED_HITBOX_MAT = new THREE.MeshBasicMaterial({ visible: false });
export function getSharedHitboxMaterial() {
  return SHARED_HITBOX_MAT;
}

export const ITEM_TYPES = {
  NEEDOH: 'needoh',
  SQUISHY: 'squishy',
  CLICKER: 'clicker',
  CUP: 'cup',
  SWEATSHIRT_KIDS: 'sweatshirt_kids',
  SWEATSHIRT_ADULT: 'sweatshirt_adult'
};

export const ITEM_LIST = [
  ITEM_TYPES.NEEDOH,
  ITEM_TYPES.SQUISHY,
  ITEM_TYPES.CLICKER,
  ITEM_TYPES.CUP,
  ITEM_TYPES.SWEATSHIRT_KIDS,
  ITEM_TYPES.SWEATSHIRT_ADULT
];

export const ITEM_META = {
  [ITEM_TYPES.NEEDOH]: {
    label: 'NeeDoh',
    price: 4.97,
    colorHex: 0x38d9c0,
    accentHex: 0xc084fc,
    bayColor: '#0d9488',
    glbKey: 'addy_needoh'
  },
  [ITEM_TYPES.SQUISHY]: {
    label: 'Squishy',
    price: 7.48,
    colorHex: 0xff7eb6,
    accentHex: 0xffe066,
    bayColor: '#db2777',
    glbKey: 'addy_squishy'
  },
  [ITEM_TYPES.CLICKER]: {
    label: 'Clicker',
    price: 5.88,
    colorHex: 0xa855f7,
    accentHex: 0x38bdf8,
    bayColor: '#7c3aed',
    glbKey: 'addy_clicker'
  },
  [ITEM_TYPES.CUP]: {
    label: 'Tumbler Cup',
    price: 16.97,
    colorHex: 0x38bdf8,
    accentHex: 0xf472b6,
    bayColor: '#0284c7',
    glbKey: 'addy_cup'
  },
  [ITEM_TYPES.SWEATSHIRT_KIDS]: {
    label: 'Kids Sweatshirt',
    price: 14.98,
    colorHex: 0xfb923c,
    accentHex: 0xfef08a,
    bayColor: '#ea580c',
    glbKey: 'addy_sweatshirt_kids'
  },
  [ITEM_TYPES.SWEATSHIRT_ADULT]: {
    label: 'Adult Sweatshirt',
    price: 22.98,
    colorHex: 0x2563eb,
    accentHex: 0xe2e8f0,
    bayColor: '#1d4ed8',
    glbKey: 'addy_sweatshirt_adult'
  }
};

export const LOST_KID_NAMES = [
  'Maya', 'Leo', 'Chloe', 'Lucas', 'Zoe', 'Noah',
  'Mia', 'Liam', 'Lily', 'Ethan', 'Ava', 'Oliver',
  'Sofia', 'Mason', 'Harper', 'Jack', 'Bella', 'Owen',
  'Layla', 'Grayson'
];

// 10 Walmart Aisles configuration (5 on Left, 5 on Right)
export const AISLE_CONFIGS = [
  { num: 1, title: 'AISLE 1', subtitle: 'NEEDOHS', side: -1, z: 1.8, types: [ITEM_TYPES.NEEDOH], color: '#0d9488' },
  { num: 2, title: 'AISLE 2', subtitle: 'SQUISHIES', side: -1, z: -2.2, types: [ITEM_TYPES.SQUISHY], color: '#db2777' },
  { num: 3, title: 'AISLE 3', subtitle: 'CLICKERS', side: -1, z: -6.2, types: [ITEM_TYPES.CLICKER], color: '#7c3aed' },
  { num: 4, title: 'AISLE 4', subtitle: 'CUPS', side: -1, z: -10.2, types: [ITEM_TYPES.CUP], color: '#0284c7' },
  { num: 5, title: 'AISLE 5', subtitle: 'KIDS SWEATSHIRTS', side: -1, z: -14.2, types: [ITEM_TYPES.SWEATSHIRT_KIDS], color: '#ea580c' },

  { num: 6, title: 'AISLE 6', subtitle: 'ADULT SWEATSHIRTS', side: 1, z: 1.8, types: [ITEM_TYPES.SWEATSHIRT_ADULT], color: '#1d4ed8' },
  { num: 7, title: 'AISLE 7', subtitle: 'MEGA NEEDOHS', side: 1, z: -2.2, types: [ITEM_TYPES.NEEDOH], color: '#0f766e' },
  { num: 8, title: 'AISLE 8', subtitle: 'JUMBO SQUISHIES', side: 1, z: -6.2, types: [ITEM_TYPES.SQUISHY], color: '#be185d' },
  { num: 9, title: 'AISLE 9', subtitle: 'CLICKERS & CUPS', side: 1, z: -10.2, types: [ITEM_TYPES.CLICKER, ITEM_TYPES.CUP], color: '#0369a1' },
  { num: 10, title: 'AISLE 10', subtitle: 'KIDS & ADULT HOODIES', side: 1, z: -14.2, types: [ITEM_TYPES.SWEATSHIRT_KIDS, ITEM_TYPES.SWEATSHIRT_ADULT], color: '#1e40af' }
];

// ---------------------------------------------------------------------------
// Meshy GLB Asset Manifests (Strictly Separated by Pool Domain!)
// ---------------------------------------------------------------------------

function meshyGlbUrl(key, file = `${key}.glb`) {
  return `${MESHY_MODEL_BASE}/${key}/${file}`;
}

function meshyTexturesLink(key) {
  return `./meshy_test_0/models/${key}/${key}_textures`;
}

/** SEPARATE POOL #1: Environment Pool GLB Manifest (17 Meshy GLB Assets) */
export const ENVIRONMENT_GLB_MANIFEST = {
  addy_gondola_shelf: {
    url: meshyGlbUrl('addy_gondola_shelf'),
    texturesDir: meshyTexturesLink('addy_gondola_shelf'),
    fit: { targetWidth: 4.8, targetHeight: 2.35, targetDepth: 1.0, exactStretch: true, alignLongAxis: 'x' }
  },
  addy_stock_cart: {
    url: meshyGlbUrl('addy_stock_cart'),
    texturesDir: meshyTexturesLink('addy_stock_cart'),
    fit: { targetWidth: 1.72, targetHeight: 1.52, targetDepth: 0.92, exactStretch: true, alignLongAxis: 'x' }
  },
  addy_checkout_counter: {
    url: meshyGlbUrl('addy_checkout_counter'),
    texturesDir: meshyTexturesLink('addy_checkout_counter'),
    fit: { targetWidth: 1.15, targetHeight: 1.04, targetDepth: 4.45, exactStretch: true, alignLongAxis: 'z' }
  },
  addy_cash_register: {
    url: meshyGlbUrl('addy_cash_register'),
    texturesDir: meshyTexturesLink('addy_cash_register'),
    fit: { targetHeight: 0.5 }
  },
  addy_service_desk: {
    url: meshyGlbUrl('addy_service_desk'),
    texturesDir: meshyTexturesLink('addy_service_desk'),
    fit: { targetWidth: 3.45, targetHeight: 1.12, targetDepth: 1.2, exactStretch: true, alignLongAxis: 'x' }
  },
  addy_pa_microphone: {
    url: meshyGlbUrl('addy_pa_microphone'),
    texturesDir: meshyTexturesLink('addy_pa_microphone'),
    fit: { targetHeight: 0.58 }
  },
  addy_bistro_table: {
    url: meshyGlbUrl('addy_bistro_table'),
    texturesDir: meshyTexturesLink('addy_bistro_table'),
    fit: { targetHeight: 0.9 }
  },
  addy_bar_stool: {
    url: meshyGlbUrl('addy_bar_stool'),
    texturesDir: meshyTexturesLink('addy_bar_stool'),
    fit: { targetHeight: 0.62 }
  },
  addy_parked_car: {
    url: meshyGlbUrl('addy_parked_car'),
    texturesDir: meshyTexturesLink('addy_parked_car'),
    fit: { targetDepth: 4.05, alignLongAxis: 'z' }
  },
  addy_car_suv: {
    url: meshyGlbUrl('addy_car_suv'),
    texturesDir: meshyTexturesLink('addy_car_suv'),
    fit: { targetDepth: 4.25, alignLongAxis: 'z' }
  },
  addy_shopping_cart: {
    url: meshyGlbUrl('addy_shopping_cart'),
    texturesDir: meshyTexturesLink('addy_shopping_cart'),
    fit: { targetHeight: 1.0, alignLongAxis: 'z' }
  },
  addy_tree: {
    url: meshyGlbUrl('addy_tree'),
    texturesDir: meshyTexturesLink('addy_tree'),
    fit: { targetHeight: 5.2 }
  },
  addy_streetlamp: {
    url: meshyGlbUrl('addy_streetlamp'),
    texturesDir: meshyTexturesLink('addy_streetlamp'),
    fit: { targetHeight: 6.9 }
  },
  addy_lunch_pizza: {
    url: meshyGlbUrl('addy_lunch_pizza'),
    texturesDir: meshyTexturesLink('addy_lunch_pizza'),
    fit: { targetWidth: 0.34 }
  },
  addy_lunch_burger: {
    url: meshyGlbUrl('addy_lunch_burger'),
    texturesDir: meshyTexturesLink('addy_lunch_burger'),
    fit: { targetWidth: 0.22 }
  },
  addy_lunch_donut: {
    url: meshyGlbUrl('addy_lunch_donut'),
    texturesDir: meshyTexturesLink('addy_lunch_donut'),
    fit: { targetWidth: 0.22 }
  },
  addy_lunch_boba: {
    url: meshyGlbUrl('addy_lunch_boba'),
    texturesDir: meshyTexturesLink('addy_lunch_boba'),
    fit: { targetHeight: 0.26 }
  }
};

/** SEPARATE POOL #3: Item & Reward Prop Pool GLB Manifest (10 Meshy GLB Assets) */
export const ITEM_GLB_MANIFEST = {
  addy_needoh: {
    url: meshyGlbUrl('addy_needoh'),
    texturesDir: meshyTexturesLink('addy_needoh'),
    fit: { targetHeight: 0.28 }
  },
  addy_squishy: {
    url: meshyGlbUrl('addy_squishy'),
    texturesDir: meshyTexturesLink('addy_squishy'),
    fit: { targetHeight: 0.34 }
  },
  addy_clicker: {
    url: meshyGlbUrl('addy_clicker'),
    texturesDir: meshyTexturesLink('addy_clicker'),
    fit: { targetHeight: 0.19 }
  },
  addy_cup: {
    url: meshyGlbUrl('addy_cup'),
    texturesDir: meshyTexturesLink('addy_cup'),
    fit: { targetHeight: 0.38 }
  },
  addy_sweatshirt_kids: {
    url: meshyGlbUrl('addy_sweatshirt_kids'),
    texturesDir: meshyTexturesLink('addy_sweatshirt_kids'),
    fit: { targetHeight: 0.22, alignLongAxis: 'x' }
  },
  addy_sweatshirt_adult: {
    url: meshyGlbUrl('addy_sweatshirt_adult'),
    texturesDir: meshyTexturesLink('addy_sweatshirt_adult'),
    fit: { targetHeight: 0.26, alignLongAxis: 'x' }
  },
  addy_free_food_tray: {
    url: meshyGlbUrl('addy_free_food_tray'),
    texturesDir: meshyTexturesLink('addy_free_food_tray'),
    fit: { targetWidth: 0.68, alignLongAxis: 'x' }
  },
  addy_tip_100k: {
    url: meshyGlbUrl('addy_tip_100k'),
    texturesDir: meshyTexturesLink('addy_tip_100k'),
    fit: { targetHeight: 0.24, alignLongAxis: 'x' }
  },
  addy_shopping_bag: {
    url: meshyGlbUrl('addy_shopping_bag'),
    texturesDir: meshyTexturesLink('addy_shopping_bag'),
    fit: { targetHeight: 0.42 }
  },
  addy_store_keys: {
    url: meshyGlbUrl('addy_store_keys'),
    texturesDir: meshyTexturesLink('addy_store_keys'),
    fit: { targetHeight: 0.22, centerY: true }
  }
};

/**
 * SEPARATE POOL #2: Character Pool GLB Manifest
 * 4 Unique Meshy Auto-Rigged Customers + 4 Unique Meshy Auto-Rigged Kids
 * Each character owns 6 unique industry-standard Meshy animation GLB clips
 * (2 distinct locomotion clips + 4 distinct idle/interact/lost/celebrate clips = 48 clips total!).
 */
export const CUSTOMER_CHARACTER_MANIFEST = [
  {
    id: 'addy_shopper',
    label: 'Friendly Casual Shopper',
    url: meshyGlbUrl('addy_shopper', 'addy_shopper_addy4_rig.glb'),
    clipsPackUrl: meshyGlbUrl('addy_shopper', 'addy_shopper_clips.glb'),
    texturesDir: meshyTexturesLink('addy_shopper'),
    targetHeight: 1.66,
    clips: {
      walk_woman: meshyGlbUrl('addy_shopper', 'addy_shopper_anim_walk_woman.glb'),
      handbag_walk: meshyGlbUrl('addy_shopper', 'addy_shopper_anim_handbag_walk.glb'),
      checkout_gesture: meshyGlbUrl('addy_shopper', 'addy_shopper_anim_checkout_gesture.glb'),
      big_wave: meshyGlbUrl('addy_shopper', 'addy_shopper_anim_big_wave.glb'),
      look_around: meshyGlbUrl('addy_shopper', 'addy_shopper_anim_look_around.glb'),
      victory_cheer: meshyGlbUrl('addy_shopper', 'addy_shopper_anim_victory_cheer.glb')
    },
    playlists: {
      locomotion: ['walk_woman', 'handbag_walk'],
      idle: ['checkout_gesture', 'big_wave', 'look_around', 'victory_cheer'],
      celebrate: ['victory_cheer', 'big_wave', 'checkout_gesture']
    }
  },
  {
    id: 'addy_shopper_2',
    label: 'Weekend Jacket Shopper',
    url: meshyGlbUrl('addy_shopper_2', 'addy_shopper_2_addy4_rig.glb'),
    clipsPackUrl: meshyGlbUrl('addy_shopper_2', 'addy_shopper_2_clips.glb'),
    texturesDir: meshyTexturesLink('addy_shopper_2'),
    targetHeight: 1.72,
    clips: {
      casual_walk: meshyGlbUrl('addy_shopper_2', 'addy_shopper_2_anim_casual_walk.glb'),
      quick_walk: meshyGlbUrl('addy_shopper_2', 'addy_shopper_2_anim_quick_walk.glb'),
      phone_call: meshyGlbUrl('addy_shopper_2', 'addy_shopper_2_anim_phone_call.glb'),
      agree_gesture: meshyGlbUrl('addy_shopper_2', 'addy_shopper_2_anim_agree_gesture.glb'),
      listening: meshyGlbUrl('addy_shopper_2', 'addy_shopper_2_anim_listening.glb'),
      cheer_both_hands: meshyGlbUrl('addy_shopper_2', 'addy_shopper_2_anim_cheer_both_hands.glb')
    },
    playlists: {
      locomotion: ['casual_walk', 'quick_walk'],
      idle: ['phone_call', 'agree_gesture', 'listening', 'cheer_both_hands'],
      celebrate: ['cheer_both_hands', 'agree_gesture', 'phone_call']
    }
  },
  {
    id: 'addy_shopper_3',
    label: 'Vibrant Hoodie Shopper',
    url: meshyGlbUrl('addy_shopper_3', 'addy_shopper_3_addy4_rig.glb'),
    clipsPackUrl: meshyGlbUrl('addy_shopper_3', 'addy_shopper_3_clips.glb'),
    texturesDir: meshyTexturesLink('addy_shopper_3'),
    targetHeight: 1.62,
    clips: {
      confident_strut: meshyGlbUrl('addy_shopper_3', 'addy_shopper_3_anim_confident_strut.glb'),
      excited_walk: meshyGlbUrl('addy_shopper_3', 'addy_shopper_3_anim_excited_walk.glb'),
      stand_and_chat: meshyGlbUrl('addy_shopper_3', 'addy_shopper_3_anim_stand_and_chat.glb'),
      wave_one_hand: meshyGlbUrl('addy_shopper_3', 'addy_shopper_3_anim_wave_one_hand.glb'),
      confused_scratch: meshyGlbUrl('addy_shopper_3', 'addy_shopper_3_anim_confused_scratch.glb'),
      motivational_cheer: meshyGlbUrl('addy_shopper_3', 'addy_shopper_3_anim_motivational_cheer.glb')
    },
    playlists: {
      locomotion: ['confident_strut', 'excited_walk'],
      idle: ['stand_and_chat', 'wave_one_hand', 'confused_scratch', 'motivational_cheer'],
      celebrate: ['motivational_cheer', 'wave_one_hand', 'stand_and_chat']
    }
  },
  {
    id: 'addy_shopper_4',
    label: 'Classic Polo Shopper',
    url: meshyGlbUrl('addy_shopper_4', 'addy_shopper_4_addy4_rig.glb'),
    clipsPackUrl: meshyGlbUrl('addy_shopper_4', 'addy_shopper_4_clips.glb'),
    texturesDir: meshyTexturesLink('addy_shopper_4'),
    targetHeight: 1.74,
    clips: {
      proud_strut: meshyGlbUrl('addy_shopper_4', 'addy_shopper_4_anim_proud_strut.glb'),
      thoughtful_walk: meshyGlbUrl('addy_shopper_4', 'addy_shopper_4_anim_thoughtful_walk.glb'),
      call_gesture: meshyGlbUrl('addy_shopper_4', 'addy_shopper_4_anim_call_gesture.glb'),
      look_dumbfounded: meshyGlbUrl('addy_shopper_4', 'addy_shopper_4_anim_look_dumbfounded.glb'),
      gentlemans_bow: meshyGlbUrl('addy_shopper_4', 'addy_shopper_4_anim_gentlemans_bow.glb'),
      big_heart: meshyGlbUrl('addy_shopper_4', 'addy_shopper_4_anim_big_heart.glb')
    },
    playlists: {
      locomotion: ['proud_strut', 'thoughtful_walk'],
      idle: ['call_gesture', 'look_dumbfounded', 'gentlemans_bow', 'big_heart'],
      celebrate: ['big_heart', 'gentlemans_bow', 'call_gesture']
    }
  }
];

export const KID_CHARACTER_MANIFEST = [
  {
    id: 'addy_lost_kid',
    label: 'Curious Backpack Kid',
    url: meshyGlbUrl('addy_lost_kid', 'addy_lost_kid_addy4_rig.glb'),
    clipsPackUrl: meshyGlbUrl('addy_lost_kid', 'addy_lost_kid_clips.glb'),
    texturesDir: meshyTexturesLink('addy_lost_kid'),
    targetHeight: 1.12,
    clips: {
      casual_walk: meshyGlbUrl('addy_lost_kid', 'addy_lost_kid_anim_casual_walk.glb'),
      skip_forward: meshyGlbUrl('addy_lost_kid', 'addy_lost_kid_anim_skip_forward.glb'),
      wave_help: meshyGlbUrl('addy_lost_kid', 'addy_lost_kid_anim_wave_help.glb'),
      look_dumbfounded: meshyGlbUrl('addy_lost_kid', 'addy_lost_kid_anim_look_dumbfounded.glb'),
      happy_jump: meshyGlbUrl('addy_lost_kid', 'addy_lost_kid_anim_happy_jump.glb'),
      bubble_dance: meshyGlbUrl('addy_lost_kid', 'addy_lost_kid_anim_bubble_dance.glb')
    },
    playlists: {
      locomotion: ['casual_walk', 'skip_forward'],
      lost: ['wave_help', 'look_dumbfounded', 'happy_jump', 'bubble_dance'],
      idle: ['look_dumbfounded', 'wave_help', 'happy_jump', 'bubble_dance'],
      celebrate: ['happy_jump', 'bubble_dance', 'wave_help']
    }
  },
  {
    id: 'addy_lost_kid_2',
    label: 'Sporty Cap Kid',
    url: meshyGlbUrl('addy_lost_kid_2', 'addy_lost_kid_2_addy4_rig.glb'),
    clipsPackUrl: meshyGlbUrl('addy_lost_kid_2', 'addy_lost_kid_2_clips.glb'),
    texturesDir: meshyTexturesLink('addy_lost_kid_2'),
    targetHeight: 1.10,
    clips: {
      run_playful: meshyGlbUrl('addy_lost_kid_2', 'addy_lost_kid_2_anim_run_playful.glb'),
      clapping_run: meshyGlbUrl('addy_lost_kid_2', 'addy_lost_kid_2_anim_clapping_run.glb'),
      wave_help_1: meshyGlbUrl('addy_lost_kid_2', 'addy_lost_kid_2_anim_wave_help_1.glb'),
      confused_scratch: meshyGlbUrl('addy_lost_kid_2', 'addy_lost_kid_2_anim_confused_scratch.glb'),
      happy_jump_male: meshyGlbUrl('addy_lost_kid_2', 'addy_lost_kid_2_anim_happy_jump_male.glb'),
      funny_dance_1: meshyGlbUrl('addy_lost_kid_2', 'addy_lost_kid_2_anim_funny_dance_1.glb')
    },
    playlists: {
      locomotion: ['run_playful', 'clapping_run'],
      lost: ['wave_help_1', 'confused_scratch', 'happy_jump_male', 'funny_dance_1'],
      idle: ['confused_scratch', 'wave_help_1', 'happy_jump_male', 'funny_dance_1'],
      celebrate: ['happy_jump_male', 'funny_dance_1', 'wave_help_1']
    }
  },
  {
    id: 'addy_lost_kid_3',
    label: 'Star Sweater Kid',
    url: meshyGlbUrl('addy_lost_kid_3', 'addy_lost_kid_3_addy4_rig.glb'),
    clipsPackUrl: meshyGlbUrl('addy_lost_kid_3', 'addy_lost_kid_3_clips.glb'),
    texturesDir: meshyTexturesLink('addy_lost_kid_3'),
    targetHeight: 1.14,
    clips: {
      hello_run: meshyGlbUrl('addy_lost_kid_3', 'addy_lost_kid_3_anim_hello_run.glb'),
      casual_walk: meshyGlbUrl('addy_lost_kid_3', 'addy_lost_kid_3_anim_casual_walk.glb'),
      wave_help_2: meshyGlbUrl('addy_lost_kid_3', 'addy_lost_kid_3_anim_wave_help_2.glb'),
      big_wave: meshyGlbUrl('addy_lost_kid_3', 'addy_lost_kid_3_anim_big_wave.glb'),
      indoor_play: meshyGlbUrl('addy_lost_kid_3', 'addy_lost_kid_3_anim_indoor_play.glb'),
      rhythmic_dance: meshyGlbUrl('addy_lost_kid_3', 'addy_lost_kid_3_anim_rhythmic_dance.glb')
    },
    playlists: {
      locomotion: ['hello_run', 'casual_walk'],
      lost: ['wave_help_2', 'big_wave', 'indoor_play', 'rhythmic_dance'],
      idle: ['big_wave', 'indoor_play', 'wave_help_2', 'rhythmic_dance'],
      celebrate: ['rhythmic_dance', 'indoor_play', 'big_wave']
    }
  },
  {
    id: 'addy_lost_kid_4',
    label: 'Bright Hoodie Kid',
    url: meshyGlbUrl('addy_lost_kid_4', 'addy_lost_kid_4_addy4_rig.glb'),
    clipsPackUrl: meshyGlbUrl('addy_lost_kid_4', 'addy_lost_kid_4_clips.glb'),
    texturesDir: meshyTexturesLink('addy_lost_kid_4'),
    targetHeight: 1.08,
    clips: {
      run_energetic: meshyGlbUrl('addy_lost_kid_4', 'addy_lost_kid_4_anim_run_energetic.glb'),
      skip_forward: meshyGlbUrl('addy_lost_kid_4', 'addy_lost_kid_4_anim_skip_forward.glb'),
      wave_help_3: meshyGlbUrl('addy_lost_kid_4', 'addy_lost_kid_4_anim_wave_help_3.glb'),
      look_around: meshyGlbUrl('addy_lost_kid_4', 'addy_lost_kid_4_anim_look_around.glb'),
      cheer_both_hands: meshyGlbUrl('addy_lost_kid_4', 'addy_lost_kid_4_anim_cheer_both_hands.glb'),
      shake_it_off: meshyGlbUrl('addy_lost_kid_4', 'addy_lost_kid_4_anim_shake_it_off.glb')
    },
    playlists: {
      locomotion: ['run_energetic', 'skip_forward'],
      lost: ['wave_help_3', 'look_around', 'cheer_both_hands', 'shake_it_off'],
      idle: ['look_around', 'wave_help_3', 'cheer_both_hands', 'shake_it_off'],
      celebrate: ['shake_it_off', 'cheer_both_hands', 'wave_help_3']
    }
  }
];

// ---------------------------------------------------------------------------
// Meshy GLTF Loader Factory & Normalization Helper
// ---------------------------------------------------------------------------

export function createMeshyGLTFLoader() {
  return new GLTFLoader();
}

/**
 * Optimizes a GLB template's materials ONCE right after loading (NOT on every clone!),
 * simplifying multi-texture PBR shaders on mobile/tablet and freeing unused GPU maps.
 */
export function optimizeTemplateMaterials(sourceRoot, meshyKey, category = 'env') {
  if (!sourceRoot || (sourceRoot.userData && sourceRoot.userData.__matsOptimized)) return;
  const stripExtraMaps =
    (category === 'item' && PERF_PROFILE.simplifySmallMaterials) ||
    (category === 'env' && PERF_PROFILE.simplifyEnvMaterials) ||
    (category === 'character' && PERF_PROFILE.simplifyCharMaterials);
  const toLambert =
    category === 'item' && PERF_PROFILE.isMobile;

  const texDir = meshyKey ? meshyTexturesLink(meshyKey) : null;
  const disposedTex = new Set();

  sourceRoot.traverse((child) => {
    if (!child.isMesh || !child.material) return;
    const isArr = Array.isArray(child.material);
    const mats = isArr ? child.material : [child.material];
    const nextMats = mats.map((m) => {
      if (!m) return m;
      if (m.map) {
        m.map.colorSpace = THREE.SRGBColorSpace;
        if (PERF_PROFILE.isMobile) m.map.anisotropy = 1;
      }
      if (m.emissiveMap) m.emissiveMap.colorSpace = THREE.SRGBColorSpace;

      if (toLambert && m.isMeshStandardMaterial) {
        const lm = new THREE.MeshLambertMaterial({
          color: m.color ? m.color.clone() : new THREE.Color(0xffffff),
          map: m.map || null,
          emissive: m.emissive ? m.emissive.clone() : new THREE.Color(0x000000),
          emissiveMap: m.emissiveMap || null,
          emissiveIntensity: m.emissiveIntensity || 1,
          transparent: m.transparent,
          opacity: m.opacity,
          alphaTest: m.alphaTest,
          side: m.side
        });
        if (m.normalMap) disposedTex.add(m.normalMap);
        if (m.roughnessMap) disposedTex.add(m.roughnessMap);
        if (m.metalnessMap) disposedTex.add(m.metalnessMap);
        if (m.aoMap) disposedTex.add(m.aoMap);
        lm.userData = { ...(m.userData || {}) };
        if (meshyKey) {
          lm.userData.meshyAsset = meshyKey;
          lm.userData.meshyTexturesDir = texDir;
        }
        m.dispose();
        return lm;
      }

      if (stripExtraMaps && m.isMeshStandardMaterial) {
        if (m.normalMap) { disposedTex.add(m.normalMap); m.normalMap = null; }
        if (m.roughnessMap) { disposedTex.add(m.roughnessMap); m.roughnessMap = null; }
        if (m.metalnessMap) { disposedTex.add(m.metalnessMap); m.metalnessMap = null; }
        if (typeof m.metalness === 'number' && m.metalness > 0.22) m.metalness = 0.18;
        if (typeof m.roughness === 'number' && m.roughness < 0.45) m.roughness = 0.62;
        m.needsUpdate = true;
      } else if (PERF_PROFILE.isTouchPerf && m.isMeshStandardMaterial) {
        if (typeof m.metalness === 'number' && m.metalness > 0.3) m.metalness = 0.25;
        if (typeof m.roughness === 'number' && m.roughness < 0.35) m.roughness = 0.42;
      }

      if (meshyKey) {
        m.userData = m.userData || {};
        m.userData.meshyAsset = meshyKey;
        m.userData.meshyTexturesDir = texDir;
      }
      return m;
    });

    child.material = isArr ? nextMats : nextMats[0];
  });

  for (const t of disposedTex) {
    try { t.dispose(); } catch (_) {}
  }

  sourceRoot.userData = sourceRoot.userData || {};
  sourceRoot.userData.__matsOptimized = true;
}

/**
 * Freezes world/local matrix recomputation on static scene subtrees after placement
 * so Three.js skips hundreds of unnecessary 4x4 matrix updates every single frame!
 */
export function freezeStaticMatrices(root, excludeSet = null) {
  if (!root || typeof root.traverse !== 'function') return;
  root.updateMatrixWorld(true);
  root.traverse((obj) => {
    if (excludeSet && excludeSet.has(obj)) return;
    obj.matrixAutoUpdate = false;
    obj.updateMatrix();
  });
}

/**
 * Computes and caches the normalization transform ONCE per GLB template + fit spec
 * so cloning 100+ pooled instances runs 0 redundant Box3 vertex traversals!
 */
export function computeTemplateNormTransform(sourceRoot, fit = {}, isSkinned = false) {
  sourceRoot.userData = sourceRoot.userData || {};
  sourceRoot.userData.__normCache = sourceRoot.userData.__normCache || new Map();
  const cacheKey = `${isSkinned ? 1 : 0}|${fit.targetWidth || 0}|${fit.targetHeight || 0}|${fit.targetDepth || 0}|${fit.exactStretch ? 1 : 0}|${fit.alignLongAxis || ''}|${fit.centerY ? 1 : 0}`;
  const cached = sourceRoot.userData.__normCache.get(cacheKey);
  if (cached) return cached;

  const probe = isSkinned ? SkeletonUtils.clone(sourceRoot) : sourceRoot.clone(true);
  probe.updateMatrixWorld(true);

  let rotY = 0;
  if (!isSkinned && (fit.alignLongAxis === 'x' || fit.alignLongAxis === 'z')) {
    const preBox = new THREE.Box3().setFromObject(probe);
    const preSize = new THREE.Vector3();
    preBox.getSize(preSize);
    if (fit.alignLongAxis === 'z' && preSize.x > preSize.z * 1.12) {
      rotY = Math.PI / 2;
      probe.rotation.y += rotY;
      probe.updateMatrixWorld(true);
    } else if (fit.alignLongAxis === 'x' && preSize.z > preSize.x * 1.12) {
      rotY = Math.PI / 2;
      probe.rotation.y += rotY;
      probe.updateMatrixWorld(true);
    }
  }

  const box = new THREE.Box3().setFromObject(probe);
  const size = new THREE.Vector3();
  box.getSize(size);

  const sx = Math.max(size.x, 0.0001);
  const sy = Math.max(size.y, 0.0001);
  const sz = Math.max(size.z, 0.0001);

  let scaleX = 1;
  let scaleY = 1;
  let scaleZ = 1;

  if (fit.exactStretch && fit.targetWidth && fit.targetHeight && fit.targetDepth) {
    scaleX = fit.targetWidth / sx;
    scaleY = fit.targetHeight / sy;
    scaleZ = fit.targetDepth / sz;
  } else {
    let uniform = 1;
    if (fit.targetHeight) uniform = fit.targetHeight / sy;
    else if (fit.targetWidth) uniform = fit.targetWidth / sx;
    else if (fit.targetDepth) uniform = fit.targetDepth / sz;
    scaleX = scaleY = scaleZ = uniform;
  }

  probe.scale.set(scaleX, scaleY, scaleZ);
  probe.updateMatrixWorld(true);

  const finalBox = new THREE.Box3().setFromObject(probe);
  const finalCenter = new THREE.Vector3();
  finalBox.getCenter(finalCenter);

  const result = {
    rotY,
    scaleX,
    scaleY,
    scaleZ,
    offsetX: -finalCenter.x,
    offsetY: fit.centerY ? -finalCenter.y : -finalBox.min.y,
    offsetZ: -finalCenter.z
  };
  sourceRoot.userData.__normCache.set(cacheKey, result);
  return result;
}

/**
 * Normalizes a loaded Meshy GLB scene so it sits cleanly at Y=0 (or centered Y),
 * horizontally centered at X=0, Z=0, and scaled to exact target real-world dimensions.
 */
export function normalizeGLBToFit(sourceRoot, fit = {}, options = {}) {
  const wrapper = new THREE.Group();
  const norm = computeTemplateNormTransform(sourceRoot, fit, Boolean(options.isSkinned));
  const clone = options.isSkinned ? SkeletonUtils.clone(sourceRoot) : sourceRoot.clone(true);

  const allowCast = PERF_PROFILE.useShadows && options.castShadow !== false;
  const allowReceive = PERF_PROFILE.useShadows && options.receiveShadow !== false;

  clone.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = allowCast;
      child.receiveShadow = allowReceive;
      child.frustumCulled = !options.isSkinned; // Prevent rigged meshes popping during animation
    }
  });

  if (norm.rotY) clone.rotation.y += norm.rotY;
  clone.scale.set(norm.scaleX, norm.scaleY, norm.scaleZ);
  clone.position.x += norm.offsetX;
  clone.position.y += norm.offsetY;
  clone.position.z += norm.offsetZ;

  const yaw = options.yawOffset ?? fit.yawOffset ?? 0;
  if (yaw) {
    const pivot = new THREE.Group();
    pivot.rotation.y = yaw;
    pivot.add(clone);
    wrapper.add(pivot);
  } else {
    wrapper.add(clone);
  }

  wrapper.userData.meshyNormalized = true;
  wrapper.userData.visualRoot = clone;
  if (options.meshyKey) {
    wrapper.userData.meshyAsset = options.meshyKey;
    wrapper.userData.meshyTexturesDir = meshyTexturesLink(options.meshyKey);
  }
  return wrapper;
}

/**
 * Batches ALL static decorative shelf items across all 10 aisles into at most
 * 6 GPU THREE.InstancedMesh draw calls (1 per itemType instead of up to 80 draw calls!).
 */
export function buildInstancedDecorativeItems(aisleBays, itemPool) {
  const group = new THREE.Group();
  group.name = 'InstancedDecorativeItems';
  if (!aisleBays || !itemPool || !itemPool.templates) return group;

  const placementsByType = new Map();
  for (const bay of aisleBays) {
    if (!bay || !bay.decoPlacements) continue;
    bay.group.updateMatrixWorld(true);
    for (const p of bay.decoPlacements) {
      if (!placementsByType.has(p.itemType)) placementsByType.set(p.itemType, []);
      placementsByType.get(p.itemType).push({
        bayGroup: bay.group,
        pos: p.pos,
        rotY: p.rotY
      });
    }
  }

  const dummy = new THREE.Object3D();
  const childWorldMat = new THREE.Matrix4();
  const finalMat = new THREE.Matrix4();

  for (const [itemType, list] of placementsByType.entries()) {
    const meta = ITEM_META[itemType];
    if (!meta) continue;
    const tpl = itemPool.templates.get(meta.glbKey);
    if (!tpl || !tpl.scene) continue;

    // Extract normalized local mesh transform once from a single normalized prototype
    const proto = normalizeGLBToFit(tpl.scene, tpl.fit, {
      isSkinned: false,
      castShadow: false,
      receiveShadow: false,
      meshyKey: meta.glbKey
    });
    proto.updateMatrixWorld(true);

    const meshParts = [];
    proto.traverse((c) => {
      if (c.isMesh && c.geometry && c.material) {
        meshParts.push({
          geometry: c.geometry,
          material: c.material,
          localMatrix: c.matrixWorld.clone()
        });
      }
    });

    for (const part of meshParts) {
      const inst = new THREE.InstancedMesh(part.geometry, part.material, list.length);
      inst.castShadow = false;
      inst.receiveShadow = false;
      inst.frustumCulled = true;
      inst.raycast = () => {}; // Decorative shelf props never need CPU raycast!

      for (let i = 0; i < list.length; i++) {
        const pl = list[i];
        dummy.position.copy(pl.pos);
        dummy.rotation.set(0, pl.rotY || 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        childWorldMat.multiplyMatrices(pl.bayGroup.matrixWorld, dummy.matrix);
        finalMat.multiplyMatrices(childWorldMat, part.localMatrix);
        inst.setMatrixAt(i, finalMat);
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      group.add(inst);
    }
  }

  return group;
}

/**
 * Prepares a Meshy AnimationClip for clean in-place playback:
 * Locks horizontal (X, Z) root motion on Hips.position to its initial value
 * while preserving natural vertical bounce (Y) and all skeletal bone rotations!
 */
export function prepareInPlaceAnimationClip(rawClip, clipName) {
  const clip = rawClip.clone();
  clip.name = clipName;

  for (let i = 0; i < clip.tracks.length; i++) {
    const track = clip.tracks[i];
    if (/Hips\.position$/i.test(track.name) && track.values && track.values.length >= 3) {
      const x0 = track.values[0];
      const z0 = track.values[2];
      const vals = new Float32Array(track.values.length);
      for (let k = 0; k < track.values.length; k += 3) {
        vals[k] = x0;
        vals[k + 1] = track.values[k + 1];
        vals[k + 2] = z0;
      }
      track.values = vals;
    }
  }
  return clip;
}

// ---------------------------------------------------------------------------
// Industry-Standard Non-Repeating Animation Controller (Meshy Skeletal Mixer)
// ---------------------------------------------------------------------------

export class NonRepeatingAnimationController {
  constructor(characterRoot, clipMap, playlists, characterId) {
    this.root = characterRoot;
    this.characterId = characterId;
    this.mixer = new THREE.AnimationMixer(characterRoot);
    this.clipMap = clipMap || {};
    this.playlists = playlists || {};
    this.actions = new Map();

    for (const [name, clip] of Object.entries(this.clipMap)) {
      const action = this.mixer.clipAction(clip);
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = true;
      this.actions.set(name, action);
    }

    this.currentMode = 'idle';
    this.currentClipName = null;
    this.currentAction = null;
    this.lastClipPerMode = new Map();
    this.shuffleBagPerMode = new Map();
    this.clipTimeRemaining = 0;
    this.playedHistory = [];
    this.fadeDuration = 0.34;

    this.mixer.addEventListener('finished', (ev) => {
      if (ev && ev.action && ev.action === this.currentAction) {
        this._advanceToNextNonRepeatingClip();
      }
    });
  }

  _getPlaylistForMode(mode) {
    const list = this.playlists[mode];
    if (list && list.length > 0) {
      const available = list.filter((k) => this.actions.has(k));
      if (available.length > 0) return available;
    }
    return Array.from(this.actions.keys());
  }

  _drawNextClipName(mode) {
    const candidates = this._getPlaylistForMode(mode);
    if (candidates.length === 0) return null;
    if (candidates.length === 1) return candidates[0];

    const disallow = this.currentClipName || this.lastClipPerMode.get(mode);

    let bag = this.shuffleBagPerMode.get(mode);
    if (!bag || bag.length === 0) {
      bag = [...candidates];
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = bag[i];
        bag[i] = bag[j];
        bag[j] = tmp;
      }
      this.shuffleBagPerMode.set(mode, bag);
    }

    // Strictly guarantee ZERO back-to-back clip repeats!
    if (disallow && bag[bag.length - 1] === disallow) {
      const altIdx = bag.findIndex((c) => c !== disallow);
      if (altIdx !== -1) {
        const tmp = bag[bag.length - 1];
        bag[bag.length - 1] = bag[altIdx];
        bag[altIdx] = tmp;
      } else {
        const fresh = candidates.filter((c) => c !== disallow);
        const picked = fresh[Math.floor(Math.random() * fresh.length)];
        this.lastClipPerMode.set(mode, picked);
        return picked;
      }
    }

    const chosen = bag.pop();
    this.lastClipPerMode.set(mode, chosen);
    return chosen;
  }

  setMode(mode, { forceSwitch = false, timeScale = null } = {}) {
    if (!forceSwitch && this.currentMode === mode && this.currentAction && this.currentAction.isRunning()) {
      return;
    }
    this.currentMode = mode;
    this._advanceToNextNonRepeatingClip(timeScale);
  }

  _advanceToNextNonRepeatingClip(forcedScale = null) {
    const nextName = this._drawNextClipName(this.currentMode);
    if (!nextName) return;
    const nextAction = this.actions.get(nextName);
    if (!nextAction) return;

    const speed = forcedScale !== null
      ? forcedScale
      : (this.currentMode === 'locomotion' ? (0.95 + Math.random() * 0.14) : (0.92 + Math.random() * 0.15));

    const prevAction = this.currentAction;
    const clipDuration = nextAction.getClip().duration || 1.8;

    nextAction.reset();
    nextAction.enabled = true;
    nextAction.setEffectiveWeight(1);
    nextAction.setEffectiveTimeScale(speed);
    nextAction.setLoop(THREE.LoopOnce, 1);
    nextAction.clampWhenFinished = true;

    if (prevAction && prevAction !== nextAction) {
      prevAction.crossFadeTo(nextAction, Math.min(this.fadeDuration, clipDuration * 0.35), true);
      nextAction.play();
    } else if (prevAction === nextAction) {
      nextAction.fadeIn(0.18).play();
    } else {
      nextAction.fadeIn(0.22).play();
    }

    this.currentAction = nextAction;
    this.currentClipName = nextName;
    this.clipTimeRemaining = clipDuration / Math.max(0.25, speed);
    this.playedHistory.push(nextName);
    if (this.playedHistory.length > 24) this.playedHistory.shift();
  }

  resetForSpawn(initialMode = 'idle') {
    this.mixer.stopAllAction();
    this.currentAction = null;
    this.currentClipName = null;
    this.currentMode = initialMode;
    this._advanceToNextNonRepeatingClip();
  }

  update(dt) {
    if (!dt || dt <= 0) return;
    this.mixer.update(dt);
    // Proactive smooth cross-fade before end-frame so characters never freeze between clips
    if (this.currentAction && this.clipTimeRemaining > 0) {
      this.clipTimeRemaining -= dt;
      if (this.clipTimeRemaining <= 0.24) {
        this._advanceToNextNonRepeatingClip();
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Dynamic Canvas Texture Helpers (Signs, Floors, Marquee, POS Screen, Name Tags)
// ---------------------------------------------------------------------------

export function createStoreFloorTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const g = c.getContext('2d');

  g.fillStyle = '#eceff3';
  g.fillRect(0, 0, 512, 512);

  const step = 128;
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      g.fillStyle = (x + y) % 2 === 0 ? '#f3f5f8' : '#e8ecf1';
      g.fillRect(x * step + 2, y * step + 2, step - 4, step - 4);
      for (let s = 0; s < 14; s++) {
        const sx = x * step + 8 + Math.random() * (step - 16);
        const sy = y * step + 8 + Math.random() * (step - 16);
        g.fillStyle = s % 4 === 0 ? 'rgba(0, 113, 206, 0.05)' : 'rgba(100, 116, 139, 0.08)';
        g.fillRect(sx, sy, 3, 3);
      }
    }
  }

  g.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  g.lineWidth = 3;
  for (let i = 0; i <= 4; i++) {
    g.beginPath();
    g.moveTo(i * step, 0);
    g.lineTo(i * step, 512);
    g.stroke();
    g.beginPath();
    g.moveTo(0, i * step);
    g.lineTo(512, i * step);
    g.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 12);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createAsphaltTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const g = c.getContext('2d');

  g.fillStyle = '#333b47';
  g.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 38 + Math.floor(Math.random() * 38);
    g.fillStyle = `rgb(${v},${v + 3},${v + 8})`;
    g.fillRect(x, y, 2.5, 2.5);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createConveyorTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');

  g.fillStyle = '#1e293b';
  g.fillRect(0, 0, 256, 256);

  g.fillStyle = '#334155';
  for (let y = 0; y < 256; y += 32) {
    g.fillRect(0, y, 256, 10);
  }
  g.fillStyle = 'rgba(255, 194, 32, 0.35)';
  g.fillRect(10, 0, 8, 256);
  g.fillRect(238, 0, 8, 256);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function drawWalmartSpark(g, cx, cy, r, color = '#ffc220') {
  g.save();
  g.translate(cx, cy);
  g.fillStyle = color;
  for (let i = 0; i < 6; i++) {
    g.save();
    g.rotate((i * Math.PI) / 3);
    g.beginPath();
    g.roundRect(-r * 0.14, -r, r * 0.28, r * 0.56, r * 0.14);
    g.fill();
    g.restore();
  }
  g.restore();
}

export function createWalmartSignTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const g = c.getContext('2d');

  g.fillStyle = '#0071ce';
  g.fillRect(0, 0, 1024, 256);

  g.strokeStyle = '#ffc220';
  g.lineWidth = 10;
  g.strokeRect(10, 10, 1004, 236);

  g.fillStyle = '#ffffff';
  g.font = '900 132px "Segoe UI Rounded", "Segoe UI", system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('Walmart', 415, 134);

  drawWalmartSpark(g, 825, 128, 76, '#ffc220');

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSignTexture(title, subtitle = '', bgHex = '#0071ce', textHex = '#ffffff', accentHex = '#ffc220') {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 256;
  const g = c.getContext('2d');

  g.fillStyle = bgHex;
  g.fillRect(0, 0, 768, 256);

  g.strokeStyle = accentHex;
  g.lineWidth = 12;
  g.strokeRect(10, 10, 748, 236);

  g.fillStyle = textHex;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '900 72px "Segoe UI Rounded", "Segoe UI", system-ui, sans-serif';
  g.fillText(title, 384, subtitle ? 98 : 132);

  if (subtitle) {
    g.font = '800 44px "Segoe UI Rounded", "Segoe UI", system-ui, sans-serif';
    g.fillStyle = accentHex;
    g.fillText(subtitle, 384, 184);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createNameBadgeTexture() {
  const c = document.createElement('canvas');
  c.width = 640;
  c.height = 400;
  const g = c.getContext('2d');

  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, 640, 400);

  g.fillStyle = '#0071ce';
  g.fillRect(0, 0, 640, 154);

  g.fillStyle = '#ffc220';
  g.fillRect(0, 358, 640, 42);

  drawWalmartSpark(g, 84, 78, 44, '#ffc220');

  g.fillStyle = '#ffffff';
  g.textAlign = 'center';
  g.font = '900 66px "Segoe UI", system-ui, sans-serif';
  g.fillText('HELLO', 360, 76);
  g.font = '700 34px "Segoe UI", system-ui, sans-serif';
  g.fillText('my name is', 360, 128);

  g.fillStyle = '#0f172a';
  g.font = '900 132px "Comic Sans MS", "Chalkboard SE", "Segoe UI Rounded", cursive, sans-serif';
  g.fillText('Addy', 320, 282);

  g.strokeStyle = '#004f9a';
  g.lineWidth = 14;
  g.strokeRect(7, 7, 626, 386);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function updateNameTagSprite(sprite, name, bgHex = '#ffc220', textHex = '#0f172a') {
  if (!sprite || !sprite.material) return;
  let canvas = sprite.userData && sprite.userData._canvas;
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 160;
    sprite.userData = sprite.userData || {};
    sprite.userData._canvas = canvas;
  }
  const g = canvas.getContext('2d');
  g.clearRect(0, 0, 512, 160);
  g.fillStyle = bgHex;
  g.beginPath();
  g.roundRect(14, 18, 484, 124, 48);
  g.fill();
  g.strokeStyle = '#ffffff';
  g.lineWidth = 10;
  g.stroke();

  g.fillStyle = textHex;
  const fontSize = name.length > 14 ? 44 : (name.length > 10 ? 54 : 68);
  g.font = `900 ${fontSize}px "Segoe UI Rounded", "Segoe UI", system-ui, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(name, 256, 82, 444);

  if (sprite.material.map && sprite.material.map.image === canvas) {
    sprite.material.map.needsUpdate = true;
  } else {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    sprite.material.map = tex;
    sprite.material.needsUpdate = true;
  }
}

export function createNameTagSprite(name, bgHex = '#ffc220', textHex = '#0f172a') {
  const mat = new THREE.SpriteMaterial({ transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.15, 0.36, 1);
  updateNameTagSprite(sprite, name, bgHex, textHex);
  return sprite;
}

// ---------------------------------------------------------------------------
// Walmart Parking Lot + Store Architecture + Meshy Environment Pool Assets
// ---------------------------------------------------------------------------

function makeSurfaceMat(opts) {
  if (PERF_PROFILE.isMobile) {
    const lambertOpts = {};
    if (opts.color !== undefined) lambertOpts.color = opts.color;
    if (opts.map !== undefined) lambertOpts.map = opts.map;
    if (opts.emissive !== undefined) lambertOpts.emissive = opts.emissive;
    if (opts.emissiveIntensity !== undefined) lambertOpts.emissiveIntensity = opts.emissiveIntensity;
    if (opts.transparent !== undefined) lambertOpts.transparent = opts.transparent;
    if (opts.opacity !== undefined) lambertOpts.opacity = opts.opacity;
    if (opts.side !== undefined) lambertOpts.side = opts.side;
    return new THREE.MeshLambertMaterial(lambertOpts);
  }
  return new THREE.MeshStandardMaterial(opts);
}

export function createWalmartEnvironment(envPool) {
  const group = new THREE.Group();
  const exteriorGroup = new THREE.Group();
  exteriorGroup.name = 'ExteriorParkingZone';
  group.add(exteriorGroup);

  // ---- Dynamic Sky Dome, Sun, Moon & Stars ----
  const skyGroup = new THREE.Group();
  const sunMesh = new THREE.Mesh(
    new THREE.SphereGeometry(2.6, 14, 12),
    new THREE.MeshBasicMaterial({ color: 0xfff3a1 })
  );
  sunMesh.position.set(18, 28, 36);
  skyGroup.add(sunMesh);

  const moonMesh = new THREE.Mesh(
    new THREE.SphereGeometry(2.0, 14, 12),
    new THREE.MeshBasicMaterial({ color: 0xe2e8f0 })
  );
  moonMesh.position.set(-18, -10, 36);
  skyGroup.add(moonMesh);

  const cloudGroup = new THREE.Group();
  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 });
  const cloudGeoSmall = new THREE.SphereGeometry(1.9, 10, 8);
  const cloudGeoMid = new THREE.SphereGeometry(2.6, 10, 8);
  const cloudCount = PERF_PROFILE.isMobile ? 5 : 8;
  for (let i = 0; i < cloudCount; i++) {
    const cloud = new THREE.Group();
    const cx = -32 + i * (64 / cloudCount) + (i % 2) * 3;
    const cy = 17 + (i % 3) * 3.5;
    const cz = 26 + (i % 4) * 7;
    for (let p = 0; p < 3; p++) {
      const puff = new THREE.Mesh(p === 1 ? cloudGeoMid : cloudGeoSmall, cloudMat);
      puff.position.set((p - 1) * 1.8, p === 1 ? 0.5 : 0, 0);
      puff.scale.set(1.2, 0.7, 0.9);
      cloud.add(puff);
    }
    cloud.position.set(cx, cy, cz);
    cloudGroup.add(cloud);
  }
  skyGroup.add(cloudGroup);

  const starGeo = new THREE.BufferGeometry();
  const starPts = [];
  const starCount = PERF_PROFILE.isMobile ? 90 : 180;
  for (let i = 0; i < starCount; i++) {
    const sx = (Math.random() - 0.5) * 90;
    const sy = 12 + Math.random() * 28;
    const sz = 18 + Math.random() * 40;
    starPts.push(sx, sy, sz);
  }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPts, 3));
  const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.35, transparent: true, opacity: 0 });
  const stars = new THREE.Points(starGeo, starMat);
  skyGroup.add(stars);
  exteriorGroup.add(skyGroup);

  // ---- Walmart Interior Floor (x: -19..19, z: -18..12) ----
  const floorTex = createStoreFloorTexture();
  const interiorFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(38, 30),
    makeSurfaceMat({ map: floorTex, roughness: 0.32, metalness: 0.05 })
  );
  interiorFloor.rotation.x = -Math.PI / 2;
  interiorFloor.position.set(0, 0, -3);
  interiorFloor.receiveShadow = PERF_PROFILE.useShadows;
  interiorFloor.userData = { isFloor: true };
  group.add(interiorFloor);

  // Action Alley blue guide strips
  const alleyStripMat = makeSurfaceMat({ color: 0x0071ce, roughness: 0.4 });
  const alleyStripGeo = new THREE.PlaneGeometry(0.14, 24);
  [-2.6, 2.6].forEach((sx) => {
    const strip = new THREE.Mesh(alleyStripGeo, alleyStripMat);
    strip.rotation.x = -Math.PI / 2;
    strip.position.set(sx, 0.004, -4);
    group.add(strip);
  });

  // ---- Outside Parking Lot Asphalt (x: -36..36, z: 12..40) ----
  const asphaltTex = createAsphaltTexture();
  const parkingLot = new THREE.Mesh(
    new THREE.PlaneGeometry(72, 30),
    makeSurfaceMat({ map: asphaltTex, roughness: 0.92, metalness: 0.02 })
  );
  parkingLot.rotation.x = -Math.PI / 2;
  parkingLot.position.set(0, -0.01, 27);
  parkingLot.receiveShadow = PERF_PROFILE.useShadows;
  parkingLot.userData = { isFloor: true };
  group.add(parkingLot);

  // Concrete Sidewalk Apron right outside front doors (z: 12..15.2)
  const sidewalk = new THREE.Mesh(
    new THREE.BoxGeometry(40, 0.08, 3.2),
    makeSurfaceMat({ color: 0xdbe2ea, roughness: 0.78 })
  );
  sidewalk.position.set(0, 0.02, 13.6);
  sidewalk.receiveShadow = PERF_PROFILE.useShadows;
  sidewalk.userData = { isFloor: true };
  group.add(sidewalk);

  const curb = new THREE.Mesh(
    new THREE.BoxGeometry(40, 0.1, 0.24),
    makeSurfaceMat({ color: 0xfacc15, roughness: 0.65 })
  );
  curb.position.set(0, 0.03, 15.16);
  exteriorGroup.add(curb);

  // White Zebra Crosswalk straight to Walmart front doors
  const stripeMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const crosswalkGeo = new THREE.PlaneGeometry(0.42, 3.8);
  for (let i = 0; i < 6; i++) {
    const zStripe = new THREE.Mesh(crosswalkGeo, stripeMat);
    zStripe.rotation.x = -Math.PI / 2;
    zStripe.position.set(-2.2 + i * 0.88, 0.015, 17.5);
    exteriorGroup.add(zStripe);
  }

  // Painted Parking Stall Lines
  const stallLineGeo = new THREE.PlaneGeometry(0.14, 4.8);
  for (let row = 0; row < 2; row++) {
    const rz = row === 0 ? 22.8 : 30.2;
    for (let s = -16; s <= 16; s += 3.4) {
      if (Math.abs(s) < 3.5) continue;
      const line = new THREE.Mesh(stallLineGeo, stripeMat);
      line.rotation.x = -Math.PI / 2;
      line.position.set(s, 0.012, rz);
      exteriorGroup.add(line);
    }
  }

  // Blue & Yellow Safety Bollards flanking entrance
  const bollardGeo = new THREE.CylinderGeometry(0.11, 0.11, 1.0, 10);
  const bollardCapGeo = new THREE.SphereGeometry(0.115, 10, 8);
  const bollardMat = makeSurfaceMat({ color: 0x0071ce, roughness: 0.35 });
  const bollardCapMat = makeSurfaceMat({ color: 0xffc220, roughness: 0.3 });
  [-3.8, -2.5, 2.5, 3.8, -7.2, 7.2].forEach((bx) => {
    const b = new THREE.Mesh(bollardGeo, bollardMat);
    b.position.set(bx, 0.52, 14.85);
    b.castShadow = PERF_PROFILE.useShadows;
    exteriorGroup.add(b);
    const cap = new THREE.Mesh(bollardCapGeo, bollardCapMat);
    cap.position.set(bx, 1.02, 14.85);
    exteriorGroup.add(cap);
  });

  // ---- Parked Meshy GLB Cars from Environment Pool (Adaptive count per device tier!) ----
  const parkedCars = [];
  const allCarConfigs = [
    { x: 7.4, z: 22.8, rot: Math.PI, key: 'addy_parked_car', isAddy: true },
    { x: -7.4, z: 22.8, rot: Math.PI, key: 'addy_car_suv', isAddy: false },
    { x: -10.8, z: 22.8, rot: Math.PI, key: 'addy_parked_car', isAddy: false },
    { x: 10.8, z: 22.8, rot: Math.PI, key: 'addy_car_suv', isAddy: false },
    { x: 14.2, z: 22.8, rot: Math.PI, key: 'addy_parked_car', isAddy: false },
    { x: -14.2, z: 22.8, rot: Math.PI, key: 'addy_car_suv', isAddy: false },
    { x: -7.4, z: 30.2, rot: 0, key: 'addy_parked_car', isAddy: false },
    { x: 10.8, z: 30.2, rot: 0, key: 'addy_car_suv', isAddy: false }
  ];
  const carConfigs = allCarConfigs.slice(0, PERF_PROFILE.parkedCarCount);

  let addyCar = null;
  for (const cfg of carConfigs) {
    const carHolder = new THREE.Group();
    carHolder.position.set(cfg.x, 0, cfg.z);
    carHolder.rotation.y = cfg.rot;
    const glbCar = envPool.spawnEnvAsset(cfg.key, new THREE.Vector3(0, 0, 0), carHolder);
    if (PERF_PROFILE.useContactShadows) {
      carHolder.add(getContactShadowMesh(1.35, 2.35));
    }
    if (cfg.isAddy) {
      const tag = createNameTagSprite("Addy's Car", '#0071ce', '#ffc220');
      tag.position.set(0, 2.25, 0);
      tag.scale.set(1.5, 0.45, 1);
      carHolder.add(tag);
      addyCar = { group: carHolder, glb: glbCar };
    }
    exteriorGroup.add(carHolder);
    parkedCars.push({ group: carHolder, glb: glbCar });
  }

  // ---- Parking Lot Shopping Cart Corral with Meshy GLB Shopping Carts ----
  const corral = new THREE.Group();
  corral.position.set(-4.2, 0, 22.8);
  const railMat = makeSurfaceMat({ color: 0x0071ce, metalness: 0.4, roughness: 0.35 });
  const railGeo = new THREE.BoxGeometry(0.08, 0.08, 4.2);
  const corralPostGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.96, 8);
  [-0.85, 0.85].forEach((rx) => {
    const topRail = new THREE.Mesh(railGeo, railMat);
    topRail.position.set(rx, 0.95, 0);
    corral.add(topRail);
    [-1.9, 0, 1.9].forEach((pz) => {
      const post = new THREE.Mesh(corralPostGeo, railMat);
      post.position.set(rx, 0.48, pz);
      corral.add(post);
    });
  });
  const corralSign = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 0.55, 0.08),
    new THREE.MeshBasicMaterial({ map: createSignTexture('CARTS', '', '#0071ce', '#ffffff', '#ffc220') })
  );
  corralSign.position.set(0, 1.45, -2.0);
  corral.add(corralSign);
  const cartCorralCount = PERF_PROFILE.isMobile ? 2 : 3;
  for (let c = 0; c < cartCorralCount; c++) {
    envPool.spawnEnvAsset('addy_shopping_cart', new THREE.Vector3(0, 0, -1.15 + c * 0.95), corral);
  }
  exteriorGroup.add(corral);

  // ---- Parking Lot Meshy GLB Streetlamps (glow warmly at night!) ----
  const streetLampBulbs = [];
  const streetLampLights = [];
  const lampBulbGeo = new THREE.SphereGeometry(0.18, 8, 6);
  const lampCoords = PERF_PROFILE.isMobile
    ? [[-12, 18.5], [12, 18.5]]
    : [[-12, 18.5], [12, 18.5], [-12, 27.5], [12, 27.5]];
  lampCoords.forEach(([lx, lz]) => {
    envPool.spawnEnvAsset('addy_streetlamp', new THREE.Vector3(lx, 0, lz), exteriorGroup);

    const bulbMat = makeSurfaceMat({
      color: 0xfef08a,
      emissive: 0xfef08a,
      emissiveIntensity: 0.15
    });
    const glowCap = new THREE.Mesh(lampBulbGeo, bulbMat);
    glowCap.position.set(lx, 6.45, lz);
    exteriorGroup.add(glowCap);
    streetLampBulbs.push(bulbMat);

    // Only spawn dynamic PointLights on Desktop (emissive glow works everywhere at 0 shader cost!)
    if (!PERF_PROFILE.isTouchPerf && lz < 22) {
      const pl = new THREE.PointLight(0xfff1c1, 0.0, 22);
      pl.position.set(lx, 6.2, lz);
      exteriorGroup.add(pl);
      streetLampLights.push(pl);
    }
  });

  // ---- Meshy GLB Curbside Trees from Environment Pool ----
  const treeCoords = PERF_PROFILE.isMobile
    ? [[-18.5, 16.5], [18.5, 16.5]]
    : [[-18.5, 16.5], [18.5, 16.5], [-20, 26], [20, 26]];
  treeCoords.forEach(([tx, tz], idx) => {
    const tree = envPool.spawnEnvAsset('addy_tree', new THREE.Vector3(tx, 0, tz), exteriorGroup);
    if (tree) {
      tree.rotation.y = idx * 1.4;
    }
  });

  // ---- Walmart Building Walls & Ceiling ----
  const wallMat = makeSurfaceMat({ color: 0xf1f5f9, roughness: 0.7 });
  const blueBandMat = makeSurfaceMat({ color: 0x0071ce, roughness: 0.45 });
  const yellowBandMat = makeSurfaceMat({ color: 0xffc220, roughness: 0.35 });

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(38, 6.4, 0.5), wallMat);
  backWall.position.set(0, 3.2, -18);
  group.add(backWall);

  const backStripe = new THREE.Mesh(new THREE.BoxGeometry(37.6, 0.85, 0.12), blueBandMat);
  backStripe.position.set(0, 5.4, -17.7);
  group.add(backStripe);
  const backYellow = new THREE.Mesh(new THREE.BoxGeometry(37.6, 0.16, 0.14), yellowBandMat);
  backYellow.position.set(0, 4.92, -17.68);
  group.add(backYellow);

  const sideWallGeo = new THREE.BoxGeometry(0.5, 6.4, 30.4);
  const sideStripeGeo = new THREE.BoxGeometry(0.12, 0.75, 29.8);
  [-19, 19].forEach((wx) => {
    const sideWall = new THREE.Mesh(sideWallGeo, wallMat);
    sideWall.position.set(wx, 3.2, -3);
    group.add(sideWall);

    const stripe = new THREE.Mesh(sideStripeGeo, blueBandMat);
    stripe.position.set(wx > 0 ? wx - 0.28 : wx + 0.28, 5.4, -3);
    group.add(stripe);
  });

  const ceiling = new THREE.Mesh(
    new THREE.PlaneGeometry(38, 30),
    makeSurfaceMat({ color: 0xe2e8f0, roughness: 0.9 })
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, 6.3, -3);
  group.add(ceiling);

  const ledMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const ledGeo = new THREE.BoxGeometry(3.2, 0.1, 0.36);
  const ledInst = new THREE.InstancedMesh(ledGeo, ledMat, 20);
  const ledDummy = new THREE.Object3D();
  let ledIdx = 0;
  for (let lz = -15; lz <= 9; lz += 6) {
    for (let lx = -12; lx <= 12; lx += 8) {
      ledDummy.position.set(lx, 6.18, lz);
      ledDummy.updateMatrix();
      ledInst.setMatrixAt(ledIdx++, ledDummy.matrix);
    }
  }
  ledInst.instanceMatrix.needsUpdate = true;
  ledInst.raycast = () => {};
  group.add(ledInst);

  // ---- Front Storefront Wall (z = 12) with Big Glass Windows & Sliding Entrance Doors ----
  const frontGlassMat = makeSurfaceMat({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.3,
    roughness: 0.14,
    metalness: 0.12
  });

  const facadeTop = new THREE.Mesh(new THREE.BoxGeometry(38.6, 3.2, 0.7), blueBandMat);
  facadeTop.position.set(0, 5.3, 12.1);
  group.add(facadeTop);

  const facadeAccent = new THREE.Mesh(new THREE.BoxGeometry(38.8, 0.28, 0.78), yellowBandMat);
  facadeAccent.position.set(0, 3.72, 12.14);
  group.add(facadeAccent);

  const walmartSign = new THREE.Mesh(
    new THREE.BoxGeometry(11.8, 2.45, 0.24),
    new THREE.MeshBasicMaterial({ map: createWalmartSignTexture() })
  );
  walmartSign.position.set(0, 5.45, 12.55);
  group.add(walmartSign);

  const marqueeCanvas = document.createElement('canvas');
  marqueeCanvas.width = 768;
  marqueeCanvas.height = 160;
  const marqueeCtx = marqueeCanvas.getContext('2d');
  const marqueeTex = new THREE.CanvasTexture(marqueeCanvas);
  marqueeTex.colorSpace = THREE.SRGBColorSpace;
  const marqueeMesh = new THREE.Mesh(
    new THREE.BoxGeometry(4.8, 0.88, 0.14),
    new THREE.MeshBasicMaterial({ map: marqueeTex })
  );
  marqueeMesh.position.set(0, 3.18, 12.48);
  group.add(marqueeMesh);

  function updateStoreMarquee(text, bgHex = '#15803d', accentHex = '#fef08a') {
    marqueeCtx.fillStyle = bgHex;
    marqueeCtx.fillRect(0, 0, 768, 160);
    marqueeCtx.strokeStyle = accentHex;
    marqueeCtx.lineWidth = 10;
    marqueeCtx.strokeRect(8, 8, 752, 144);
    marqueeCtx.fillStyle = '#ffffff';
    marqueeCtx.font = '900 46px "Segoe UI Rounded", "Segoe UI", system-ui, sans-serif';
    marqueeCtx.textAlign = 'center';
    marqueeCtx.textBaseline = 'middle';
    marqueeCtx.fillText(text, 384, 84, 700);
    marqueeTex.needsUpdate = true;
  }
  updateStoreMarquee('OPEN 11:30 AM • WELCOME!', '#15803d', '#fef08a');

  const kickGeo = new THREE.BoxGeometry(17.0, 0.9, 0.35);
  const frontGlassGeo = new THREE.BoxGeometry(17.0, 2.75, 0.14);
  [-10.5, 10.5].forEach((fx) => {
    const kick = new THREE.Mesh(kickGeo, wallMat);
    kick.position.set(fx, 0.45, 12);
    group.add(kick);

    const glass = new THREE.Mesh(frontGlassGeo, frontGlassMat);
    glass.position.set(fx, 2.28, 12);
    group.add(glass);
  });

  const frameMat = makeSurfaceMat({ color: 0x1e293b, metalness: 0.65, roughness: 0.3 });
  const postGeo = new THREE.BoxGeometry(0.18, 3.65, 0.36);
  [-2.05, 2.05].forEach((dx) => {
    const post = new THREE.Mesh(postGeo, frameMat);
    post.position.set(dx, 1.82, 12);
    group.add(post);
  });

  const doorGlassMat = makeSurfaceMat({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.38,
    roughness: 0.12,
    metalness: 0.12
  });
  const doorPaneGeo = new THREE.BoxGeometry(1.92, 3.2, 0.08);
  const doorTopGeo = new THREE.BoxGeometry(1.96, 0.12, 0.12);
  const doorBotGeo = new THREE.BoxGeometry(1.96, 0.22, 0.12);
  const doorStripeGeo = new THREE.BoxGeometry(1.88, 0.1, 0.1);
  function buildSlidingDoor(xPos) {
    const dGroup = new THREE.Group();
    const pane = new THREE.Mesh(doorPaneGeo, doorGlassMat);
    pane.position.y = 1.65;
    dGroup.add(pane);
    const frameTop = new THREE.Mesh(doorTopGeo, frameMat);
    frameTop.position.y = 3.22;
    dGroup.add(frameTop);
    const frameBot = new THREE.Mesh(doorBotGeo, frameMat);
    frameBot.position.y = 0.11;
    dGroup.add(frameBot);
    const yellowStripe = new THREE.Mesh(doorStripeGeo, yellowBandMat);
    yellowStripe.position.y = 1.25;
    dGroup.add(yellowStripe);
    dGroup.position.set(xPos, 0, 12);
    return dGroup;
  }
  const leftDoor = buildSlidingDoor(-0.98);
  const rightDoor = buildSlidingDoor(0.98);
  group.add(leftDoor, rightDoor);

  // Exterior Key Lock Panel
  const doorLockGroup = new THREE.Group();
  doorLockGroup.position.set(2.26, 1.35, 12.24);
  const lockPlate = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.56, 0.12),
    makeSurfaceMat({ color: 0xe2e8f0, metalness: 0.7, roughness: 0.25 })
  );
  doorLockGroup.add(lockPlate);

  const lockCylinder = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.085, 0.14, 14),
    makeSurfaceMat({ color: 0xfacc15, metalness: 0.8, roughness: 0.2 })
  );
  lockCylinder.rotation.x = Math.PI / 2;
  lockCylinder.position.z = 0.06;
  doorLockGroup.add(lockCylinder);

  const keySlot = new THREE.Mesh(
    new THREE.BoxGeometry(0.024, 0.09, 0.04),
    new THREE.MeshBasicMaterial({ color: 0x0f172a })
  );
  keySlot.position.z = 0.125;
  doorLockGroup.add(keySlot);

  const lockIndicatorMat = makeSurfaceMat({
    color: 0x22c55e,
    emissive: 0x22c55e,
    emissiveIntensity: 0.8
  });
  const lockIndicator = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), lockIndicatorMat);
  lockIndicator.position.set(0, 0.18, 0.08);
  doorLockGroup.add(lockIndicator);

  const lockRingMat = new THREE.MeshBasicMaterial({
    color: 0xffc220,
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide
  });
  const lockGlowRing = new THREE.Mesh(new THREE.RingGeometry(0.24, 0.38, 24), lockRingMat);
  lockGlowRing.position.z = 0.09;
  doorLockGroup.add(lockGlowRing);

  const doorLockHitBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.8, 0.9, 0.5),
    SHARED_HITBOX_MAT
  );
  doorLockHitBox.userData = { interactable: true, kind: 'door_lock' };
  doorLockGroup.add(doorLockHitBox);

  doorLockGroup.userData = { interactable: true, kind: 'door_lock' };
  group.add(doorLockGroup);

  const exitPadMat = new THREE.MeshBasicMaterial({
    color: 0xffc220,
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide
  });
  const exitPad = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.35, 28), exitPadMat);
  exitPad.rotation.x = -Math.PI / 2;
  exitPad.position.set(2.1, 0.07, 13.6);
  group.add(exitPad);

  return {
    group,
    exteriorGroup,
    floorMeshes: [interiorFloor, parkingLot, sidewalk],
    leftDoor,
    rightDoor,
    doorLockGroup,
    doorLockHitBox,
    lockCylinder,
    lockIndicatorMat,
    lockRingMat,
    exitPadMat,
    updateStoreMarquee,
    sunMesh,
    moonMesh,
    cloudGroup,
    starMat,
    streetLampBulbs,
    streetLampLights,
    addyCar,
    parkedCars
  };
}

// ---------------------------------------------------------------------------
// 3D Store Digital Wall Clock
// ---------------------------------------------------------------------------

export function createStoreWallClock() {
  const group = new THREE.Group();
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 256;
  const g = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;

  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 1.5, 0.22),
    new THREE.MeshStandardMaterial({ color: 0x004f9a, roughness: 0.4 })
  );
  group.add(frame);

  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(4.1, 1.24),
    new THREE.MeshBasicMaterial({ map: tex })
  );
  screen.position.z = 0.12;
  group.add(screen);

  function update(timeText, subText = 'WALMART • 11:30 AM – 11:46 AM', accentHex = '#ffc220') {
    g.fillStyle = '#07142b';
    g.fillRect(0, 0, 768, 256);
    g.strokeStyle = accentHex;
    g.lineWidth = 10;
    g.strokeRect(8, 8, 752, 240);

    g.fillStyle = accentHex;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '900 108px "Segoe UI", system-ui, sans-serif';
    g.fillText(timeText, 384, 108);

    g.fillStyle = '#e2e8f0';
    g.font = '800 34px "Segoe UI", system-ui, sans-serif';
    g.fillText(subText, 384, 204);
    tex.needsUpdate = true;
  }

  update('11:30 AM');
  return { group, update };
}

// ---------------------------------------------------------------------------
// 10 Numbered Walmart Aisles (Meshy GLB Gondola Bays + Hanging Aisle Signs)
// ---------------------------------------------------------------------------

// Shared geometries across all 10 Walmart aisles (zero duplicate BufferGeometries!)
let _aisleShared = null;
function getAisleSharedGeos() {
  if (_aisleShared) return _aisleShared;
  _aisleShared = {
    headerGeo: new THREE.BoxGeometry(4.82, 0.16, 0.24),
    hangSignGeo: new THREE.BoxGeometry(2.5, 0.84, 0.12),
    bannerGeo: new THREE.BoxGeometry(3.2, 0.68, 0.1),
    wireGeo: new THREE.CylinderGeometry(0.015, 0.015, 2.2, 6),
    wireMat: new THREE.MeshBasicMaterial({ color: 0x94a3b8 }),
    padGeo: new THREE.RingGeometry(0.14, 0.21, 18),
    dotGeo: new THREE.CircleGeometry(0.13, 14),
    slotHitGeo: new THREE.BoxGeometry(0.65, 0.5, 0.6),
    blockerGeo: new THREE.BoxGeometry(4.9, 2.45, 1.05)
  };
  return _aisleShared;
}

export function createWalmartAisleBay(config, envPool, itemPool) {
  const group = new THREE.Group();
  const xPos = config.side < 0 ? -8.6 : 8.6;
  group.position.set(xPos, 0, config.z);

  const shared = getAisleSharedGeos();

  // Spawn Meshy GLB Retail Gondola Shelving Unit from Environment Pool!
  envPool.spawnEnvAsset('addy_gondola_shelf', new THREE.Vector3(0, 0, 0), group);

  // Lightweight blocker box so floor-click raycasting never tests 16,592 gondola triangles!
  const blockerBox = new THREE.Mesh(shared.blockerGeo, SHARED_HITBOX_MAT);
  blockerBox.position.set(0, 1.22, 0);
  blockerBox.userData = { isBlocker: true };
  group.add(blockerBox);

  // Color accent header bar for aisle category identification
  const accentMat = makeSurfaceMat({ color: config.color, roughness: 0.4 });
  const header = new THREE.Mesh(shared.headerGeo, accentMat);
  header.position.y = 2.42;
  group.add(header);

  // Overhead Hanging Walmart Aisle Number Sign
  const signTex = createSignTexture(config.title, config.subtitle, '#0071ce', '#ffffff', '#ffc220');
  const signMat = new THREE.MeshBasicMaterial({ map: signTex });
  const hangSign = new THREE.Mesh(shared.hangSignGeo, signMat);
  hangSign.position.set(config.side < 0 ? 2.55 : -2.55, 3.65, 0);
  hangSign.rotation.y = config.side < 0 ? Math.PI / 2 : -Math.PI / 2;
  group.add(hangSign);

  const bayBanner = new THREE.Mesh(shared.bannerGeo, signMat);
  bayBanner.position.set(0, 2.92, 0);
  group.add(bayBanner);

  [-0.9, 0.9].forEach((wx) => {
    const w = new THREE.Mesh(shared.wireGeo, shared.wireMat);
    w.position.set(config.side < 0 ? 2.55 : -2.55, 5.05, wx);
    group.add(w);
  });

  // Record decorative item placements (batched later into 6 GPU InstancedMeshes via buildInstancedDecorativeItems!)
  const slots = [];
  const decoPlacements = [];
  const slotXPositions = [-1.65, -0.55, 0.55, 1.65];

  const decoTarget = PERF_PROFILE.decoItemsPerAisle;
  if (decoTarget <= 2) {
    // Mobile: 2 well-spaced front top-shelf items per aisle (20 total across 10 aisles, 6 GPU draw calls!)
    [0, 3].forEach((idx) => {
      const type = config.types[idx % config.types.length];
      decoPlacements.push({ itemType: type, pos: new THREE.Vector3(slotXPositions[idx], 1.84, 0.34), rotY: 0 });
    });
  } else if (decoTarget <= 4) {
    // Tablet: 4 front top-shelf items per aisle (40 total across 10 aisles, 6 GPU draw calls!)
    slotXPositions.forEach((sx, idx) => {
      const type = config.types[idx % config.types.length];
      decoPlacements.push({ itemType: type, pos: new THREE.Vector3(sx, 1.84, 0.34), rotY: 0 });
    });
  } else {
    // Desktop: full 8 decorative items per aisle (80 total across 10 aisles, STILL only 6 GPU draw calls!)
    slotXPositions.forEach((sx, idx) => {
      const type = config.types[idx % config.types.length];
      decoPlacements.push({ itemType: type, pos: new THREE.Vector3(sx, 1.84, 0.34), rotY: 0 });
      decoPlacements.push({ itemType: type, pos: new THREE.Vector3(sx, 1.32, -0.34), rotY: Math.PI });
    });
  }

  // 4 Interactive Restock Slots facing +Z towards the shopper aisle
  slotXPositions.forEach((sx, idx) => {
    const itemType = config.types[idx % config.types.length];
    const sy = idx % 2 === 0 ? 1.28 : 0.72;
    const sz = 0.36;

    const padMat = new THREE.MeshBasicMaterial({
      color: ITEM_META[itemType].colorHex,
      transparent: true,
      opacity: 0.32,
      side: THREE.DoubleSide
    });
    const pad = new THREE.Mesh(shared.padGeo, padMat);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(sx, sy + 0.005, sz);
    group.add(pad);

    const dotMat = new THREE.MeshBasicMaterial({
      color: 0xffc220,
      transparent: true,
      opacity: 0.12,
      side: THREE.DoubleSide
    });
    const dot = new THREE.Mesh(shared.dotGeo, dotMat);
    dot.rotation.x = -Math.PI / 2;
    dot.position.set(sx, sy + 0.004, sz);
    group.add(dot);

    const hitBox = new THREE.Mesh(shared.slotHitGeo, SHARED_HITBOX_MAT);
    hitBox.position.set(sx, sy + 0.22, sz);
    group.add(hitBox);

    const slotObj = {
      aisleNum: config.num,
      itemType,
      localPos: new THREE.Vector3(sx, sy, sz),
      pad,
      dot,
      hitBox,
      occupied: false,
      itemMesh: null,
      parentBay: group
    };
    hitBox.userData = { interactable: true, kind: 'shelf_slot', slot: slotObj };
    slots.push(slotObj);
  });

  return { group, config, slots, decoPlacements, blockerBox };
}

// ---------------------------------------------------------------------------
// Rolling Blue Walmart Stock Cart (Meshy GLB from Environment Pool)
// ---------------------------------------------------------------------------

export function createStockCart(cartIndex, envPool) {
  const group = new THREE.Group();
  envPool.spawnEnvAsset('addy_stock_cart', new THREE.Vector3(0, 0, 0), group);
  if (PERF_PROFILE.useContactShadows) {
    group.add(getContactShadowMesh(0.92, 0.56));
  }

  const slotPositions = [
    new THREE.Vector3(-0.52, 0.96, -0.22),
    new THREE.Vector3(0.0, 0.96, -0.22),
    new THREE.Vector3(0.52, 0.96, -0.22),
    new THREE.Vector3(-0.52, 0.96, 0.22),
    new THREE.Vector3(0.0, 0.96, 0.22),
    new THREE.Vector3(0.52, 0.96, 0.22)
  ];

  group.userData = { cartIndex };
  return { group, slotPositions };
}

// ---------------------------------------------------------------------------
// Customer Service PA Microphone Station + Free Food Bar (Meshy GLBs)
// ---------------------------------------------------------------------------

export function createPaMicStation(envPool, itemPool) {
  const group = new THREE.Group();
  group.position.set(-7.6, 0, 8.0);

  // Spawn Meshy Service Desk GLB from Environment Pool
  envPool.spawnEnvAsset('addy_service_desk', new THREE.Vector3(0, 0, 0), group);

  // Front Desk Sign ("PA MICROPHONE • LOST KIDS & FREE FOOD")
  const deskSign = new THREE.Mesh(
    new THREE.PlaneGeometry(3.0, 0.68),
    new THREE.MeshBasicMaterial({ map: createSignTexture('PA MICROPHONE', 'LOST KIDS & FREE FOOD', '#004f9a', '#ffffff', '#ffc220') })
  );
  deskSign.position.set(0, 0.56, 0.64);
  group.add(deskSign);

  // Spawn Meshy PA Gooseneck Microphone GLB perched cleanly on the countertop ledge
  const micAssembly = new THREE.Group();
  micAssembly.position.set(-0.62, 1.12, -0.34);
  envPool.spawnEnvAsset('addy_pa_microphone', new THREE.Vector3(0, 0, 0), micAssembly);

  // Expanding Sound-Wave Rings above the PA Microphone
  const soundRings = [];
  const soundRingGeo = new THREE.RingGeometry(0.14, 0.2, 20);
  for (let i = 0; i < 3; i++) {
    const rMat = new THREE.MeshBasicMaterial({
      color: 0xffc220,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide
    });
    const ring = new THREE.Mesh(soundRingGeo, rMat);
    ring.position.set(0, 0.68, 0.08);
    micAssembly.add(ring);
    soundRings.push(ring);
  }
  group.add(micAssembly);

  // Glowing PA Beacon Pole
  const chromeMat = makeSurfaceMat({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.18 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 8), chromeMat);
  pole.position.set(-1.45, 2.15, -0.35);
  group.add(pole);

  const beaconMat = makeSurfaceMat({
    color: 0xffc220,
    emissive: 0xffc220,
    emissiveIntensity: 0.35
  });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), beaconMat);
  beacon.position.set(-1.45, 3.3, -0.35);
  group.add(beacon);

  let beaconLight = null;
  if (!PERF_PROFILE.isTouchPerf) {
    beaconLight = new THREE.PointLight(0xffc220, 0.4, 8);
    beaconLight.position.set(-1.45, 3.35, -0.2);
    group.add(beaconLight);
  }

  // Free Food Display Tray from Item Pool perched solidly on the countertop ledge
  const foodDisplay = itemPool.spawnFreeFood(new THREE.Vector3(0.85, 1.12, -0.30), group);

  const freeFoodSign = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 0.36, 0.05),
    new THREE.MeshBasicMaterial({ map: createSignTexture('FREE FOOD', '', '#16a34a', '#ffffff', '#fef08a') })
  );
  freeFoodSign.position.set(0.85, 1.66, -0.52);
  group.add(freeFoodSign);

  const hitBox = new THREE.Mesh(
    new THREE.BoxGeometry(3.6, 2.4, 1.6),
    SHARED_HITBOX_MAT
  );
  hitBox.position.set(0, 1.2, 0);
  hitBox.userData = { interactable: true, kind: 'pa_mic', isBlocker: true };
  group.add(hitBox);

  return {
    group,
    hitBox,
    micAssembly,
    soundRings,
    beaconMat,
    beaconLight,
    foodDisplay
  };
}

// ---------------------------------------------------------------------------
// Interactive Walmart Checkout Aisle (Lane #1 — Meshy GLB Counter & Register)
// Tagged with isCheckoutArea so clicking checkout NEVER slides the player away!
// ---------------------------------------------------------------------------

export function createCheckoutAisle(envPool) {
  const group = new THREE.Group();
  group.position.set(6.4, 0, 7.2);
  group.userData = { isCheckoutArea: true };

  // Spawn Meshy Checkout Counter GLB from Environment Pool
  const counterGlb = envPool.spawnEnvAsset('addy_checkout_counter', new THREE.Vector3(0, 0, 0), group);
  if (counterGlb) {
    counterGlb.traverse((c) => {
      c.userData = c.userData || {};
      c.userData.isCheckoutArea = true;
    });
  }

  // Spawn Meshy Cash Register GLB perched cleanly near the bagger end of the checkout counter!
  const registerGlb = envPool.spawnEnvAsset('addy_cash_register', new THREE.Vector3(0.18, 1.03, 1.48), group);
  if (registerGlb) {
    registerGlb.rotation.y = Math.PI / 2;
    registerGlb.traverse((c) => {
      c.userData = c.userData || {};
      c.userData.isCheckoutArea = true;
    });
  }

  const darkMetal = makeSurfaceMat({ color: 0x334155, metalness: 0.5, roughness: 0.35 });
  const steelMat = makeSurfaceMat({ color: 0xcbd5e1, metalness: 0.6, roughness: 0.25 });

  // Interactive Animated Conveyor Belt surface overlay (smooth UV scroll feedback!)
  const beltTex = createConveyorTexture();
  const belt = new THREE.Mesh(
    new THREE.BoxGeometry(0.74, 0.04, 2.4),
    makeSurfaceMat({ map: beltTex, roughness: 0.78 })
  );
  belt.position.set(0, 1.04, -0.95);
  belt.userData = { isCheckoutArea: true };
  group.add(belt);

  // Red Laser Scanner Window & Beam Flash
  const laserGlassMat = makeSurfaceMat({
    color: 0xff2244,
    emissive: 0xff1133,
    emissiveIntensity: 0.85,
    roughness: 0.15
  });
  const laserWindow = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.32), laserGlassMat);
  laserWindow.rotation.x = -Math.PI / 2;
  laserWindow.position.set(0, 1.07, 0.55);
  laserWindow.userData = { isCheckoutArea: true };
  group.add(laserWindow);

  const laserBeamMat = new THREE.MeshBasicMaterial({
    color: 0xff1133,
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide
  });
  const laserBeam = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.55, 4), laserBeamMat);
  laserBeam.rotation.x = Math.PI;
  laserBeam.position.set(0, 1.34, 0.55);
  group.add(laserBeam);

  // Live Canvas POS Register Screen facing the Clerk side (+X)
  const posCanvas = document.createElement('canvas');
  posCanvas.width = 512;
  posCanvas.height = 320;
  const posCtx = posCanvas.getContext('2d');
  const posTex = new THREE.CanvasTexture(posCanvas);
  posTex.colorSpace = THREE.SRGBColorSpace;

  const posStand = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.28, 8), darkMetal);
  posStand.position.set(0.35, 1.18, 0.96);
  group.add(posStand);

  const posMonitorGroup = new THREE.Group();
  posMonitorGroup.position.set(0.38, 1.54, 0.96);
  posMonitorGroup.rotation.z = -0.18;

  const posBody = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.44, 0.64), darkMetal);
  posMonitorGroup.add(posBody);

  const posScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.58, 0.38),
    new THREE.MeshBasicMaterial({ map: posTex })
  );
  posScreen.position.set(0.044, 0, 0);
  posScreen.rotation.y = Math.PI / 2;
  posMonitorGroup.add(posScreen);
  group.add(posMonitorGroup);

  function updatePosScreen(itemName, priceText, totalText, statusText = 'READY TO SCAN') {
    posCtx.fillStyle = '#07142b';
    posCtx.fillRect(0, 0, 512, 320);
    posCtx.fillStyle = '#0071ce';
    posCtx.fillRect(0, 0, 512, 64);
    posCtx.fillStyle = '#ffffff';
    posCtx.font = '900 32px "Segoe UI", system-ui, sans-serif';
    posCtx.textAlign = 'left';
    posCtx.fillText('WALMART LANE #1', 20, 44);

    posCtx.fillStyle = '#ffc220';
    posCtx.font = '800 28px "Segoe UI", system-ui, sans-serif';
    posCtx.fillText(statusText, 20, 114);

    posCtx.fillStyle = '#e2e8f0';
    posCtx.font = '700 32px "Segoe UI", system-ui, sans-serif';
    posCtx.fillText(itemName, 20, 174);
    posCtx.textAlign = 'right';
    posCtx.fillText(priceText, 492, 174);

    posCtx.strokeStyle = '#334155';
    posCtx.lineWidth = 3;
    posCtx.beginPath();
    posCtx.moveTo(20, 212);
    posCtx.lineTo(492, 212);
    posCtx.stroke();

    posCtx.fillStyle = '#4ade80';
    posCtx.font = '900 48px "Segoe UI", system-ui, sans-serif';
    posCtx.textAlign = 'left';
    posCtx.fillText('TOTAL', 20, 278);
    posCtx.textAlign = 'right';
    posCtx.fillText(totalText, 492, 278);
    posTex.needsUpdate = true;
  }
  updatePosScreen('Walmart Register', '', '$0.00', 'CLERK: ADDY');

  // Cash Drawer (pops out briefly on KA-CHING!)
  const cashDrawer = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 0.56), darkMetal);
  cashDrawer.position.set(0.38, 0.86, 0.96);
  group.add(cashDrawer);

  // Overhead Glowing "LANE 1" Pole & Light Box
  const lanePole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.3, 8), steelMat);
  lanePole.position.set(0, 2.05, 1.85);
  group.add(lanePole);

  const laneBoxMat = makeSurfaceMat({
    color: 0xffc220,
    emissive: 0xffc220,
    emissiveIntensity: 0.75
  });
  const laneBox = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.54, 0.54), laneBoxMat);
  laneBox.position.set(0, 3.25, 1.85);
  group.add(laneBox);

  const laneNumSprite = createNameTagSprite('LANE 1 • CHECKOUT', '#0071ce', '#ffc220');
  laneNumSprite.position.set(0, 3.82, 1.85);
  laneNumSprite.scale.set(2.1, 0.62, 1);
  group.add(laneNumSprite);

  // Clerk Standing Floor Mat on the +X side
  const clerkMatMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 0.025, 2.2),
    makeSurfaceMat({ color: 0x1e293b, roughness: 0.9 })
  );
  clerkMatMesh.position.set(1.22, 0.015, 0.55);
  clerkMatMesh.userData = { isFloor: true, isCheckoutClerkMat: true };
  group.add(clerkMatMesh);

  const clerkRingMat = new THREE.MeshBasicMaterial({
    color: 0xffc220,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide
  });
  const clerkRing = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.55, 22), clerkRingMat);
  clerkRing.rotation.x = -Math.PI / 2;
  clerkRing.position.set(1.22, 0.032, 0.55);
  group.add(clerkRing);

  // Generous invisible checkout interaction hitbox covering counter, belt, scanner & register
  const scanHitBox = new THREE.Mesh(
    new THREE.BoxGeometry(1.85, 2.05, 4.6),
    SHARED_HITBOX_MAT
  );
  scanHitBox.position.set(0, 1.05, 0.0);
  scanHitBox.userData = { interactable: true, kind: 'checkout_scan', isCheckoutArea: true, isBlocker: true };
  group.add(scanHitBox);

  const beltStartLocal = new THREE.Vector3(0, 1.08, -1.9);
  const scannerLocal = new THREE.Vector3(0, 1.1, 0.55);
  const bagLocal = new THREE.Vector3(0, 1.2, 1.72);

  return {
    group,
    scanHitBox,
    clerkMatMesh,
    beltTex,
    laserGlassMat,
    laserBeamMat,
    cashDrawer,
    laneBoxMat,
    clerkRingMat,
    updatePosScreen,
    beltStartLocal,
    scannerLocal,
    bagLocal
  };
}

// ---------------------------------------------------------------------------
// Walmart Employee Breakroom (11:00 PM Lunch Break — Meshy GLB Furniture & Food!)
// ---------------------------------------------------------------------------

export function createBreakroomArea(envPool) {
  const group = new THREE.Group();
  group.position.set(-14.6, 0, 7.6);

  // Meshy GLB Bistro Table & 2 Bar Stools from Environment Pool
  envPool.spawnEnvAsset('addy_bistro_table', new THREE.Vector3(0, 0, 0), group);
  envPool.spawnEnvAsset('addy_bar_stool', new THREE.Vector3(-1.25, 0, 0.1), group);
  envPool.spawnEnvAsset('addy_bar_stool', new THREE.Vector3(1.25, 0, 0.1), group);
  if (PERF_PROFILE.useContactShadows) {
    group.add(getContactShadowMesh(0.95, 0.95));
  }

  // Glowing Lunch Floor Ring
  const lunchRingMat = new THREE.MeshBasicMaterial({
    color: 0xffc220,
    transparent: true,
    opacity: 0.15,
    side: THREE.DoubleSide
  });
  const lunchRing = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.45, 26), lunchRingMat);
  lunchRing.rotation.x = -Math.PI / 2;
  lunchRing.position.y = 0.015;
  group.add(lunchRing);

  // Breakroom Sign & "HELLO my name is Addy" Plaque on Left Wall
  const brSign = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 0.86, 0.12),
    new THREE.MeshBasicMaterial({ map: createSignTexture("ADDY'S BREAKROOM", '11:00 PM LUNCH BREAK', '#0071ce', '#ffffff', '#ffc220') })
  );
  brSign.position.set(-4.0, 3.1, 0);
  brSign.rotation.y = Math.PI / 2;
  group.add(brSign);

  const badgePlaque = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 0.94, 0.08),
    new THREE.MeshBasicMaterial({ map: createNameBadgeTexture() })
  );
  badgePlaque.position.set(-4.0, 1.8, 0);
  badgePlaque.rotation.y = Math.PI / 2;
  group.add(badgePlaque);

  // Interactive 11:00 PM Lunch Food Meshy GLBs from Environment Pool!
  const foodSpecs = [
    { key: 'addy_lunch_pizza', pos: new THREE.Vector3(-0.34, 0.91, 0.18), isDrink: false, label: 'Pizza' },
    { key: 'addy_lunch_boba', pos: new THREE.Vector3(0.32, 0.91, -0.15), isDrink: true, label: 'Boba' },
    { key: 'addy_lunch_donut', pos: new THREE.Vector3(0.24, 0.91, 0.28), isDrink: false, label: 'Donut' },
    { key: 'addy_lunch_burger', pos: new THREE.Vector3(-0.22, 0.91, -0.26), isDrink: false, label: 'Burger' }
  ];

  const foodHitGeo = new THREE.BoxGeometry(0.38, 0.34, 0.38);
  const foodItems = [];
  const foodHitBoxes = [];
  for (const spec of foodSpecs) {
    const item = envPool.spawnEnvAsset(spec.key, spec.pos, group);
    if (item) {
      item.userData.interactable = true;
      item.userData.kind = 'lunch_food';
      item.userData.isDrink = spec.isDrink;
      item.userData.label = spec.label;
      foodItems.push(item);

      const hb = new THREE.Mesh(foodHitGeo, SHARED_HITBOX_MAT);
      hb.position.set(spec.pos.x, spec.pos.y + 0.14, spec.pos.z);
      hb.userData = { interactable: true, kind: 'lunch_food', foodGroup: item };
      group.add(hb);
      foodHitBoxes.push(hb);
    }
  }

  return { group, foodItems, foodHitBoxes, lunchRingMat };
}
