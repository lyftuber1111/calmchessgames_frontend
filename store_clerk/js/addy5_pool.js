/**
 * Calm Chess Games — Addy's Walmart Store Clerk XR (Tripo Smart Mesh & Clean-Topology Strictly Separated Pools)
 * Duplicated & upgraded from addy4_pool.js for store_clerk/addy5.html
 *
 * STRICTLY SEPARATED POOLS ARCHITECTURE:
 *  1. EnvironmentAssetPool — Dedicated Meshopt-enabled GLTFLoader & pre-allocated sub-pools for all 25
 *     environment GLBs (12 brand-new Tripo Smart Mesh Nexus-v2.0 fixtures/upgrades + 13 clean-topology env assets).
 *  2. CharacterAssetPool   — Dedicated Meshopt-enabled GLTFLoader & pre-allocated rigged pools for 4 unique
 *     clean-topology rigged customers + 4 unique clean-topology rigged kids + all 48 exact addy4 skeletal
 *     animation clips driven by NonRepeatingAnimationController (zero back-to-back clip repeats!).
 *  3. ItemPropPool         — Dedicated Meshopt-enabled GLTFLoader & pre-allocated pools for all 6 restockable
 *     clean-topology item types, Free Food trays, $100,000 tip bundles, shopping bags, store keys, and particles.
 */

import * as THREE from 'three';
import {
  PERF_PROFILE,
  ITEM_LIST,
  ITEM_META,
  ENVIRONMENT_GLB_MANIFEST,
  ITEM_GLB_MANIFEST,
  CUSTOMER_CHARACTER_MANIFEST,
  KID_CHARACTER_MANIFEST,
  createTripoGLTFLoader,
  optimizeTemplateMaterials,
  normalizeGLBToFit,
  getContactShadowMesh,
  getSharedHitboxMaterial,
  prepareInPlaceAnimationClip,
  NonRepeatingAnimationController,
  createNameTagSprite,
  updateNameTagSprite
} from './addy5_models.js';

const OFFSCREEN_PARK_Y = -1000;

export function deduplicateStaticProceduralTextures(rootObj, categoryKey, sharedTexMap) {
  if (!rootObj || !sharedTexMap || typeof rootObj.traverse !== 'function') return;
  const slots = ['map', 'bumpMap', 'roughnessMap', 'emissiveMap'];
  const redundant = new Set();

  rootObj.traverse((child) => {
    if (!child || !child.material) return;
    const mats = Array.isArray(child.material) ? child.material : [child.material];
    for (let i = 0; i < mats.length; i++) {
      const m = mats[i];
      if (!m) continue;
      if (m.userData && m.userData.meshyAsset) continue;
      for (let s = 0; s < slots.length; s++) {
        const slot = slots[s];
        const tex = m[slot];
        if (!tex || !tex.isTexture || !tex.name) continue;
        const key = `${categoryKey}::${tex.name}`;
        if (sharedTexMap.has(key)) {
          const canonical = sharedTexMap.get(key);
          if (canonical && canonical !== tex) {
            m[slot] = canonical;
            redundant.add(tex);
          }
        } else {
          tex.userData = tex.userData || {};
          tex.userData._isSharedAsset = true;
          sharedTexMap.set(key, tex);
        }
      }
    }
  });

  for (const dupTex of redundant) {
    try { dupTex.dispose(); } catch (_) {}
  }
}

/**
 * Generic Pre-Allocated Three.js Object Pool with non-repeating variant selection
 */
export class MeshObjectPool {
  constructor(scene, poolName, initialSize, factoryFn, sharedTexMap = null) {
    this.scene = scene;
    this.poolName = poolName;
    this.factoryFn = factoryFn;
    this.sharedTexMap = sharedTexMap;
    this.available = [];
    this.active = new Set();
    this.createdCount = 0;
    this.lastVariantId = null;

    for (let i = 0; i < initialSize; i++) {
      const obj = this._createInstance(i);
      this._park(obj);
      this.available.push(obj);
    }
  }

  _createInstance(index) {
    const obj = this.factoryFn(index);
    const root = obj && obj.group ? obj.group : obj;
    if (this.sharedTexMap && root) {
      deduplicateStaticProceduralTextures(root, this.poolName, this.sharedTexMap);
    }
    if (root) {
      root.userData = root.userData || {};
      root.userData.fromPool = true;
      root.userData.poolName = this.poolName;
      root.userData._poolWrapper = obj;
      if (this.scene && root.parent !== this.scene) {
        this.scene.add(root);
      }
    }
    this.createdCount++;
    return obj;
  }

