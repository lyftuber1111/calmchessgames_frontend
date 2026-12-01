/**
 * Calm Chess Games — Addy's Walmart Store Clerk XR (Tripo 3D GLB Models, Rigged Characters & Non-Repeating Mixamo Animations)
 * Duplicated & upgraded from addy_models.js for store_clerk/addy3.html:
 *  - All procedural props, environment furniture, vehicles, items, and characters replaced with Tripo-generated GLBs
 *  - 4 unique Mixamo-rigged customers (customer_1..4) and 4 unique Mixamo-rigged kids (kid_1..4)
 *  - 40 retargeted industry-standard Mixamo animation clips (5 unique clips per character)
 *  - NonRepeatingAnimationController ensures smooth cross-fading across clips with ZERO back-to-back repeats
 *  - MeshoptDecoder configured on GLTFLoader for Tripo EXT_meshopt_compression GLBs
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

export const TRIPO_MODEL_BASE = './models_tripo';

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
    glbKey: 'item_needoh'
  },
  [ITEM_TYPES.SQUISHY]: {
    label: 'Squishy',
    price: 7.48,
    colorHex: 0xff7eb6,
    accentHex: 0xffe066,
    bayColor: '#db2777',
    glbKey: 'item_squishy'
  },
  [ITEM_TYPES.CLICKER]: {
    label: 'Clicker',
    price: 5.88,
    colorHex: 0xa855f7,
    accentHex: 0x38bdf8,
    bayColor: '#7c3aed',
    glbKey: 'item_clicker'
  },
  [ITEM_TYPES.CUP]: {
    label: 'Tumbler Cup',
    price: 16.97,
    colorHex: 0x38bdf8,
    accentHex: 0xf472b6,
    bayColor: '#0284c7',
    glbKey: 'item_cup'
  },
  [ITEM_TYPES.SWEATSHIRT_KIDS]: {
    label: 'Kids Sweatshirt',
    price: 14.98,
    colorHex: 0xfb923c,
    accentHex: 0xfef08a,
    bayColor: '#ea580c',
    glbKey: 'item_sweatshirt_kids'
  },
  [ITEM_TYPES.SWEATSHIRT_ADULT]: {
    label: 'Adult Sweatshirt',
    price: 22.98,
    colorHex: 0x2563eb,
    accentHex: 0xe2e8f0,
    bayColor: '#1d4ed8',
    glbKey: 'item_sweatshirt_adult'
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
// Tripo GLB Asset Manifests (Separated by Pool Domain!)
// ---------------------------------------------------------------------------

/** Environment Pool GLB Manifest (16 Tripo GLB assets) */
export const ENVIRONMENT_GLB_MANIFEST = {
  env_gondola_shelf: {
    url: `${TRIPO_MODEL_BASE}/environment/env_gondola_shelf.glb`,
    fit: { targetWidth: 4.8, targetHeight: 2.35, targetDepth: 1.0, exactStretch: true }
  },
  env_stock_cart: {
    url: `${TRIPO_MODEL_BASE}/environment/env_stock_cart.glb`,
    fit: { targetWidth: 0.92, targetHeight: 1.52, targetDepth: 1.72, exactStretch: true, yawOffset: Math.PI / 2 }
  },
  env_checkout_counter: {
    url: `${TRIPO_MODEL_BASE}/environment/env_checkout_counter.glb`,
    fit: { targetWidth: 4.45, targetHeight: 1.48, targetDepth: 1.15, exactStretch: true, yawOffset: Math.PI / 2 }
  },
  env_service_desk: {
    url: `${TRIPO_MODEL_BASE}/environment/env_service_desk.glb`,
    fit: { targetWidth: 1.2, targetHeight: 1.12, targetDepth: 3.45, exactStretch: true, yawOffset: Math.PI / 2 }
  },
  env_pa_mic: {
    url: `${TRIPO_MODEL_BASE}/environment/env_pa_mic.glb`,
    fit: { targetHeight: 0.58 }
  },
  env_bistro_table: {
    url: `${TRIPO_MODEL_BASE}/environment/env_bistro_table.glb`,
    fit: { targetHeight: 0.9 }
  },
  env_bar_stool: {
    url: `${TRIPO_MODEL_BASE}/environment/env_bar_stool.glb`,
    fit: { targetHeight: 0.62 }
  },
  env_car_sedan: {
    url: `${TRIPO_MODEL_BASE}/environment/env_car_sedan.glb`,
    fit: { targetWidth: 3.3, yawOffset: Math.PI / 2 }
  },
  env_car_suv: {
    url: `${TRIPO_MODEL_BASE}/environment/env_car_suv.glb`,
    fit: { targetWidth: 4.1, yawOffset: Math.PI / 2 }
  },
  env_shopping_cart: {
    url: `${TRIPO_MODEL_BASE}/environment/env_shopping_cart.glb`,
    fit: { targetHeight: 1.0 }
  },
  env_tree: {
    url: `${TRIPO_MODEL_BASE}/environment/env_tree.glb`,
    fit: { targetHeight: 5.2 }
  },
  env_streetlamp: {
    url: `${TRIPO_MODEL_BASE}/environment/env_streetlamp.glb`,
    fit: { targetHeight: 6.9 }
  },
  prop_lunch_pizza: {
    url: `${TRIPO_MODEL_BASE}/environment/prop_lunch_pizza.glb`,
    fit: { targetWidth: 0.34 }
  },
  prop_lunch_burger: {
    url: `${TRIPO_MODEL_BASE}/environment/prop_lunch_burger.glb`,
    fit: { targetWidth: 0.22 }
  },
  prop_lunch_donut: {
    url: `${TRIPO_MODEL_BASE}/environment/prop_lunch_donut.glb`,
    fit: { targetWidth: 0.22 }
  },
  prop_lunch_boba: {
    url: `${TRIPO_MODEL_BASE}/environment/prop_lunch_boba.glb`,
    fit: { targetHeight: 0.26 }
  }
};

