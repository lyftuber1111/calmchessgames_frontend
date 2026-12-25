import * as THREE from 'three';

export interface MergeStaticOptions {
  /** Mesh/Object names whose subtrees must stay separate for runtime animation. */
  keepNames?: ReadonlySet<string>;
  /** Specific Object3D instances whose subtrees must stay separate. */
  keepObjects?: ReadonlySet<THREE.Object3D>;
}

function concatAttribute(
  geometries: THREE.BufferGeometry[],
  attrName: 'position' | 'normal' | 'uv',
  itemSize: number,
  totalVerts: number,
): THREE.BufferAttribute {
  const out = new Float32Array(totalVerts * itemSize);
  let offset = 0;
  for (const g of geometries) {
    const attr = g.getAttribute(attrName);
    const vCount = g.getAttribute('position').count;
    if (attr) {
      if (attr.array instanceof Float32Array && !(attr as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute) {
        out.set(attr.array.subarray(0, vCount * itemSize), offset);
      } else {
        for (let i = 0; i < vCount; i++) {
          const base = offset + i * itemSize;
          out[base] = attr.getX(i);
          if (itemSize >= 2) out[base + 1] = attr.getY(i);
          if (itemSize >= 3) out[base + 2] = attr.getZ(i);
        }
      }
    }
    offset += vCount * itemSize;
  }
  return new THREE.BufferAttribute(out, itemSize);
}

function mergeNonIndexedGeometries(geometries: THREE.BufferGeometry[], includeNormalsAndUv: boolean): THREE.BufferGeometry {
  let totalVerts = 0;
  let anyUv = false;
  for (const g of geometries) {
    const pos = g.getAttribute('position');
    if (!pos) continue;
    totalVerts += pos.count;
    if (g.getAttribute('uv')) anyUv = true;
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', concatAttribute(geometries, 'position', 3, totalVerts));
  if (includeNormalsAndUv) {
    merged.setAttribute('normal', concatAttribute(geometries, 'normal', 3, totalVerts));
    if (anyUv) {
      merged.setAttribute('uv', concatAttribute(geometries, 'uv', 2, totalVerts));
    }
  }
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Merges static child Meshes and LineSegments under `root` grouped by Material instance.
 * Preserves any subtrees named in `keepNames` or listed in `keepObjects` for runtime animation.
 * Dramatically cuts WebGL draw calls while keeping 100% identical geometry and materials.
 */
export function mergeStaticMeshesByMaterial(root: THREE.Object3D, options: MergeStaticOptions = {}): void {
  const keepNames = options.keepNames;
  const keepObjects = options.keepObjects;

  root.updateMatrixWorld(true);
  const rootInv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const relMatrix = new THREE.Matrix4();

  const meshBuckets = new Map<THREE.Material, { geos: THREE.BufferGeometry[]; castShadow: boolean; receiveShadow: boolean }>();
  const lineBuckets = new Map<THREE.Material, { geos: THREE.BufferGeometry[]; renderOrder: number }>();
  const toRemove: THREE.Object3D[] = [];

  const isKeptSubtree = (obj: THREE.Object3D): boolean => {
    let cur: THREE.Object3D | null = obj;
    while (cur && cur !== root) {
      if (keepObjects?.has(cur)) return true;
      if (keepNames && cur.name && keepNames.has(cur.name)) return true;
      cur = cur.parent;
    }
    return false;
  };

  // First pass: collect mergeable meshes & line segments
  const allCandidates: THREE.Object3D[] = [];
  root.traverse((obj) => {
    if (obj === root) return;
    if (isKeptSubtree(obj)) return;
    allCandidates.push(obj);
  });

  // Never remove an object that is an ancestor of a kept object
  const protectedAncestors = new Set<THREE.Object3D>();
  root.traverse((obj) => {
    if (obj === root) return;
    if (isKeptSubtree(obj)) {
      let p = obj.parent;
      while (p && p !== root) {
        protectedAncestors.add(p);
        p = p.parent;
      }
    }
  });

  for (const obj of allCandidates) {
    if (protectedAncestors.has(obj)) continue;

    if ((obj as THREE.LineSegments).isLineSegments) {
      const line = obj as THREE.LineSegments;
      if (Array.isArray(line.material) || !line.geometry) continue;
      const baseGeo = line.geometry.index ? line.geometry.toNonIndexed() : line.geometry.clone();
      relMatrix.multiplyMatrices(rootInv, line.matrixWorld);
      baseGeo.applyMatrix4(relMatrix);
      let bucket = lineBuckets.get(line.material);
      if (!bucket) {
        bucket = { geos: [], renderOrder: line.renderOrder };
        lineBuckets.set(line.material, bucket);
      }
      bucket.geos.push(baseGeo);
      toRemove.push(line);
      continue;
    }

    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      if (Array.isArray(mesh.material) || !mesh.geometry) continue;
      const baseGeo = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      if (!baseGeo.getAttribute('normal')) {
        baseGeo.computeVertexNormals();
      }
      relMatrix.multiplyMatrices(rootInv, mesh.matrixWorld);
      baseGeo.applyMatrix4(relMatrix);
      let bucket = meshBuckets.get(mesh.material);
      if (!bucket) {
        bucket = { geos: [], castShadow: false, receiveShadow: false };
        meshBuckets.set(mesh.material, bucket);
      }
      bucket.geos.push(baseGeo);
      if (mesh.castShadow) bucket.castShadow = true;
      if (mesh.receiveShadow) bucket.receiveShadow = true;
      toRemove.push(mesh);
    }
  }

  for (const obj of toRemove) {
    obj.parent?.remove(obj);
  }

  for (const [mat, bucket] of meshBuckets.entries()) {
    if (bucket.geos.length === 0) continue;
    const mergedGeo = mergeNonIndexedGeometries(bucket.geos, true);
    for (const g of bucket.geos) g.dispose();
    const mergedMesh = new THREE.Mesh(mergedGeo, mat);
    mergedMesh.castShadow = bucket.castShadow;
    mergedMesh.receiveShadow = bucket.receiveShadow;
    root.add(mergedMesh);
  }

  for (const [mat, bucket] of lineBuckets.entries()) {
    if (bucket.geos.length === 0) continue;
    const mergedGeo = mergeNonIndexedGeometries(bucket.geos, false);
    for (const g of bucket.geos) g.dispose();
    const mergedLines = new THREE.LineSegments(mergedGeo, mat);
    mergedLines.renderOrder = bucket.renderOrder;
    root.add(mergedLines);
  }
}