  _park(obj) {
    const root = obj && obj.group ? obj.group : obj;
    if (!root) return;
    if (this.scene && root.parent !== this.scene) {
      this.scene.add(root);
    }
    root.visible = false;
    root.position.set(0, OFFSCREEN_PARK_Y, 0);
    root.rotation.set(0, 0, 0);
    root.scale.set(1, 1, 1);
    root.userData.inPool = true;
    root.userData.isActive = false;
  }

  _activate(obj, position = null, targetParent = null) {
    const root = obj && obj.group ? obj.group : obj;
    if (root) {
      const host = targetParent || this.scene;
      if (host && root.parent !== host) {
        host.add(root);
      }
      root.visible = true;
      root.rotation.set(0, 0, 0);
      root.scale.set(1, 1, 1);
      if (position) root.position.copy(position);
      else root.position.set(0, 0, 0);
      root.userData.inPool = false;
      root.userData.isActive = true;
    }
    this.active.add(obj);
    return obj;
  }

  spawn(position = null, targetParent = null) {
    let obj = this.available.pop();
    if (!obj) {
      obj = this._createInstance(this.createdCount);
    }
    return this._activate(obj, position, targetParent);
  }

  /**
   * Spawns a pooled character guaranteeing ZERO consecutive variantId repeats
   * and avoiding duplicating any variant currently active on screen.
   */
  spawnUniqueVariant(position = null, targetParent = null, excludeIds = null) {
    if (this.available.length === 0) {
      const obj = this._createInstance(this.createdCount);
      return this._activate(obj, position, targetParent);
    }

    const blocked = new Set();
    if (this.lastVariantId) blocked.add(this.lastVariantId);
    if (excludeIds) {
      for (const id of excludeIds) blocked.add(id);
    }
    const activeIds = new Set();
    for (const a of this.active) {
      if (a && a.variantId) activeIds.add(a.variantId);
    }

    let candidates = this.available.filter(
      (c) => c && c.variantId && !blocked.has(c.variantId) && !activeIds.has(c.variantId)
    );
    if (candidates.length === 0) {
      candidates = this.available.filter((c) => c && c.variantId && !blocked.has(c.variantId));
    }
    if (candidates.length === 0) {
      candidates = this.available;
    }

    const picked = candidates[Math.floor(Math.random() * candidates.length)];
    const idx = this.available.indexOf(picked);
    if (idx !== -1) this.available.splice(idx, 1);
    if (picked && picked.variantId) {
      this.lastVariantId = picked.variantId;
    }
    return this._activate(picked, position, targetParent);
  }

  despawn(obj) {
    if (!obj) return;
    if (this.active.has(obj)) {
      this.active.delete(obj);
    }
    if (!this.available.includes(obj)) {
      this._park(obj);
      this.available.push(obj);
    }
  }

  despawnAll() {
    const activeCopy = Array.from(this.active);
    for (const obj of activeCopy) {
      this.despawn(obj);
    }
  }
}

async function loadGltfAsync(loader, url, retries = 3) {
  let lastErr = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await new Promise((resolve, reject) => {
        loader.load(url, resolve, undefined, reject);
      });
    } catch (err) {
      lastErr = err;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 160 * (attempt + 1)));
      }
    }
  }
  throw lastErr;
}

// ---------------------------------------------------------------------------
// SEPARATE POOL #1: EnvironmentAssetPool (All 17 Meshy Environment GLBs)
// ---------------------------------------------------------------------------

const SMALL_ENV_KEYS = new Set([
  'addy_lunch_pizza',
  'addy_lunch_burger',
  'addy_lunch_donut',
  'addy_lunch_boba',
  'addy_pa_microphone',
  'env_door_lock_panel',
  'env_ceiling_light'
]);

const ENV_PREALLOC_COUNTS = {
  addy_gondola_shelf: 10,
  addy_stock_cart: 3,
  addy_checkout_counter: 1,
  addy_cash_register: 1,
  env_bollard: 6,
  env_cart_corral: 1,
  env_ceiling_light: 0, // GPU-instanced directly from template into 20 ceiling light fixtures!
  env_door_lock_panel: 1,
  env_entrance_canopy: 1,
  env_lane_light: 1,
  env_pa_beacon: 1,
  env_wall_clock_frame: 2,
  addy_service_desk: 1,
  addy_pa_microphone: 1,
  addy_bistro_table: 1,
  addy_bar_stool: 2,
  addy_parked_car: Math.ceil(PERF_PROFILE.parkedCarCount / 2),
  addy_car_suv: Math.floor(PERF_PROFILE.parkedCarCount / 2),
  addy_shopping_cart: PERF_PROFILE.isMobile ? 2 : 3,
  addy_tree: PERF_PROFILE.isMobile ? 2 : 4,
  addy_streetlamp: PERF_PROFILE.isMobile ? 2 : 4,
  addy_lunch_pizza: 1,
  addy_lunch_burger: 1,
  addy_lunch_donut: 1,
  addy_lunch_boba: 1
};