/** Item & Reward Prop Pool GLB Manifest (10 Tripo GLB assets) */
export const ITEM_GLB_MANIFEST = {
  item_needoh: {
    url: `${TRIPO_MODEL_BASE}/items/item_needoh.glb`,
    fit: { targetHeight: 0.28 }
  },
  item_squishy: {
    url: `${TRIPO_MODEL_BASE}/items/item_squishy.glb`,
    fit: { targetHeight: 0.34 }
  },
  item_clicker: {
    url: `${TRIPO_MODEL_BASE}/items/item_clicker.glb`,
    fit: { targetHeight: 0.2 }
  },
  item_cup: {
    url: `${TRIPO_MODEL_BASE}/items/item_cup.glb`,
    fit: { targetHeight: 0.38 }
  },
  item_sweatshirt_kids: {
    url: `${TRIPO_MODEL_BASE}/items/item_sweatshirt_kids.glb`,
    fit: { targetHeight: 0.2 }
  },
  item_sweatshirt_adult: {
    url: `${TRIPO_MODEL_BASE}/items/item_sweatshirt_adult.glb`,
    fit: { targetHeight: 0.24 }
  },
  prop_free_food_tray: {
    url: `${TRIPO_MODEL_BASE}/items/prop_free_food_tray.glb`,
    fit: { targetWidth: 0.68 }
  },
  prop_tip_100k: {
    url: `${TRIPO_MODEL_BASE}/items/prop_tip_100k.glb`,
    fit: { targetHeight: 0.26 }
  },
  prop_shopping_bag: {
    url: `${TRIPO_MODEL_BASE}/items/prop_shopping_bag.glb`,
    fit: { targetHeight: 0.42 }
  },
  prop_store_keys: {
    url: `${TRIPO_MODEL_BASE}/items/prop_store_keys.glb`,
    fit: { targetHeight: 0.2 }
  }
};

/**
 * Character Pool GLB Manifest — 4 Unique Mixamo-Rigged Customers + 4 Unique Mixamo-Rigged Kids
 * Each character owns 5 unique retargeted industry-standard Mixamo animation GLB clips!
 */
export const CUSTOMER_CHARACTER_MANIFEST = [
  {
    id: 'customer_1',
    label: 'Teal Cardigan Shopper',
    url: `${TRIPO_MODEL_BASE}/characters/customer_1.glb`,
    targetHeight: 1.66,
    clips: {
      walk: `${TRIPO_MODEL_BASE}/characters/customer_1_walk.glb`,
      look_around: `${TRIPO_MODEL_BASE}/characters/customer_1_look_around.glb`,
      standing_relax: `${TRIPO_MODEL_BASE}/characters/customer_1_standing_relax.glb`,
      greet_01: `${TRIPO_MODEL_BASE}/characters/customer_1_greet_01.glb`,
      cheer: `${TRIPO_MODEL_BASE}/characters/customer_1_cheer.glb`
    },
    playlists: {
      locomotion: ['walk'],
      idle: ['look_around', 'standing_relax', 'greet_01', 'cheer'],
      celebrate: ['cheer', 'greet_01', 'look_around']
    }
  },
  {
    id: 'customer_2',
    label: 'Flannel Shirt Shopper',
    url: `${TRIPO_MODEL_BASE}/characters/customer_2.glb`,
    targetHeight: 1.76,
    clips: {
      walk: `${TRIPO_MODEL_BASE}/characters/customer_2_walk.glb`,
      wait: `${TRIPO_MODEL_BASE}/characters/customer_2_wait.glb`,
      fold_arms: `${TRIPO_MODEL_BASE}/characters/customer_2_fold_arms.glb`,
      make_a_call_01: `${TRIPO_MODEL_BASE}/characters/customer_2_make_a_call_01.glb`,
      clap: `${TRIPO_MODEL_BASE}/characters/customer_2_clap.glb`
    },
    playlists: {
      locomotion: ['walk'],
      idle: ['wait', 'fold_arms', 'make_a_call_01', 'clap'],
      celebrate: ['clap', 'make_a_call_01', 'wait']
    }
  },
  {
    id: 'customer_3',
    label: 'Yellow Hoodie Shopper',
    url: `${TRIPO_MODEL_BASE}/characters/customer_3.glb`,
    targetHeight: 1.64,
    clips: {
      swagger: `${TRIPO_MODEL_BASE}/characters/customer_3_swagger.glb`,
      look_around: `${TRIPO_MODEL_BASE}/characters/customer_3_look_around.glb`,
      greet_02: `${TRIPO_MODEL_BASE}/characters/customer_3_greet_02.glb`,
      laugh_01: `${TRIPO_MODEL_BASE}/characters/customer_3_laugh_01.glb`,
      victory_celebration: `${TRIPO_MODEL_BASE}/characters/customer_3_victory_celebration.glb`
    },
    playlists: {
      locomotion: ['swagger'],
      idle: ['look_around', 'greet_02', 'laugh_01', 'victory_celebration'],
      celebrate: ['victory_celebration', 'laugh_01', 'greet_02']
    }
  },
  {
    id: 'customer_4',
    label: 'Olive Polo Gentleman',
    url: `${TRIPO_MODEL_BASE}/characters/customer_4.glb`,
    targetHeight: 1.72,
    clips: {
      walk: `${TRIPO_MODEL_BASE}/characters/customer_4_walk.glb`,
      standing_relax: `${TRIPO_MODEL_BASE}/characters/customer_4_standing_relax.glb`,
      agree: `${TRIPO_MODEL_BASE}/characters/customer_4_agree.glb`,
      greet_03: `${TRIPO_MODEL_BASE}/characters/customer_4_greet_03.glb`,
      wave_goodbye_01: `${TRIPO_MODEL_BASE}/characters/customer_4_wave_goodbye_01.glb`
    },
    playlists: {
      locomotion: ['walk'],
      idle: ['standing_relax', 'agree', 'greet_03', 'wave_goodbye_01'],
      celebrate: ['wave_goodbye_01', 'greet_03', 'agree']
    }
  }
];

