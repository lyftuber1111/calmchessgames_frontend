import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createGunshipModel } from './gunship';
import { mergeStaticMeshesByMaterial } from './meshMerge';
import { applyFresnelRim, createProceduralPbrPack, type ProceduralPbrPack } from './textures';

export type ModelKey = 'mech' | 'turret' | 'drone' | 'missile' | 'boss';

export interface LoadedAssets {
  models: Record<ModelKey, THREE.Group>;
  deckColor: THREE.Texture;
  deckNormal: THREE.Texture;
  deckRoughness: THREE.Texture;
  pbr: ProceduralPbrPack;
}

const MODEL_PATHS: Record<ModelKey, string> = {
  mech: 'assets/models/mech_suit.glb',
  turret: 'assets/models/turret_hardpoint.glb',
  drone: 'assets/models/shield_drone.glb',
  missile: 'assets/models/homing_missile.glb',
  boss: 'assets/models/boss_dreadnought.glb',
};

const EDGE_COLORS: Record<ModelKey, number> = {
  mech: 0x00f0ff,
  turret: 0x6ecbff,
  drone: 0x5ce8ff,
  missile: 0xff6b2b,
  boss: 0x00e5ff,
};

const FRESNEL_COLORS: Record<ModelKey, number> = {
  mech: 0x00f0ff,
  turret: 0x70d8ff,
  drone: 0x5ad8ff,
  missile: 0xff7a33,
  boss: 0x4de8ff,
};

function enhanceModelMaterials(root: THREE.Object3D, key: ModelKey, pbr: ProceduralPbrPack): void {
  const lineMat = new THREE.LineBasicMaterial({
    color: EDGE_COLORS[key],
    transparent: true,
    opacity: key === 'boss' ? 0.3 : key === 'mech' ? 0.42 : 0.34,
  });
  const meshes: THREE.Mesh[] = [];
  root.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      meshes.push(child as THREE.Mesh);
    }
  });
  for (const mesh of meshes) {
    mesh.castShadow = key !== 'missile';
    mesh.receiveShadow = true;

    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      if (m instanceof THREE.MeshStandardMaterial || m instanceof THREE.MeshPhysicalMaterial) {
        if (key === 'mech') {
          // Keep center back-chassis dark brushed gunmetal (#161C28) so silhouette never blinds camera
          if (!m.emissive || (m.emissive.r + m.emissive.g + m.emissive.b) < 0.35) {
            m.color.setHex(0x1e2738);
            m.map = pbr.titaniumAlbedo;
            m.normalMap = pbr.titaniumNormal;
            m.roughnessMap = pbr.titaniumRoughness;
            m.metalness = 0.78;
            m.roughness = 0.32;
          }
        } else if (key === 'turret' || key === 'boss') {
          if (!m.emissive || (m.emissive.r + m.emissive.g + m.emissive.b) < 0.35) {
            m.color.multiply(new THREE.Color(0x6e7b94));
            m.normalMap = pbr.titaniumNormal;
            m.roughnessMap = pbr.titaniumRoughness;
            m.metalness = Math.max(m.metalness, 0.72);
          }
        }
        applyFresnelRim(m, FRESNEL_COLORS[key], 3.5, 0.35, `fresnel_${key}`);
      }
    }

    const edges = new THREE.EdgesGeometry(mesh.geometry, 32);
    const lines = new THREE.LineSegments(edges, lineMat);
    lines.renderOrder = 1;
    mesh.add(lines);
  }
}

function makeFallbackModel(key: ModelKey, pbr: ProceduralPbrPack): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: key === 'mech' ? 0x161c28 : 0x1e273a,
    map: pbr.titaniumAlbedo,
    normalMap: pbr.titaniumNormal,
    roughnessMap: pbr.titaniumRoughness,
    metalness: 0.75,
    roughness: 0.32,
  });
  const geo =
    key === 'boss'
      ? new THREE.BoxGeometry(16, 8, 8)
      : key === 'missile'
        ? new THREE.ConeGeometry(0.35, 1.8, 6)
        : new THREE.BoxGeometry(1.4, 1.6, 1.4);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = key === 'boss' ? 4 : 0.8;
  g.add(mesh);
  enhanceModelMaterials(g, key, pbr);
  return g;
}

function normalizeGrounded(scene: THREE.Group, targetHeight: number): THREE.Group {
  const wrapper = new THREE.Group();
  wrapper.add(scene);
  const box = new THREE.Box3().setFromObject(scene);
  const size = new THREE.Vector3();
  box.getSize(size);
  const h = Math.max(size.y, 0.001);
  const scale = targetHeight / h;
  scene.scale.setScalar(scale);

  const box2 = new THREE.Box3().setFromObject(scene);
  const center = new THREE.Vector3();
  box2.getCenter(center);
  scene.position.x -= center.x;
  scene.position.z -= center.z;
  scene.position.y -= box2.min.y;
  return wrapper;
}

// Calibrated consistent world units in meters:
// Player Flight Suit: 1.8m tall (x ~2.1m wingspan), Drones ~1.4-2.0m wide, Bosses ~14-18m wide
const TARGET_HEIGHTS: Record<ModelKey, number> = {
  mech: 1.8,
  turret: 1.75,
  drone: 1.05,
  missile: 0.65,
  boss: 10.5,
};

export async function loadGameAssets(): Promise<LoadedAssets> {
  const gltfLoader = new GLTFLoader();
  const texLoader = new THREE.TextureLoader();
  const pbr = createProceduralPbrPack();

  const loadTex = (url: string, isSRGB: boolean): Promise<THREE.Texture> =>
    new Promise((resolve) => {
      texLoader.load(
        url,
        (tex) => {
          tex.wrapS = THREE.RepeatWrapping;
          tex.wrapT = THREE.RepeatWrapping;
          tex.repeat.set(4, 14);
          if (isSRGB) tex.colorSpace = THREE.SRGBColorSpace;
          resolve(tex);
        },
        undefined,
        () => {
          const fallback = isSRGB ? pbr.titaniumAlbedo.clone() : pbr.titaniumRoughness.clone();
          fallback.repeat.set(4, 14);
          fallback.needsUpdate = true;
          resolve(fallback);
        },
      );
    });

  const loadModel = (key: ModelKey): Promise<THREE.Group> =>
    new Promise((resolve) => {
      gltfLoader.load(
        MODEL_PATHS[key],
        (gltf) => {
          const normalized = normalizeGrounded(gltf.scene, TARGET_HEIGHTS[key]);
          enhanceModelMaterials(normalized, key, pbr);
          // Merge static sub-meshes & edge lines by material -> cuts 40+ draw calls per model down to 2-4!
          mergeStaticMeshesByMaterial(normalized);
          resolve(normalized);
        },
        undefined,
        () => {
          resolve(makeFallbackModel(key, pbr));
        },
      );
    });

  const [mech, turret, missile, boss, deckColor, deckNormal, deckRoughness] = await Promise.all([
    loadModel('mech'),
    loadModel('turret'),
    loadModel('missile'),
    loadModel('boss'),
    loadTex('assets/textures/deck_hull.png', true),
    loadTex('assets/textures/deck_hull_normal.png', false),
    loadTex('assets/textures/deck_hull_roughness.png', false),
  ]);
  const drone = createGunshipModel();

  return {
    models: { mech, turret, drone, missile, boss },
    deckColor,
    deckNormal,
    deckRoughness,
    pbr,
  };
}

export function cloneAssetModel(assets: LoadedAssets, key: ModelKey): THREE.Group {
  return assets.models[key].clone(true);
}