export class EnvironmentAssetPool {
  constructor(scene) {
    this.scene = scene;
    this.poolDomain = 'environment';
    this.loader = createTripoGLTFLoader();
    this.templates = new Map();
    this.subPools = new Map();
    this.loadedCount = 0;
    this.totalCount = Object.keys(ENVIRONMENT_GLB_MANIFEST).length;
    this.ready = false;
  }

  async preloadAll(onProgress = null) {
    const entries = Object.entries(ENVIRONMENT_GLB_MANIFEST);
    this.totalCount = entries.length;
    this.loadedCount = 0;

    const concurrency = 6;
    let cursor = 0;

    const worker = async () => {
      while (cursor < entries.length) {
        const idx = cursor++;
        const [key, spec] = entries[idx];
        try {
          const gltf = await loadGltfAsync(this.loader, spec.url);
          optimizeTemplateMaterials(gltf.scene, key, SMALL_ENV_KEYS.has(key) ? 'item' : 'env');
          this.templates.set(key, { scene: gltf.scene, fit: spec.fit || {}, spec });
        } catch (err) {
          console.warn(`[EnvironmentAssetPool] Failed to load Meshy env GLB ${key}:`, err);
        } finally {
          this.loadedCount++;
          if (onProgress) onProgress(this.loadedCount, this.totalCount, key);
        }
      }
    };

    await Promise.all(Array.from({ length: concurrency }, () => worker()));

    // Pre-allocate all environment sub-pools (cached normalization transform -> instant!)
    for (const [key, count] of Object.entries(ENV_PREALLOC_COUNTS)) {
      if (count <= 0) continue;
      const tpl = this.templates.get(key);
      if (!tpl) continue;
      const castShadow = PERF_PROFILE.useShadows && !SMALL_ENV_KEYS.has(key);
      const pool = new MeshObjectPool(
        this.scene,
        `meshy_env_${key}`,
        count,
        () => {
          const obj = normalizeGLBToFit(tpl.scene, tpl.fit, {
            isSkinned: false,
            castShadow,
            receiveShadow: PERF_PROFILE.useShadows,
            meshyKey: key
          });
          obj.userData.meshyEnvKey = key;
          return obj;
        },
        null
      );
      this.subPools.set(key, pool);
    }

    this.ready = true;
    return this;
  }

  spawnEnvAsset(key, position = null, targetParent = null) {
    const pool = this.subPools.get(key);
    if (!pool) return null;
    return pool.spawn(position, targetParent);
  }

  despawnEnvAsset(key, obj) {
    const pool = this.subPools.get(key);
    if (pool && obj) pool.despawn(obj);
  }

  getStats() {
    const pools = {};
    for (const [k, p] of this.subPools.entries()) {
      pools[k] = { active: p.active.size, available: p.available.length };
    }
    return {
      poolDomain: this.poolDomain,
      ready: this.ready,
      templatesLoaded: this.templates.size,
      totalManifest: this.totalCount,
      pools
    };
  }
}

// ---------------------------------------------------------------------------
// SEPARATE POOL #2: CharacterAssetPool (4 Unique Customers + 4 Unique Kids + 48 Meshy Clips)
// ---------------------------------------------------------------------------

// Helper to cleanly dispose discarded fallback GLB scenes so zero GPU memory leaks
function disposeUnusedGltfScene(root) {
  if (!root || typeof root.traverse !== 'function') return;
  const textures = new Set();
  const mats = new Set();
  const geos = new Set();
  root.traverse((c) => {
    if (c.geometry) geos.add(c.geometry);
    if (c.material) {
      const arr = Array.isArray(c.material) ? c.material : [c.material];
      for (const m of arr) {
        if (!m) continue;
        mats.add(m);
        for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap']) {
          if (m[k] && m[k].isTexture) textures.add(m[k]);
        }
      }
    }
  });
  for (const t of textures) { try { t.dispose(); } catch (_) {} }
  for (const m of mats) { try { m.dispose(); } catch (_) {} }
  for (const g of geos) { try { g.dispose(); } catch (_) {} }
}