export const KID_CHARACTER_MANIFEST = [
  {
    id: 'kid_1',
    label: 'Pigtails Overalls Kid',
    url: `${TRIPO_MODEL_BASE}/characters/kid_1.glb`,
    targetHeight: 1.08,
    clips: {
      walk: `${TRIPO_MODEL_BASE}/characters/kid_1_walk.glb`,
      run: `${TRIPO_MODEL_BASE}/characters/kid_1_run.glb`,
      look_around: `${TRIPO_MODEL_BASE}/characters/kid_1_look_around.glb`,
      scared_01: `${TRIPO_MODEL_BASE}/characters/kid_1_scared_01.glb`,
      cheer: `${TRIPO_MODEL_BASE}/characters/kid_1_cheer.glb`
    },
    playlists: {
      locomotion: ['walk', 'run'],
      lost: ['look_around', 'scared_01', 'cheer'],
      idle: ['look_around', 'cheer', 'scared_01'],
      celebrate: ['cheer', 'look_around', 'run']
    }
  },
  {
    id: 'kid_2',
    label: 'Red Cap Dino Kid',
    url: `${TRIPO_MODEL_BASE}/characters/kid_2.glb`,
    targetHeight: 1.12,
    clips: {
      walk: `${TRIPO_MODEL_BASE}/characters/kid_2_walk.glb`,
      run: `${TRIPO_MODEL_BASE}/characters/kid_2_run.glb`,
      wait: `${TRIPO_MODEL_BASE}/characters/kid_2_wait.glb`,
      jump: `${TRIPO_MODEL_BASE}/characters/kid_2_jump.glb`,
      dance_01: `${TRIPO_MODEL_BASE}/characters/kid_2_dance_01.glb`
    },
    playlists: {
      locomotion: ['walk', 'run'],
      lost: ['wait', 'jump', 'dance_01'],
      idle: ['wait', 'jump', 'dance_01'],
      celebrate: ['dance_01', 'jump', 'wait']
    }
  },
  {
    id: 'kid_3',
    label: 'Lavender Star Kid',
    url: `${TRIPO_MODEL_BASE}/characters/kid_3.glb`,
    targetHeight: 1.04,
    clips: {
      walk: `${TRIPO_MODEL_BASE}/characters/kid_3_walk.glb`,
      run: `${TRIPO_MODEL_BASE}/characters/kid_3_run.glb`,
      cry: `${TRIPO_MODEL_BASE}/characters/kid_3_cry.glb`,
      greet_01: `${TRIPO_MODEL_BASE}/characters/kid_3_greet_01.glb`,
      victory_celebration: `${TRIPO_MODEL_BASE}/characters/kid_3_victory_celebration.glb`
    },
    playlists: {
      locomotion: ['walk', 'run'],
      lost: ['cry', 'greet_01', 'victory_celebration'],
      idle: ['greet_01', 'victory_celebration', 'cry'],
      celebrate: ['victory_celebration', 'greet_01', 'run']
    }
  },
  {
    id: 'kid_4',
    label: 'Orange Hoodie Kid',
    url: `${TRIPO_MODEL_BASE}/characters/kid_4.glb`,
    targetHeight: 1.16,
    clips: {
      walk: `${TRIPO_MODEL_BASE}/characters/kid_4_walk.glb`,
      run: `${TRIPO_MODEL_BASE}/characters/kid_4_run.glb`,
      scared_02: `${TRIPO_MODEL_BASE}/characters/kid_4_scared_02.glb`,
      laugh_01: `${TRIPO_MODEL_BASE}/characters/kid_4_laugh_01.glb`,
      dance_02: `${TRIPO_MODEL_BASE}/characters/kid_4_dance_02.glb`
    },
    playlists: {
      locomotion: ['walk', 'run'],
      lost: ['scared_02', 'laugh_01', 'dance_02'],
      idle: ['laugh_01', 'dance_02', 'scared_02'],
      celebrate: ['dance_02', 'laugh_01', 'run']
    }
  }
];

// ---------------------------------------------------------------------------
// Tripo GLTF Loader Factory (with EXT_meshopt_compression support!)
// ---------------------------------------------------------------------------

export function createTripoGLTFLoader() {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  return loader;
}

/**
 * Normalizes a loaded Tripo GLB scene so it sits cleanly at Y=0, horizontally centered
 * at X=0, Z=0, and scaled to exact target real-world dimensions.
 */
export function normalizeGLBToFit(sourceRoot, fit = {}, options = {}) {
  const wrapper = new THREE.Group();
  const clone = options.isSkinned ? SkeletonUtils.clone(sourceRoot) : sourceRoot.clone(true);

  clone.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = options.castShadow !== false;
      child.receiveShadow = options.receiveShadow !== false;
      child.frustumCulled = !options.isSkinned; // Skinned meshes deform outside bind-pose bounds
      if (child.material) {
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        for (const m of mats) {
          if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
          if (m.emissiveMap) m.emissiveMap.colorSpace = THREE.SRGBColorSpace;
          m.needsUpdate = true;
        }
      }
    }
  });

  // Compute raw bounding box at rest pose
  clone.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(clone);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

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

  clone.scale.set(scaleX, scaleY, scaleZ);
  // Center X/Z and place bottom flush at Y = 0
  clone.position.set(
    -center.x * scaleX,
    -box.min.y * scaleY,
    -center.z * scaleZ
  );

  const yaw = options.yawOffset ?? fit.yawOffset ?? 0;
  if (yaw) {
    const pivot = new THREE.Group();
    pivot.rotation.y = yaw;
    pivot.add(clone);
    wrapper.add(pivot);
  } else {
    wrapper.add(clone);
  }
  wrapper.userData.tripoNormalized = true;
  wrapper.userData.visualRoot = clone;
  return wrapper;
}

