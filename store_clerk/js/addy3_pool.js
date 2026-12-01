/**
 * Calm Chess Games — Addy's Walmart Store Clerk XR (Tripo 3D Separate Asset Pools)
 * Duplicated & upgraded from addy_pool.js for store_clerk/addy3.html
 *
 * STRICTLY SEPARATED POOLS ARCHITECTURE:
 *  1. EnvironmentAssetPool — Dedicated GLTFLoader + MeshoptDecoder & pre-allocated sub-pools
 *     for all 16 Tripo GLB environment/store/parking-lot assets (gondolas, stock carts, checkout
 *     counter, service desk, PA mic, breakroom furniture, cars, shopping carts, trees, streetlamps, lunch foods).
 *  2. CharacterAssetPool   — Dedicated GLTFLoader + MeshoptDecoder & pre-allocated rigged pools
 *     for 4 unique Mixamo-rigged customers + 4 unique Mixamo-rigged kids + 40 retargeted Mixamo
 *     animation GLB clips driven by NonRepeatingAnimationController (zero clip repeats, zero character repeats!).
 *  3. ItemPropPool         — Dedicated GLTFLoader + MeshoptDecoder & pre-allocated pools for all
 *     6 restockable item types, Free Food trays, $100,000 tip bundles, shopping bags, store keys, and particles.
 */

import * as THREE from 'three';
import {
  ITEM_LIST,
  ITEM_META,
  ENVIRONMENT_GLB_MANIFEST,
  ITEM_GLB_MANIFEST,
  CUSTOMER_CHARACTER_MANIFEST,
  KID_CHARACTER_MANIFEST,
  createTripoGLTFLoader,
  normalizeGLBToFit,
  prepareInPlaceAnimationClip,
  NonRepeatingAnimationController,
  createNameTagSprite,
  updateNameTagSprite
} from './addy3_models.js';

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
      if (m.userData && m.userData.tripoAsset) continue;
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
 * Generic Pre-Allocated Three.js Object Pool with optional non-repeating variant selection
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
   * Spawns a pooled object guaranteeing it does NOT repeat the same variantId consecutively
   * and does not duplicate an active variant if other unique variants are available!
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
    // Also prefer variants not currently active on screen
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
// SEPARATE POOL #1: EnvironmentAssetPool (All 16 Tripo Environment GLBs)
// ---------------------------------------------------------------------------