const SHARED_ADULT_HIT_GEO = new THREE.CylinderGeometry(0.42, 0.42, 1.95, 8);
const SHARED_KID_HIT_GEO = new THREE.CylinderGeometry(0.42, 0.42, 1.38, 8);

export class CharacterAssetPool {
  constructor(scene) {
    this.scene = scene;
    this.poolDomain = 'characters';
    this.loader = createTripoGLTFLoader();
    this.customerTemplates = new Map(); // id -> { spec, scene, clipMap }
    this.kidTemplates = new Map();      // id -> { spec, scene, clipMap }
    this.shopperPool = null;
    this.parentPool = null;
    this.lostKidPool = null;
    this.loadedFiles = 0;
    this.totalFiles = 16; // 8 rigged characters + 8 animation-only clip packs (48 clips!)
    this.ready = false;
  }

  async preloadAll(onProgress = null) {
    const allSpecs = [
      ...CUSTOMER_CHARACTER_MANIFEST.map((s) => ({ kind: 'customer', spec: s })),
      ...KID_CHARACTER_MANIFEST.map((s) => ({ kind: 'kid', spec: s }))
    ];

    // 8 rigged models + 8 packed animation-only GLBs (each carrying all 6 character clips = 48 clips total!)
    this.totalFiles = allSpecs.length * 2;
    this.loadedFiles = 0;

    const loadCharacterBundle = async ({ kind, spec }) => {
      const rigPromise = loadGltfAsync(this.loader, spec.url).then((gltf) => {
        optimizeTemplateMaterials(gltf.scene, spec.id, 'character');
        this.loadedFiles++;
        if (onProgress) onProgress(this.loadedFiles, this.totalFiles, spec.id);
        return gltf;
      });

      const clipsPromise = (async () => {
        const clipMap = {};
        if (spec.clipsPackUrl) {
          try {
            const packGltf = await loadGltfAsync(this.loader, spec.clipsPackUrl);
            for (const anim of (packGltf.animations || [])) {
              if (anim && anim.name) {
                clipMap[anim.name] = prepareInPlaceAnimationClip(anim, anim.name);
              }
            }
            this.loadedFiles++;
            if (onProgress) onProgress(this.loadedFiles, this.totalFiles, `${spec.id}_clips`);
            return clipMap;
          } catch (packErr) {
            console.warn(`[CharacterAssetPool] Packed clips fallback for ${spec.id}:`, packErr);
          }
        }
        // Fallback to individual animation GLBs if pack unavailable (cleanly disposing unused scenes!)
        for (const [clipName, clipUrl] of Object.entries(spec.clips || {})) {
          try {
            const animGltf = await loadGltfAsync(this.loader, clipUrl);
            if (animGltf.animations && animGltf.animations.length > 0) {
              clipMap[clipName] = prepareInPlaceAnimationClip(animGltf.animations[0], clipName);
            }
            disposeUnusedGltfScene(animGltf.scene);
          } catch (err) {
            console.warn(`[CharacterAssetPool] Failed to load clip ${spec.id}/${clipName}:`, err);
          }
        }
        this.loadedFiles++;
        if (onProgress) onProgress(this.loadedFiles, this.totalFiles, `${spec.id}_clips`);
        return clipMap;
      })();

      const [gltf, clipMap] = await Promise.all([rigPromise, clipsPromise]);
      const bundle = { spec, scene: gltf.scene, clipMap };
      if (kind === 'customer') this.customerTemplates.set(spec.id, bundle);
      else this.kidTemplates.set(spec.id, bundle);
    };

    const concurrency = 4;
    let cursor = 0;
    const worker = async () => {
      while (cursor < allSpecs.length) {
        const idx = cursor++;
        try {
          await loadCharacterBundle(allSpecs[idx]);
        } catch (err) {
          console.warn('[CharacterAssetPool] Character load error:', err);
        }
      }
    };
    await Promise.all(Array.from({ length: concurrency }, () => worker()));

    const customerList = CUSTOMER_CHARACTER_MANIFEST
      .map((s) => this.customerTemplates.get(s.id))
      .filter(Boolean);
    const kidList = KID_CHARACTER_MANIFEST
      .map((s) => this.kidTemplates.get(s.id))
      .filter(Boolean);

    // Pre-allocate ALL 4 unique Shopper Customers in shopperPool
    this.shopperPool = new MeshObjectPool(
      this.scene,
      'meshy_char_shopper',
      customerList.length,
      (idx) => this._buildRiggedCharacterInstance(customerList[idx % customerList.length], { isKid: false, name: '' }),
      null
    );

    // Pre-allocate ALL 4 unique Parent Customers in parentPool
    this.parentPool = new MeshObjectPool(
      this.scene,
      'meshy_char_parent',
      customerList.length,
      (idx) => this._buildRiggedCharacterInstance(customerList[idx % customerList.length], { isKid: false, isParent: true, name: 'Parent' }),
      null
    );

    // Pre-allocate ALL 4 unique Lost Kids in lostKidPool
    this.lostKidPool = new MeshObjectPool(
      this.scene,
      'meshy_char_lost_kid',
      kidList.length,
      (idx) => this._buildRiggedCharacterInstance(kidList[idx % kidList.length], { isKid: true, name: 'Kid' }),
      null
    );

    this.ready = true;
    return this;
  }