/**
 * Prepares a Tripo retargeted Mixamo AnimationClip for clean in-place playback:
 * Locks horizontal (X, Z) root motion on mixamorig:Hips.position to its starting value
 * while preserving natural vertical bounce (Y) and all 65 bone rotation tracks!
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
// Industry-Standard Non-Repeating Animation Controller (Mixamo Skeletal Mixer)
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
    this.fadeDuration = 0.36;

    // Cross-fade into a NEW non-repeating clip ONLY when the active clip finishes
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

    // Strictly guarantee ZERO back-to-back repeats!
    if (disallow && bag[bag.length - 1] === disallow) {
      const altIdx = bag.findIndex((c) => c !== disallow);
      if (altIdx !== -1) {
        const tmp = bag[bag.length - 1];
        bag[bag.length - 1] = bag[altIdx];
        bag[altIdx] = tmp;
      } else {
        // Bag only held the disallowed clip; pick a fresh non-disallowed candidate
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

    // Subtle organic speed variance (0.93..1.08) so no two cycles look mechanically identical
    const speed = forcedScale !== null
      ? forcedScale
      : (this.currentMode === 'locomotion' ? (0.96 + Math.random() * 0.14) : (0.92 + Math.random() * 0.15));

    const prevAction = this.currentAction;
    const clipDuration = nextAction.getClip().duration || 1.8;

    // For locomotion when a character has only 1 walk clip, still use LoopOnce + seamless crossfade
    // with slight speed variation, OR if multiple locomotion clips exist (kids: walk/run), alternate cleanly!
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
      // Single-clip mode (e.g. adult walk): fade smoothly on restart with varied stride rate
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
    // Proactive early cross-fade 0.24s before end so characters never pause at end-frame
    if (this.currentAction && this.clipTimeRemaining > 0) {
      this.clipTimeRemaining -= dt;
      if (this.clipTimeRemaining <= 0.24) {
        this._advanceToNextNonRepeatingClip();
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Procedural Canvas Texture Helpers (Signs, Floors, Marquee, POS Screen, Name Tags)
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
// Walmart Parking Lot + Store Architecture + Tripo Environment Pool Assets
// ---------------------------------------------------------------------------

export function createWalmartEnvironment(envPool) {
  const group = new THREE.Group();

  // ---- Dynamic Sky Dome, Sun, Moon & Stars ----
  const skyGroup = new THREE.Group();
  const sunMesh = new THREE.Mesh(
    new THREE.SphereGeometry(2.6, 20, 16),
    new THREE.MeshBasicMaterial({ color: 0xfff3a1 })
  );
  sunMesh.position.set(18, 28, 36);
  skyGroup.add(sunMesh);

  const moonMesh = new THREE.Mesh(
    new THREE.SphereGeometry(2.0, 20, 16),
    new THREE.MeshBasicMaterial({ color: 0xe2e8f0 })
  );
  moonMesh.position.set(-18, -10, 36);
  skyGroup.add(moonMesh);

  const cloudGroup = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, transparent: true, opacity: 0.92 });
  for (let i = 0; i < 8; i++) {
    const cloud = new THREE.Group();
    const cx = -32 + i * 9.5 + (i % 2) * 3;
    const cy = 17 + (i % 3) * 3.5;
    const cz = 26 + (i % 4) * 7;
    for (let p = 0; p < 3; p++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(1.9 + (p === 1 ? 0.7 : 0), 12, 10), cloudMat);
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
  for (let i = 0; i < 180; i++) {
    const sx = (Math.random() - 0.5) * 90;
    const sy = 12 + Math.random() * 28;
    const sz = 18 + Math.random() * 40;
    starPts.push(sx, sy, sz);
  }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPts, 3));
  const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.35, transparent: true, opacity: 0 });
  const stars = new THREE.Points(starGeo, starMat);
  skyGroup.add(stars);
  group.add(skyGroup);

  // ---- Walmart Interior Floor (x: -19..19, z: -18..12) ----
  const floorTex = createStoreFloorTexture();
  const interiorFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(38, 30),
    new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.32, metalness: 0.05 })
  );
  interiorFloor.rotation.x = -Math.PI / 2;
  interiorFloor.position.set(0, 0, -3);
  interiorFloor.receiveShadow = true;
  interiorFloor.userData = { isFloor: true };
  group.add(interiorFloor);

  // Action Alley blue guide strips
  const alleyStripMat = new THREE.MeshStandardMaterial({ color: 0x0071ce, roughness: 0.4 });
  [-2.6, 2.6].forEach((sx) => {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 24), alleyStripMat);
    strip.rotation.x = -Math.PI / 2;
    strip.position.set(sx, 0.004, -4);
    group.add(strip);
  });

  // ---- Outside Parking Lot Asphalt (x: -36..36, z: 12..40) ----
  const asphaltTex = createAsphaltTexture();
  const parkingLot = new THREE.Mesh(
    new THREE.PlaneGeometry(72, 30),
    new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.92, metalness: 0.02 })
  );
  parkingLot.rotation.x = -Math.PI / 2;
  parkingLot.position.set(0, -0.01, 27);
  parkingLot.receiveShadow = true;
  parkingLot.userData = { isFloor: true };
  group.add(parkingLot);

  // Concrete Sidewalk Apron right outside front doors (z: 12..15.2)
  const sidewalk = new THREE.Mesh(
    new THREE.BoxGeometry(40, 0.08, 3.2),
    new THREE.MeshStandardMaterial({ color: 0xdbe2ea, roughness: 0.78 })
  );
  sidewalk.position.set(0, 0.02, 13.6);
  sidewalk.receiveShadow = true;
  sidewalk.userData = { isFloor: true };
  group.add(sidewalk);

  const curb = new THREE.Mesh(
    new THREE.BoxGeometry(40, 0.1, 0.24),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.65 })
  );
  curb.position.set(0, 0.03, 15.16);
  group.add(curb);

  // White Zebra Crosswalk straight to Walmart front doors
  const stripeMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  for (let i = 0; i < 6; i++) {
    const zStripe = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 3.8), stripeMat);
    zStripe.rotation.x = -Math.PI / 2;
    zStripe.position.set(-2.2 + i * 0.88, 0.015, 17.5);
    group.add(zStripe);
  }

  // Painted Parking Stall Lines
  for (let row = 0; row < 2; row++) {
    const rz = row === 0 ? 22.8 : 30.2;
    for (let s = -16; s <= 16; s += 3.4) {
      if (Math.abs(s) < 3.5) continue;
      const line = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 4.8), stripeMat);
      line.rotation.x = -Math.PI / 2;
      line.position.set(s, 0.012, rz);
      group.add(line);
    }
  }

  // Blue & Yellow Safety Bollards flanking entrance
  const bollardGeo = new THREE.CylinderGeometry(0.11, 0.11, 1.0, 12);
  const bollardMat = new THREE.MeshStandardMaterial({ color: 0x0071ce, roughness: 0.35 });
  const bollardCapMat = new THREE.MeshStandardMaterial({ color: 0xffc220, roughness: 0.3 });
  [-3.8, -2.5, 2.5, 3.8, -7.2, 7.2].forEach((bx) => {
    const b = new THREE.Mesh(bollardGeo, bollardMat);
    b.position.set(bx, 0.52, 14.85);
    b.castShadow = true;
    group.add(b);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 8), bollardCapMat);
    cap.position.set(bx, 1.02, 14.85);
    group.add(cap);
  });

  // ---- Parked Tripo GLB Cars from Environment Pool (Addy's Car + Shopper Cars!) ----
  const parkedCars = [];
  const carConfigs = [
    { x: 7.4, z: 22.8, rot: Math.PI, key: 'env_car_sedan', isAddy: true },
    { x: -7.4, z: 22.8, rot: Math.PI, key: 'env_car_suv', isAddy: false },
    { x: -10.8, z: 22.8, rot: Math.PI, key: 'env_car_sedan', isAddy: false },
    { x: 10.8, z: 22.8, rot: Math.PI, key: 'env_car_suv', isAddy: false },
    { x: 14.2, z: 22.8, rot: Math.PI, key: 'env_car_sedan', isAddy: false },
    { x: -14.2, z: 22.8, rot: Math.PI, key: 'env_car_suv', isAddy: false },
    { x: -7.4, z: 30.2, rot: 0, key: 'env_car_sedan', isAddy: false },
    { x: 10.8, z: 30.2, rot: 0, key: 'env_car_suv', isAddy: false }
  ];

  let addyCar = null;
  for (const cfg of carConfigs) {
    const carHolder = new THREE.Group();
    carHolder.position.set(cfg.x, 0, cfg.z);
    carHolder.rotation.y = cfg.rot;
    const glbCar = envPool.spawnEnvAsset(cfg.key, new THREE.Vector3(0, 0, 0), carHolder);
    if (cfg.isAddy) {
      const tag = createNameTagSprite("Addy's Car", '#0071ce', '#ffc220');
      tag.position.set(0, 2.25, 0);
      tag.scale.set(1.5, 0.45, 1);
      carHolder.add(tag);
      addyCar = { group: carHolder, glb: glbCar };
    }
    group.add(carHolder);
    parkedCars.push({ group: carHolder, glb: glbCar });
  }

  // ---- Parking Lot Shopping Cart Corral with Tripo GLB Shopping Carts ----
  const corral = new THREE.Group();
  corral.position.set(-4.2, 0, 22.8);
  const railMat = new THREE.MeshStandardMaterial({ color: 0x0071ce, metalness: 0.4, roughness: 0.35 });
  [-0.85, 0.85].forEach((rx) => {
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 4.2), railMat);
    topRail.position.set(rx, 0.95, 0);
    corral.add(topRail);
    [-1.9, 0, 1.9].forEach((pz) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.96, 8), railMat);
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
  for (let c = 0; c < 3; c++) {
    envPool.spawnEnvAsset('env_shopping_cart', new THREE.Vector3(0, 0, -1.15 + c * 0.95), corral);
  }
  group.add(corral);

  // ---- Parking Lot Tripo GLB Streetlamps (glow warmly at night!) ----
  const streetLampBulbs = [];
  const streetLampLights = [];
  [[-12, 18.5], [12, 18.5], [-12, 27.5], [12, 27.5]].forEach(([lx, lz]) => {
    envPool.spawnEnvAsset('env_streetlamp', new THREE.Vector3(lx, 0, lz), group);

    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfef08a,
      emissiveIntensity: 0.15
    });
    const glowCap = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), bulbMat);
    glowCap.position.set(lx, 6.45, lz);
    group.add(glowCap);
    streetLampBulbs.push(bulbMat);

    if (lz < 22) {
      const pl = new THREE.PointLight(0xfff1c1, 0.0, 22);
      pl.position.set(lx, 6.2, lz);
      group.add(pl);
      streetLampLights.push(pl);
    }
  });

  // ---- Tripo GLB Curbside Trees from Environment Pool ----
  [[-18.5, 16.5], [18.5, 16.5], [-20, 26], [20, 26]].forEach(([tx, tz], idx) => {
    const tree = envPool.spawnEnvAsset('env_tree', new THREE.Vector3(tx, 0, tz), group);
    if (tree) {
      tree.rotation.y = idx * 1.4;
    }
  });

  // ---- Walmart Building Walls & Ceiling ----
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.7 });
  const blueBandMat = new THREE.MeshStandardMaterial({ color: 0x0071ce, roughness: 0.45 });
  const yellowBandMat = new THREE.MeshStandardMaterial({ color: 0xffc220, roughness: 0.35 });

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(38, 6.4, 0.5), wallMat);
  backWall.position.set(0, 3.2, -18);
  group.add(backWall);

  const backStripe = new THREE.Mesh(new THREE.BoxGeometry(37.6, 0.85, 0.12), blueBandMat);
  backStripe.position.set(0, 5.4, -17.7);
  group.add(backStripe);
  const backYellow = new THREE.Mesh(new THREE.BoxGeometry(37.6, 0.16, 0.14), yellowBandMat);
  backYellow.position.set(0, 4.92, -17.68);
  group.add(backYellow);

  [-19, 19].forEach((wx) => {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.5, 6.4, 30.4), wallMat);
    sideWall.position.set(wx, 3.2, -3);
    group.add(sideWall);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.75, 29.8), blueBandMat);
    stripe.position.set(wx > 0 ? wx - 0.28 : wx + 0.28, 5.4, -3);
    group.add(stripe);
  });

  const ceiling = new THREE.Mesh(
    new THREE.PlaneGeometry(38, 30),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.9 })
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, 6.3, -3);
  group.add(ceiling);

  const ledMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (let lz = -15; lz <= 9; lz += 6) {
    for (let lx = -12; lx <= 12; lx += 8) {
      const fixture = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.1, 0.36), ledMat);
      fixture.position.set(lx, 6.18, lz);
      group.add(fixture);
    }
  }

  // ---- Front Storefront Wall (z = 12) with Big Glass Windows & Sliding Entrance Doors ----
  const frontGlassMat = new THREE.MeshStandardMaterial({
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

  [-10.5, 10.5].forEach((fx) => {
    const kick = new THREE.Mesh(new THREE.BoxGeometry(17.0, 0.9, 0.35), wallMat);
    kick.position.set(fx, 0.45, 12);
    group.add(kick);

    const glass = new THREE.Mesh(new THREE.BoxGeometry(17.0, 2.75, 0.14), frontGlassMat);
    glass.position.set(fx, 2.28, 12);
    group.add(glass);
  });

  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.65, roughness: 0.3 });
  [-2.05, 2.05].forEach((dx) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.65, 0.36), frameMat);
    post.position.set(dx, 1.82, 12);
    group.add(post);
  });

  const doorGlassMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.38,
    roughness: 0.12,
    metalness: 0.12
  });
  function buildSlidingDoor(xPos) {
    const dGroup = new THREE.Group();
    const pane = new THREE.Mesh(new THREE.BoxGeometry(1.92, 3.2, 0.08), doorGlassMat);
    pane.position.y = 1.65;
    dGroup.add(pane);
    const frameTop = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.12, 0.12), frameMat);
    frameTop.position.y = 3.22;
    dGroup.add(frameTop);
    const frameBot = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.22, 0.12), frameMat);
    frameBot.position.y = 0.11;
    dGroup.add(frameBot);
    const yellowStripe = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.1, 0.1), yellowBandMat);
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
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.7, roughness: 0.25 })
  );
  doorLockGroup.add(lockPlate);

  const lockCylinder = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.085, 0.14, 16),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.8, roughness: 0.2 })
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

  const lockIndicatorMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x22c55e,
    emissiveIntensity: 0.8
  });
  const lockIndicator = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), lockIndicatorMat);
  lockIndicator.position.set(0, 0.18, 0.08);
  doorLockGroup.add(lockIndicator);

  const lockRingMat = new THREE.MeshBasicMaterial({
    color: 0xffc220,
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide
  });
  const lockGlowRing = new THREE.Mesh(new THREE.RingGeometry(0.24, 0.38, 28), lockRingMat);
  lockGlowRing.position.z = 0.09;
  doorLockGroup.add(lockGlowRing);

  doorLockGroup.userData = { interactable: true, kind: 'door_lock' };
  group.add(doorLockGroup);

  const exitPadMat = new THREE.MeshBasicMaterial({
    color: 0xffc220,
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide
  });
  const exitPad = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.35, 32), exitPadMat);
  exitPad.rotation.x = -Math.PI / 2;
  exitPad.position.set(2.1, 0.07, 13.6);
  group.add(exitPad);

  return {
    group,
    leftDoor,
    rightDoor,
    doorLockGroup,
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
// 10 Numbered Walmart Aisles (Tripo GLB Gondola Bays + Hanging Aisle Signs)
// ---------------------------------------------------------------------------

export function createWalmartAisleBay(config, envPool, itemPool) {
  const group = new THREE.Group();
  const xPos = config.side < 0 ? -8.6 : 8.6;
  group.position.set(xPos, 0, config.z);

  // Spawn Tripo GLB Retail Gondola Shelving Unit from Environment Pool!
  envPool.spawnEnvAsset('env_gondola_shelf', new THREE.Vector3(0, 0, 0), group);

  // Color accent header bar for aisle category identification
  const accentMat = new THREE.MeshStandardMaterial({ color: config.color, roughness: 0.4 });
  const header = new THREE.Mesh(new THREE.BoxGeometry(4.82, 0.16, 0.24), accentMat);
  header.position.y = 2.42;
  group.add(header);

  // Overhead Hanging Walmart Aisle Number Sign
  const signTex = createSignTexture(config.title, config.subtitle, '#0071ce', '#ffffff', '#ffc220');
  const hangSign = new THREE.Mesh(
    new THREE.BoxGeometry(2.5, 0.84, 0.12),
    new THREE.MeshBasicMaterial({ map: signTex })
  );
  hangSign.position.set(config.side < 0 ? 2.55 : -2.55, 3.65, 0);
  hangSign.rotation.y = config.side < 0 ? Math.PI / 2 : -Math.PI / 2;
  group.add(hangSign);

  const bayBanner = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 0.68, 0.1),
    new THREE.MeshBasicMaterial({ map: signTex })
  );
  bayBanner.position.set(0, 2.92, 0);
  group.add(bayBanner);

  const wireGeo = new THREE.CylinderGeometry(0.015, 0.015, 2.2, 6);
  const wireMat = new THREE.MeshBasicMaterial({ color: 0x94a3b8 });
  [-0.9, 0.9].forEach((wx) => {
    const w = new THREE.Mesh(wireGeo, wireMat);
    w.position.set(config.side < 0 ? 2.55 : -2.55, 5.05, wx);
    group.add(w);
  });

  // Pre-stock decorative Tripo GLB items on top shelf so aisles look lush and full!
  const slots = [];
  const slotXPositions = [-1.65, -0.55, 0.55, 1.65];

  slotXPositions.forEach((sx, idx) => {
    const type = config.types[idx % config.types.length];
    const decoFront = itemPool.createDecorativeItem(type);
    if (decoFront) {
      decoFront.position.set(sx, 1.84, 0.32);
      group.add(decoFront);
    }
    const decoBack = itemPool.createDecorativeItem(type);
    if (decoBack) {
      decoBack.position.set(sx, 1.32, -0.32);
      decoBack.rotation.y = Math.PI;
      group.add(decoBack);
    }
  });

  // 4 Interactive Restock Slots facing +Z towards the shopper aisle
  slotXPositions.forEach((sx, idx) => {
    const itemType = config.types[idx % config.types.length];
    const sy = idx % 2 === 0 ? 1.28 : 0.72;
    const sz = 0.34;

    const padMat = new THREE.MeshBasicMaterial({
      color: ITEM_META[itemType].colorHex,
      transparent: true,
      opacity: 0.38,
      side: THREE.DoubleSide
    });
    const pad = new THREE.Mesh(new THREE.RingGeometry(0.14, 0.21, 22), padMat);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(sx, sy + 0.005, sz);
    group.add(pad);

    const dotMat = new THREE.MeshBasicMaterial({
      color: 0xffc220,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide
    });
    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.13, 18), dotMat);
    dot.rotation.x = -Math.PI / 2;
    dot.position.set(sx, sy + 0.004, sz);
    group.add(dot);

    const hitBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.5, 0.6),
      new THREE.MeshBasicMaterial({ visible: false })
    );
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

  return { group, config, slots };
}

// ---------------------------------------------------------------------------
// Rolling Blue Walmart Stock Cart (Tripo GLB from Environment Pool)
// ---------------------------------------------------------------------------

export function createStockCart(cartIndex, envPool) {
  const group = new THREE.Group();
  envPool.spawnEnvAsset('env_stock_cart', new THREE.Vector3(0, 0, 0), group);

  const slotPositions = [
    new THREE.Vector3(-0.52, 0.94, -0.22),
    new THREE.Vector3(0.0, 0.94, -0.22),
    new THREE.Vector3(0.52, 0.94, -0.22),
    new THREE.Vector3(-0.52, 0.94, 0.22),
    new THREE.Vector3(0.0, 0.94, 0.22),
    new THREE.Vector3(0.52, 0.94, 0.22)
  ];

  group.userData = { cartIndex };
  return { group, slotPositions };
}

// ---------------------------------------------------------------------------
// Customer Service PA Microphone Station + Free Food Bar (Tripo GLBs)
// ---------------------------------------------------------------------------

export function createPaMicStation(envPool, itemPool) {
  const group = new THREE.Group();
  group.position.set(-7.6, 0, 8.0);

  // Spawn Tripo Service Desk GLB from Environment Pool
  envPool.spawnEnvAsset('env_service_desk', new THREE.Vector3(0, 0, 0), group);

  // Front Desk Sign ("PA MICROPHONE • LOST KIDS & FREE FOOD")
  const deskSign = new THREE.Mesh(
    new THREE.PlaneGeometry(3.0, 0.68),
    new THREE.MeshBasicMaterial({ map: createSignTexture('PA MICROPHONE', 'LOST KIDS & FREE FOOD', '#004f9a', '#ffffff', '#ffc220') })
  );
  deskSign.position.set(0, 0.56, 0.64);
  group.add(deskSign);

  // Spawn Tripo PA Gooseneck Microphone GLB from Environment Pool
  const micAssembly = new THREE.Group();
  micAssembly.position.set(-0.55, 1.12, 0.05);
  envPool.spawnEnvAsset('env_pa_mic', new THREE.Vector3(0, 0, 0), micAssembly);

  // Expanding Sound-Wave Rings above the PA Microphone
  const soundRings = [];
  for (let i = 0; i < 3; i++) {
    const rMat = new THREE.MeshBasicMaterial({
      color: 0xffc220,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.14, 0.2, 24), rMat);
    ring.position.set(0, 0.68, 0.08);
    micAssembly.add(ring);
    soundRings.push(ring);
  }
  group.add(micAssembly);

  // Glowing PA Beacon Pole
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.18 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 10), chromeMat);
  pole.position.set(-1.45, 2.15, -0.35);
  group.add(pole);

  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xffc220,
    emissive: 0xffc220,
    emissiveIntensity: 0.35
  });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 14), beaconMat);
  beacon.position.set(-1.45, 3.3, -0.35);
  group.add(beacon);

  const beaconLight = new THREE.PointLight(0xffc220, 0.4, 8);
  beaconLight.position.set(-1.45, 3.35, -0.2);
  group.add(beaconLight);

  // Free Food Display Tray from Item Pool
  const foodDisplay = itemPool.spawnFreeFood(new THREE.Vector3(0.85, 1.13, 0.02), group);

  const freeFoodSign = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 0.36, 0.05),
    new THREE.MeshBasicMaterial({ map: createSignTexture('FREE FOOD', '', '#16a34a', '#ffffff', '#fef08a') })
  );
  freeFoodSign.position.set(0.85, 1.62, -0.38);
  group.add(freeFoodSign);

  const hitBox = new THREE.Mesh(
    new THREE.BoxGeometry(3.6, 2.4, 1.6),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitBox.position.set(0, 1.2, 0);
  hitBox.userData = { interactable: true, kind: 'pa_mic' };
  group.add(hitBox);

  return {
    group,
    micAssembly,
    soundRings,
    beaconMat,
    beaconLight,
    foodDisplay
  };
}

// ---------------------------------------------------------------------------
// Interactive Walmart Checkout Aisle (Lane #1 — Tripo GLB Counter + Live POS)
// ---------------------------------------------------------------------------

export function createCheckoutAisle(envPool) {
  const group = new THREE.Group();
  group.position.set(6.4, 0, 7.2);

  // Spawn Tripo Checkout Counter GLB from Environment Pool
  envPool.spawnEnvAsset('env_checkout_counter', new THREE.Vector3(0, 0, 0), group);

  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.5, roughness: 0.35 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.6, roughness: 0.25 });

  // Interactive Animated Conveyor Belt surface overlay (keeps smooth UV scroll feedback!)
  const beltTex = createConveyorTexture();
  const belt = new THREE.Mesh(
    new THREE.BoxGeometry(0.74, 0.04, 2.4),
    new THREE.MeshStandardMaterial({ map: beltTex, roughness: 0.78 })
  );
  belt.position.set(0, 0.98, -0.95);
  group.add(belt);

  // Red Laser Scanner Window & Beam Flash
  const laserGlassMat = new THREE.MeshStandardMaterial({
    color: 0xff2244,
    emissive: 0xff1133,
    emissiveIntensity: 0.85,
    roughness: 0.15
  });
  const laserWindow = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.32), laserGlassMat);
  laserWindow.rotation.x = -Math.PI / 2;
  laserWindow.position.set(0, 1.01, 0.55);
  group.add(laserWindow);

  const laserBeamMat = new THREE.MeshBasicMaterial({
    color: 0xff1133,
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide
  });
  const laserBeam = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.55, 4), laserBeamMat);
  laserBeam.rotation.x = Math.PI;
  laserBeam.position.set(0, 1.28, 0.55);
  group.add(laserBeam);

  // Live Canvas POS Register Screen facing the Clerk side (+X)
  const posCanvas = document.createElement('canvas');
  posCanvas.width = 512;
  posCanvas.height = 320;
  const posCtx = posCanvas.getContext('2d');
  const posTex = new THREE.CanvasTexture(posCanvas);
  posTex.colorSpace = THREE.SRGBColorSpace;

  const posStand = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.45, 10), darkMetal);
  posStand.position.set(0.36, 1.22, 0.96);
  group.add(posStand);

  const posBody = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.44, 0.64), darkMetal);
  posBody.position.set(0.36, 1.48, 0.96);
  posBody.rotation.z = -0.22;
  group.add(posBody);

  const posScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.58, 0.38),
    new THREE.MeshBasicMaterial({ map: posTex })
  );
  posScreen.position.set(0.415, 1.48, 0.96);
  posScreen.rotation.y = Math.PI / 2;
  group.add(posScreen);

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
  cashDrawer.position.set(0.38, 0.84, 0.96);
  group.add(cashDrawer);

  // Overhead Glowing "LANE 1" Pole & Light Box
  const lanePole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.3, 10), steelMat);
  lanePole.position.set(0, 2.05, 1.85);
  group.add(lanePole);

  const laneBoxMat = new THREE.MeshStandardMaterial({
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
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 })
  );
  clerkMatMesh.position.set(1.22, 0.015, 0.55);
  clerkMatMesh.userData = { isFloor: true };
  group.add(clerkMatMesh);

  const clerkRingMat = new THREE.MeshBasicMaterial({
    color: 0xffc220,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide
  });
  const clerkRing = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.55, 28), clerkRingMat);
  clerkRing.rotation.x = -Math.PI / 2;
  clerkRing.position.set(1.22, 0.032, 0.55);
  group.add(clerkRing);

  const scanHitBox = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 1.6, 3.6),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  scanHitBox.position.set(0, 1.2, 0.05);
  scanHitBox.userData = { interactable: true, kind: 'checkout_scan' };
  group.add(scanHitBox);

  const beltStartLocal = new THREE.Vector3(0, 1.02, -1.9);
  const scannerLocal = new THREE.Vector3(0, 1.04, 0.55);
  const bagLocal = new THREE.Vector3(0, 1.15, 1.72);

  return {
    group,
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
// Walmart Employee Breakroom (11:00 PM Lunch Break — Tripo GLB Furniture & Food!)
// ---------------------------------------------------------------------------

export function createBreakroomArea(envPool) {
  const group = new THREE.Group();
  group.position.set(-14.6, 0, 7.6);

  // Tripo GLB Bistro Table & 2 Bar Stools from Environment Pool
  envPool.spawnEnvAsset('env_bistro_table', new THREE.Vector3(0, 0, 0), group);
  envPool.spawnEnvAsset('env_bar_stool', new THREE.Vector3(-1.25, 0, 0.1), group);
  envPool.spawnEnvAsset('env_bar_stool', new THREE.Vector3(1.25, 0, 0.1), group);

  // Glowing Lunch Floor Ring
  const lunchRingMat = new THREE.MeshBasicMaterial({
    color: 0xffc220,
    transparent: true,
    opacity: 0.15,
    side: THREE.DoubleSide
  });
  const lunchRing = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.45, 32), lunchRingMat);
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

  // Interactive 11:00 PM Lunch Food Tripo GLBs from Environment Pool!
  const foodSpecs = [
    { key: 'prop_lunch_pizza', pos: new THREE.Vector3(-0.34, 0.91, 0.18), isDrink: false, label: 'Pizza' },
    { key: 'prop_lunch_boba', pos: new THREE.Vector3(0.32, 0.91, -0.15), isDrink: true, label: 'Boba' },
    { key: 'prop_lunch_donut', pos: new THREE.Vector3(0.24, 0.91, 0.28), isDrink: false, label: 'Donut' },
    { key: 'prop_lunch_burger', pos: new THREE.Vector3(-0.22, 0.91, -0.26), isDrink: false, label: 'Burger' }
  ];

  const foodItems = [];
  for (const spec of foodSpecs) {
    const item = envPool.spawnEnvAsset(spec.key, spec.pos, group);
    if (item) {
      item.userData.interactable = true;
      item.userData.kind = 'lunch_food';
      item.userData.isDrink = spec.isDrink;
      item.userData.label = spec.label;
      foodItems.push(item);
    }
  }

  return { group, foodItems, lunchRingMat };
}