const ENV_PREALLOC_COUNTS = {
  env_gondola_shelf: 10,
  env_stock_cart: 3,
  env_checkout_counter: 1,
  env_service_desk: 1,
  env_pa_mic: 1,
  env_bistro_table: 1,
  env_bar_stool: 2,
  env_car_sedan: 4,
  env_car_suv: 4,
  env_shopping_cart: 3,
  env_tree: 4,
  env_streetlamp: 4,
  prop_lunch_pizza: 1,
  prop_lunch_burger: 1,
  prop_lunch_donut: 1,
  prop_lunch_boba: 1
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

    // Load in controlled parallel chunks of 4 for crisp bandwidth utilization
    const concurrency = 4;
    let cursor = 0;

    const worker = async () => {
      while (cursor < entries.length) {
        const idx = cursor++;
        const [key, spec] = entries[idx];
        try {
          const gltf = await loadGltfAsync(this.loader, spec.url);
          gltf.scene.traverse((c) => {
            if (c.isMesh && c.material) {
              const mats = Array.isArray(c.material) ? c.material : [c.material];
              mats.forEach((m) => {
                m.userData = m.userData || {};
                m.userData.tripoAsset = key;
              });
            }
          });
          this.templates.set(key, { scene: gltf.scene, fit: spec.fit || {} });
        } catch (err) {
          console.warn(`[EnvironmentAssetPool] Failed to load ${key}:`, err);
        } finally {
          this.loadedCount++;
          if (onProgress) onProgress(this.loadedCount, this.totalCount, key);
        }
      }
    };

    await Promise.all(Array.from({ length: concurrency }, () => worker()));

    // Pre-allocate all environment sub-pools so scene hydration has zero runtime GLB clones!
    for (const [key, count] of Object.entries(ENV_PREALLOC_COUNTS)) {
      const tpl = this.templates.get(key);
      if (!tpl) continue;
      const pool = new MeshObjectPool(
        this.scene,
        `tripo_env_${key}`,
        count,
        () => {
          const obj = normalizeGLBToFit(tpl.scene, tpl.fit, {
            isSkinned: false,
            castShadow: true,
            receiveShadow: true
          });
          obj.userData.tripoEnvKey = key;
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
// SEPARATE POOL #2: CharacterAssetPool (4 Unique Customers + 4 Unique Kids + 40 Mixamo Clips)
// ---------------------------------------------------------------------------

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
    this.totalFiles = 0;
    this.ready = false;
  }

  async preloadAll(onProgress = null) {
    const allSpecs = [
      ...CUSTOMER_CHARACTER_MANIFEST.map((s) => ({ kind: 'customer', spec: s })),
      ...KID_CHARACTER_MANIFEST.map((s) => ({ kind: 'kid', spec: s }))
    ];

    // Total GLB files = 8 rigged models + 40 retargeted animation clips = 48 GLBs
    this.totalFiles = allSpecs.reduce((acc, item) => acc + 1 + Object.keys(item.spec.clips).length, 0);
    this.loadedFiles = 0;

    const loadCharacterBundle = async ({ kind, spec }) => {
      const gltf = await loadGltfAsync(this.loader, spec.url);
      gltf.scene.traverse((c) => {
        if (c.isMesh && c.material) {
          const mats = Array.isArray(c.material) ? c.material : [c.material];
          mats.forEach((m) => {
            m.userData = m.userData || {};
            m.userData.tripoAsset = spec.id;
          });
        }
      });
      this.loadedFiles++;
      if (onProgress) onProgress(this.loadedFiles, this.totalFiles, spec.id);

      const clipMap = {};
      const clipEntries = Object.entries(spec.clips);
      await Promise.all(
        clipEntries.map(async ([clipName, clipUrl]) => {
          try {
            const animGltf = await loadGltfAsync(this.loader, clipUrl);
            if (animGltf.animations && animGltf.animations.length > 0) {
              clipMap[clipName] = prepareInPlaceAnimationClip(animGltf.animations[0], clipName);
            }
          } catch (err) {
            console.warn(`[CharacterAssetPool] Failed to load clip ${spec.id}/${clipName}:`, err);
          } finally {
            this.loadedFiles++;
            if (onProgress) onProgress(this.loadedFiles, this.totalFiles, `${spec.id}_${clipName}`);
          }
        })
      );

      const bundle = { spec, scene: gltf.scene, clipMap };
      if (kind === 'customer') this.customerTemplates.set(spec.id, bundle);
      else this.kidTemplates.set(spec.id, bundle);
    };

    // Load 2 full character bundles at a time (each loads its 5 clips in parallel)
    const concurrency = 2;
    let cursor = 0;
    const worker = async () => {
      while (cursor < allSpecs.length) {
        const idx = cursor++;
        try {
          await loadCharacterBundle(allSpecs[idx]);
        } catch (err) {
          console.warn(`[CharacterAssetPool] Character load error:`, err);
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
      'tripo_char_shopper',
      customerList.length,
      (idx) => this._buildRiggedCharacterInstance(customerList[idx % customerList.length], { isKid: false, name: '' }),
      null
    );

    // Pre-allocate ALL 4 unique Parent Customers in parentPool
    this.parentPool = new MeshObjectPool(
      this.scene,
      'tripo_char_parent',
      customerList.length,
      (idx) => this._buildRiggedCharacterInstance(customerList[idx % customerList.length], { isKid: false, isParent: true, name: 'Parent' }),
      null
    );

    // Pre-allocate ALL 4 unique Lost Kids in lostKidPool
    this.lostKidPool = new MeshObjectPool(
      this.scene,
      'tripo_char_lost_kid',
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
      { isSkinned: true, castShadow: true, receiveShadow: true }
    );
    group.add(visual);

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

    // Generous invisible hit cylinder for smooth XR/mouse raycasting on lost kids
    const hitProxy = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, h + 0.25, 10),
      new THREE.MeshBasicMaterial({ visible: false })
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
    if (shopperChar && shopperChar.animController) {
      shopperChar.animController.resetForSpawn('locomotion');
    }
    return shopperChar;
  }

  despawnShopper(shopperChar, itemPool = null) {
    if (!shopperChar || !this.shopperPool) return;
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
    this._clearCharacterHandAnchor(kidChar, itemPool);
    if (kidChar.animController) kidChar.animController.mixer.stopAllAction();
    this.lostKidPool.despawn(kidChar);
  }

  _clearCharacterHandAnchor(charObj, itemPool) {
    if (!charObj || !charObj.handAnchor) return;
    const children = [...charObj.handAnchor.children];
    for (const c of children) {
      const pName = c.userData && c.userData.poolName;
      if (itemPool && pName === 'tripo_free_food') itemPool.freeFoodPool.despawn(c);
      else if (itemPool && pName === 'tripo_tip_100k') itemPool.tipBundlePool.despawn(c);
      else if (itemPool && pName === 'tripo_shopping_bag') itemPool.shoppingBagPool.despawn(c);
      else charObj.handAnchor.remove(c);
    }
  }

  /**
   * Advances Mixamo skeletal AnimationMixers for ALL currently active pooled characters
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

    // Pre-allocate 120 Sparkle / Confetti / Money-Rain Particle Pool immediately
    this.sharedParticleGeo = new THREE.OctahedronGeometry(0.068, 0);
    this.particlePool = new MeshObjectPool(
      scene,
      'tripo_particles',
      120,
      () => {
        const mat = new THREE.MeshBasicMaterial({ color: 0xffc220, transparent: true, opacity: 1 });
        return new THREE.Mesh(this.sharedParticleGeo, mat);
      },
      null
    );
  }

  async preloadAll(onProgress = null) {
    const entries = Object.entries(ITEM_GLB_MANIFEST);
    this.totalCount = entries.length;
    this.loadedCount = 0;

    const concurrency = 4;
    let cursor = 0;
    const worker = async () => {
      while (cursor < entries.length) {
        const idx = cursor++;
        const [key, spec] = entries[idx];
        try {
          const gltf = await loadGltfAsync(this.loader, spec.url);
          gltf.scene.traverse((c) => {
            if (c.isMesh && c.material) {
              const mats = Array.isArray(c.material) ? c.material : [c.material];
              mats.forEach((m) => {
                m.userData = m.userData || {};
                m.userData.tripoAsset = key;
              });
            }
          });
          this.templates.set(key, { scene: gltf.scene, fit: spec.fit || {} });
        } catch (err) {
          console.warn(`[ItemPropPool] Failed to load ${key}:`, err);
        } finally {
          this.loadedCount++;
          if (onProgress) onProgress(this.loadedCount, this.totalCount, key);
        }
      }
    };
    await Promise.all(Array.from({ length: concurrency }, () => worker()));

    // 1. Pre-allocate 6 dedicated Tripo GLB restockable item pools (14 instances each = 84 ready items!)
    for (const itemType of ITEM_LIST) {
      const glbKey = ITEM_META[itemType].glbKey;
      const tpl = this.templates.get(glbKey);
      const pool = new MeshObjectPool(
        this.scene,
        `tripo_item_${itemType}`,
        14,
        () => {
          const obj = tpl
            ? normalizeGLBToFit(tpl.scene, tpl.fit, { isSkinned: false, castShadow: true, receiveShadow: true })
            : new THREE.Group();
          obj.userData.itemType = itemType;
          return obj;
        },
        null
      );
      this.itemPools.set(itemType, pool);
    }

    // 2. Pre-allocate Free Food Trays, $100,000 Tip Bundles & Walmart Shopping Bags
    const foodTpl = this.templates.get('prop_free_food_tray');
    this.freeFoodPool = new MeshObjectPool(
      this.scene,
      'tripo_free_food',
      4,
      () => foodTpl ? normalizeGLBToFit(foodTpl.scene, foodTpl.fit, { castShadow: true }) : new THREE.Group(),
      null
    );

    const tipTpl = this.templates.get('prop_tip_100k');
    this.tipBundlePool = new MeshObjectPool(
      this.scene,
      'tripo_tip_100k',
      3,
      () => {
        const g = tipTpl ? normalizeGLBToFit(tipTpl.scene, tipTpl.fit, { castShadow: true }) : new THREE.Group();
        const label = createNameTagSprite('$100,000.00!', '#15803d', '#fef08a');
        label.position.set(0, 0.44, 0);
        label.scale.set(1.25, 0.38, 1);
        g.add(label);
        return g;
      },
      null
    );

    const bagTpl = this.templates.get('prop_shopping_bag');
    this.shoppingBagPool = new MeshObjectPool(
      this.scene,
      'tripo_shopping_bag',
      5,
      () => bagTpl ? normalizeGLBToFit(bagTpl.scene, bagTpl.fit, { castShadow: true }) : new THREE.Group(),
      null
    );

    const keysTpl = this.templates.get('prop_store_keys');
    this.storeKeysMesh = keysTpl
      ? normalizeGLBToFit(keysTpl.scene, keysTpl.fit, { castShadow: false })
      : new THREE.Group();

    this.ready = true;
    return this;
  }

  createDecorativeItem(itemType) {
    const meta = ITEM_META[itemType];
    if (!meta) return null;
    const tpl = this.templates.get(meta.glbKey);
    if (!tpl) return null;
    return normalizeGLBToFit(tpl.scene, tpl.fit, { isSkinned: false, castShadow: false, receiveShadow: true });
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