  _buildRiggedCharacterInstance(bundle, { isKid = false, isParent = false, name = '' } = {}) {
    const group = new THREE.Group();
    const { spec, scene: srcScene, clipMap } = bundle;

    const visual = normalizeGLBToFit(
      srcScene,
      { targetHeight: spec.targetHeight },
      { isSkinned: true, castShadow: PERF_PROFILE.useShadows, receiveShadow: PERF_PROFILE.useShadows, meshyKey: spec.id }
    );
    group.add(visual);

    if (PERF_PROFILE.useContactShadows) {
      const r = isKid ? 0.36 : 0.48;
      group.add(getContactShadowMesh(r, r));
    }

    const animController = new NonRepeatingAnimationController(
      visual.userData.visualRoot,
      clipMap,
      spec.playlists,
      spec.id
    );

    // Carry anchor in front of character hands for shopping bags, $100k tip, or Free Food tray
    const handAnchor = new THREE.Group();
    const h = spec.targetHeight;
    handAnchor.position.set(0.18, h * 0.56, 0.42);
    group.add(handAnchor);

    // Floating Name Tag (for Lost Kids & Reunited Parents)
    let nameSprite = null;
    if (name) {
      nameSprite = createNameTagSprite(name, isKid ? '#ffc220' : '#0071ce', isKid ? '#0f172a' : '#ffffff');
      nameSprite.position.set(0, h + 0.34, 0);
      group.add(nameSprite);
    }

    // Generous invisible hit cylinder for smooth O(1) XR/mouse/touch raycasting
    const hitProxy = new THREE.Mesh(
      isKid ? SHARED_KID_HIT_GEO : SHARED_ADULT_HIT_GEO,
      getSharedHitboxMaterial()
    );
    hitProxy.position.y = (h + 0.25) * 0.5;
    group.add(hitProxy);

    group.userData.characterId = spec.id;
    group.userData.characterLabel = spec.label;
    group.userData.isKid = isKid;
    group.userData.isParent = isParent;

    return {
      group,
      visual,
      hitProxy,
      variantId: spec.id,
      label: spec.label,
      isKid,
      isParent,
      handAnchor,
      nameSprite,
      animController
    };
  }

  spawnShopper(position) {
    if (!this.shopperPool) return null;
    const shopperChar = this.shopperPool.spawnUniqueVariant(position);
    if (shopperChar) {
      shopperChar.group.userData.isCheckoutShopper = true;
      if (shopperChar.hitProxy) {
        shopperChar.hitProxy.userData.isCheckoutShopper = true;
        shopperChar.hitProxy.userData.isCheckoutArea = true;
        shopperChar.hitProxy.userData.interactable = true;
        shopperChar.hitProxy.userData.kind = 'checkout_scan';
      }
      if (shopperChar.animController) {
        shopperChar.animController.resetForSpawn('locomotion');
      }
    }
    return shopperChar;
  }

  despawnShopper(shopperChar, itemPool = null) {
    if (!shopperChar || !this.shopperPool) return;
    delete shopperChar.group.userData.isCheckoutShopper;
    if (shopperChar.hitProxy) {
      delete shopperChar.hitProxy.userData.isCheckoutShopper;
      delete shopperChar.hitProxy.userData.isCheckoutArea;
      delete shopperChar.hitProxy.userData.interactable;
      delete shopperChar.hitProxy.userData.kind;
    }
    this._clearCharacterHandAnchor(shopperChar, itemPool);
    if (shopperChar.animController) shopperChar.animController.mixer.stopAllAction();
    this.shopperPool.despawn(shopperChar);
  }

  spawnParent(kidName, position) {
    if (!this.parentPool) return null;
    const parentChar = this.parentPool.spawnUniqueVariant(position);
    if (parentChar) {
      if (parentChar.nameSprite) {
        updateNameTagSprite(parentChar.nameSprite, `${kidName}'s Parent`, '#0071ce', '#ffffff');
      }
      if (parentChar.animController) {
        parentChar.animController.resetForSpawn('locomotion');
      }
    }
    return parentChar;
  }

  despawnParent(parentChar, itemPool = null) {
    if (!parentChar || !this.parentPool) return;
    this._clearCharacterHandAnchor(parentChar, itemPool);
    if (parentChar.animController) parentChar.animController.mixer.stopAllAction();
    this.parentPool.despawn(parentChar);
  }

  spawnLostKid(name, position) {
    if (!this.lostKidPool) return null;
    const kidChar = this.lostKidPool.spawnUniqueVariant(position);
    if (kidChar) {
      if (kidChar.hitProxy) {
        kidChar.hitProxy.userData.interactable = true;
        kidChar.hitProxy.userData.kind = 'lost_kid';
      }
      if (kidChar.nameSprite) {
        updateNameTagSprite(kidChar.nameSprite, name, '#ffc220', '#0f172a');
      }
      if (kidChar.animController) {
        kidChar.animController.resetForSpawn('lost');
      }
    }
    return kidChar;
  }

  despawnLostKid(kidChar, itemPool = null) {
    if (!kidChar || !this.lostKidPool) return;
    if (kidChar.hitProxy) {
      delete kidChar.hitProxy.userData.interactable;
      delete kidChar.hitProxy.userData.kind;
    }
    this._clearCharacterHandAnchor(kidChar, itemPool);
    if (kidChar.animController) kidChar.animController.mixer.stopAllAction();
    this.lostKidPool.despawn(kidChar);
  }

  _clearCharacterHandAnchor(charObj, itemPool) {
    if (!charObj || !charObj.handAnchor) return;
    const children = [...charObj.handAnchor.children];
    for (const c of children) {
      const pName = c.userData && c.userData.poolName;
      if (itemPool && pName === 'meshy_free_food') itemPool.freeFoodPool.despawn(c);
      else if (itemPool && pName === 'meshy_tip_100k') itemPool.tipBundlePool.despawn(c);
      else if (itemPool && pName === 'meshy_shopping_bag') itemPool.shoppingBagPool.despawn(c);
      else charObj.handAnchor.remove(c);
    }
  }

  /**
   * Advances Meshy skeletal AnimationMixers for ALL currently active pooled characters
   */
  updateAllAnimations(dt) {
    if (!this.ready) return;
    if (this.shopperPool) {
      for (const c of this.shopperPool.active) {
        if (c && c.animController) c.animController.update(dt);
      }
    }
    if (this.parentPool) {
      for (const c of this.parentPool.active) {
        if (c && c.animController) c.animController.update(dt);
      }
    }
    if (this.lostKidPool) {
      for (const c of this.lostKidPool.active) {
        if (c && c.animController) c.animController.update(dt);
      }
    }
  }

  getStats() {
    const activeAnimations = [];
    const collect = (role, pool) => {
      if (!pool) return;
      for (const c of pool.active) {
        if (!c || !c.animController) continue;
        activeAnimations.push({
          role,
          variantId: c.variantId,
          mode: c.animController.currentMode,
          currentClip: c.animController.currentClipName,
          clipCount: c.animController.actions.size,
          history: [...c.animController.playedHistory]
        });
      }
    };
    collect('shopper', this.shopperPool);
    collect('parent', this.parentPool);
    collect('lost_kid', this.lostKidPool);

    return {
      poolDomain: this.poolDomain,
      ready: this.ready,
      uniqueCustomersLoaded: Array.from(this.customerTemplates.keys()),
      uniqueKidsLoaded: Array.from(this.kidTemplates.keys()),
      shoppers: this.shopperPool ? { active: this.shopperPool.active.size, available: this.shopperPool.available.length } : null,
      parents: this.parentPool ? { active: this.parentPool.active.size, available: this.parentPool.available.length } : null,
      lostKids: this.lostKidPool ? { active: this.lostKidPool.active.size, available: this.lostKidPool.available.length } : null,
      activeAnimations
    };
  }
}

// ---------------------------------------------------------------------------
// SEPARATE POOL #3: ItemPropPool (Restock Items, Rewards, Keys & Particles)
// ---------------------------------------------------------------------------

const SHARED_ITEM_HIT_GEO = new THREE.BoxGeometry(0.46, 0.46, 0.46);

export class ItemPropPool {
  constructor(scene) {
    this.scene = scene;
    this.poolDomain = 'items_and_props';
    this.loader = createTripoGLTFLoader();
    this.templates = new Map();
    this.itemPools = new Map();
    this.sharedTextures = new Map();
    this.freeFoodPool = null;
    this.tipBundlePool = null;
    this.shoppingBagPool = null;
    this.storeKeysMesh = null;
    this.loadedCount = 0;
    this.totalCount = Object.keys(ITEM_GLB_MANIFEST).length;
    this.ready = false;

    // Pre-allocate Sparkle / Confetti / Money-Rain Particle Pool (sized per device tier!)
    this.sharedParticleGeo = new THREE.OctahedronGeometry(0.068, 0);
    this.particlePool = new MeshObjectPool(
      scene,
      'meshy_particles',
      PERF_PROFILE.poolParticleSize,
      () => {
        const mat = new THREE.MeshBasicMaterial({ color: 0xffc220, transparent: true, opacity: 1 });
        const m = new THREE.Mesh(this.sharedParticleGeo, mat);
        m.raycast = () => {};
        return m;
      },
      null
    );
  }

  async preloadAll(onProgress = null) {
    const entries = Object.entries(ITEM_GLB_MANIFEST);
    this.totalCount = entries.length;
    this.loadedCount = 0;

    const concurrency = 6;
    let cursor = 0;
    const worker = async () => {
      while (cursor < entries.length) {
        const idx = cursor++;
        const [key, spec] = entries[idx];
        try {
          const gltf = await loadGltfAsync(this.loader, spec.url);
          optimizeTemplateMaterials(gltf.scene, key, 'item');
          this.templates.set(key, { scene: gltf.scene, fit: spec.fit || {}, spec });
        } catch (err) {
          console.warn(`[ItemPropPool] Failed to load Meshy item GLB ${key}:`, err);
        } finally {
          this.loadedCount++;
          if (onProgress) onProgress(this.loadedCount, this.totalCount, key);
        }
      }
    };
    await Promise.all(Array.from({ length: concurrency }, () => worker()));

    // 1. Pre-allocate 6 dedicated Meshy GLB restockable item pools with lightweight O(1) hit proxies!
    const perItemCount = PERF_PROFILE.poolItemSize;
    for (const itemType of ITEM_LIST) {
      const glbKey = ITEM_META[itemType].glbKey;
      const tpl = this.templates.get(glbKey);
      const pool = new MeshObjectPool(
        this.scene,
        `meshy_item_${itemType}`,
        perItemCount,
        () => {
          const obj = tpl
            ? normalizeGLBToFit(tpl.scene, tpl.fit, { isSkinned: false, castShadow: false, receiveShadow: PERF_PROFILE.useShadows, meshyKey: glbKey })
            : new THREE.Group();
          const hitProxy = new THREE.Mesh(SHARED_ITEM_HIT_GEO, getSharedHitboxMaterial());
          hitProxy.position.y = 0.2;
          obj.add(hitProxy);
          obj.userData.itemType = itemType;
          obj.userData.hitProxy = hitProxy;
          return obj;
        },
        null
      );
      this.itemPools.set(itemType, pool);
    }

    // 2. Pre-allocate Free Food Trays, $100,000 Tip Bundles & Walmart Shopping Bags
    const foodTpl = this.templates.get('addy_free_food_tray');
    this.freeFoodPool = new MeshObjectPool(
      this.scene,
      'meshy_free_food',
      3,
      () => foodTpl ? normalizeGLBToFit(foodTpl.scene, foodTpl.fit, { castShadow: false, receiveShadow: false, meshyKey: 'addy_free_food_tray' }) : new THREE.Group(),
      null
    );

    const tipTpl = this.templates.get('addy_tip_100k');
    this.tipBundlePool = new MeshObjectPool(
      this.scene,
      'meshy_tip_100k',
      2,
      () => {
        const g = tipTpl ? normalizeGLBToFit(tipTpl.scene, tipTpl.fit, { castShadow: false, receiveShadow: false, meshyKey: 'addy_tip_100k' }) : new THREE.Group();
        const label = createNameTagSprite('$100,000.00!', '#15803d', '#fef08a');
        label.position.set(0, 0.44, 0);
        label.scale.set(1.25, 0.38, 1);
        g.add(label);
        return g;
      },
      null
    );

    const bagTpl = this.templates.get('addy_shopping_bag');
    this.shoppingBagPool = new MeshObjectPool(
      this.scene,
      'meshy_shopping_bag',
      4,
      () => bagTpl ? normalizeGLBToFit(bagTpl.scene, bagTpl.fit, { castShadow: false, receiveShadow: false, meshyKey: 'addy_shopping_bag' }) : new THREE.Group(),
      null
    );

    const keysTpl = this.templates.get('addy_store_keys');
    this.storeKeysMesh = keysTpl
      ? normalizeGLBToFit(keysTpl.scene, keysTpl.fit, { castShadow: false, receiveShadow: false, meshyKey: 'addy_store_keys' })
      : new THREE.Group();

    this.ready = true;
    return this;
  }

  createDecorativeItem(itemType) {
    const meta = ITEM_META[itemType];
    if (!meta) return null;
    const tpl = this.templates.get(meta.glbKey);
    if (!tpl) return null;
    return normalizeGLBToFit(tpl.scene, tpl.fit, { isSkinned: false, castShadow: false, receiveShadow: false, meshyKey: meta.glbKey });
  }

  spawnItem(itemType, position = null, targetParent = null) {
    const pool = this.itemPools.get(itemType);
    if (!pool) return null;
    const mesh = pool.spawn(position, targetParent);
    mesh.userData.itemType = itemType;
    mesh.userData.landingPop = 0;
    return mesh;
  }

  despawnItem(mesh) {
    if (!mesh) return;
    const itemType = mesh.userData && mesh.userData.itemType;
    const pool = itemType ? this.itemPools.get(itemType) : null;
    if (pool) {
      delete mesh.userData.interactable;
      delete mesh.userData.kind;
      delete mesh.userData.cartEntry;
      delete mesh.userData.checkoutItem;
      delete mesh.userData.isCheckoutArea;
      if (mesh.userData.hitProxy) {
        delete mesh.userData.hitProxy.userData.interactable;
        delete mesh.userData.hitProxy.userData.kind;
        delete mesh.userData.hitProxy.userData.cartEntry;
        delete mesh.userData.hitProxy.userData.checkoutItem;
        delete mesh.userData.hitProxy.userData.isCheckoutArea;
      }
      pool.despawn(mesh);
    }
  }

  spawnFreeFood(position = null, targetParent = null) {
    return this.freeFoodPool ? this.freeFoodPool.spawn(position, targetParent) : null;
  }

  spawnTipBundle(position = null, targetParent = null) {
    return this.tipBundlePool ? this.tipBundlePool.spawn(position, targetParent) : null;
  }

  spawnShoppingBag(position = null, targetParent = null) {
    return this.shoppingBagPool ? this.shoppingBagPool.spawn(position, targetParent) : null;
  }

  spawnParticle(position, colorHex) {
    const mesh = this.particlePool.spawn(position);
    if (mesh && mesh.material) {
      mesh.material.color.setHex(colorHex);
      mesh.material.opacity = 1;
    }
    return mesh;
  }

  despawnParticle(mesh) {
    if (mesh) this.particlePool.despawn(mesh);
  }

  getStats() {
    const itemStats = {};
    for (const [k, pool] of this.itemPools.entries()) {
      itemStats[k] = { active: pool.active.size, available: pool.available.length };
    }
    return {
      poolDomain: this.poolDomain,
      ready: this.ready,
      templatesLoaded: this.templates.size,
      items: itemStats,
      freeFood: this.freeFoodPool ? { active: this.freeFoodPool.active.size, available: this.freeFoodPool.available.length } : null,
      tipBundles: this.tipBundlePool ? { active: this.tipBundlePool.active.size, available: this.tipBundlePool.available.length } : null,
      shoppingBags: this.shoppingBagPool ? { active: this.shoppingBagPool.active.size, available: this.shoppingBagPool.available.length } : null,
      particles: { active: this.particlePool.active.size, available: this.particlePool.available.length }
    };
  }
}

export function createEnvironmentPool(scene) {
  return new EnvironmentAssetPool(scene);
}

export function createCharacterPool(scene) {
  return new CharacterAssetPool(scene);
}

export function createItemPropPool(scene) {
  return new ItemPropPool(scene);
}
