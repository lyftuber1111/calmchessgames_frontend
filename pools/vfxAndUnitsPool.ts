import * as THREE from 'three';
import {
  buildAegis04GroundTank,
  buildHelios09ArtilleryPiece,
  buildRailStriderSkimmer,
  type AegisTankRig,
  type HeliosArtilleryRig,
  type RailStriderRig,
} from '../src/proceduralCharacters';
import { mergeStaticMeshesByMaterial } from '../src/meshMerge';
import { POOL_PARK_Y } from './poolCore';

interface SparkSlot {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  scaleStart: number;
  scaleEnd: number;
}

interface ShockSlot {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  scaleStart: number;
  scaleEnd: number;
}

interface HexRingSlot {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  scaleStart: number;
  scaleEnd: number;
}

interface DodgeGhostSlot {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
}

interface RailBeamSlot {
  active: boolean;
  group: THREE.Group;
  sideCores: THREE.Mesh[];
  sideHalos: THREE.Mesh[];
  life: number;
  maxLife: number;
}

interface VentConeSlot {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  scaleStart: number;
  scaleEnd: number;
  moveZ: number;
}

interface HexBreachSlot {
  active: boolean;
  group: THREE.Group;
  outerRing: THREE.Mesh;
  innerCore: THREE.Mesh;
  outerMat: THREE.MeshBasicMaterial;
  innerMat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  followZSpeed: number;
}

interface HexShardSlot {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Euler;
  rotVel: THREE.Vector3;
  life: number;
  maxLife: number;
  scale: number;
}

const SPARK_POOL_CAPACITY = 144;
const HEX_SHARD_CAPACITY = 96;
const BOLT_INSTANCE_CAPACITY = 256;
const ENEMY_BOLT_INSTANCE_CAPACITY = 64;
const SHOCK_POOL_CAPACITY = 12;
const HEX_RING_POOL_CAPACITY = 24;
const DODGE_GHOST_CAPACITY = 10;
const RAIL_BEAM_CAPACITY = 4;
const VENT_CONE_CAPACITY = 3;
const HEX_BREACH_CAPACITY = 6;
const RIBBON_SEGMENTS = 30;
const RIBBON_HALF_WIDTH = 0.44;

/**
 * Zero-allocation, zero-VRAM-leak VFX Pool parked at y = -10000 when inactive.
 * - Renders up to 144 active spark particles in ONE SINGLE InstancedMesh draw call.
 * - Pre-allocates shockwaves, hex disintegration rings, dodge ghosts, rail beams, and thermal vent cones.
 */
export class VfxPool {
  private readonly sparkMesh: THREE.InstancedMesh;
  private readonly sparkSlots: SparkSlot[] = [];
  private sparkCursor = 0;
  private sparkActiveCount = 0;

  // Prompt c: Hexagonal Visual-Effect Explosion Shards (batched THREE.InstancedMesh -> 1 draw call!)
  private readonly hexShardMesh: THREE.InstancedMesh;
  private readonly hexShardSlots: HexShardSlot[] = [];
  private hexShardCursor = 0;
  private hexShardActiveCount = 0;

  // Batched THREE.InstancedMesh for Player (core + glowing plasma halo) & Enemy Projectile Bolts
  private readonly boltInstancedMesh: THREE.InstancedMesh;
  private readonly boltHaloInstancedMesh: THREE.InstancedMesh;
  private boltInstancePrevCount = 0;
  private readonly enemyBoltInstancedMesh: THREE.InstancedMesh;
  private readonly enemyBoltRingInstancedMesh: THREE.InstancedMesh;
  private enemyBoltInstancePrevCount = 0;

  private readonly shockSlots: ShockSlot[] = [];
  private readonly hexRingSlots: HexRingSlot[] = [];
  private readonly dodgeGhostSlots: DodgeGhostSlot[] = [];
  private readonly railBeamSlots: RailBeamSlot[] = [];
  private readonly ventConeSlots: VentConeSlot[] = [];
  private readonly hexBreachSlots: HexBreachSlot[] = [];

  // Prompt a: Twin Glowing Cyan Ion-Ribbon Trails (modeled from FLUX.2 plasma_drift_ion_ribbon_trails_0.png)
  // with subtle ~2px neon-white electricity arcs (never blowing out the rich cyan ribbon!)
  private readonly ribbonMeshes: THREE.Mesh[] = [];
  private readonly ribbonPositions: Float32Array[] = [];
  private readonly ribbonCenters: Float32Array[] = [];
  private readonly ribbonArcLines: THREE.Line[] = [];
  private readonly ribbonArcPositions: Float32Array[] = [];
  private readonly ribbonMat: THREE.ShaderMaterial;
  private readonly ribbonArcMat: THREE.LineBasicMaterial;
  private ribbonFade = 0;
  private ribbonSeeded = false;
  private ribbonElapsed = 0;

  private readonly sharedSparkGeo: THREE.OctahedronGeometry;
  private readonly sharedSparkMat: THREE.MeshBasicMaterial;
  private readonly sharedShockGeo: THREE.SphereGeometry;
  private readonly sharedHexRingGeo: THREE.RingGeometry;
  private readonly sharedDodgeGeo: THREE.OctahedronGeometry;
  private readonly sharedRailCoreGeo: THREE.CylinderGeometry;
  private readonly sharedRailHaloGeo: THREE.CylinderGeometry;
  private readonly sharedRailCoreMat: THREE.MeshBasicMaterial;
  private readonly sharedRailHaloMat: THREE.MeshBasicMaterial;
  private readonly sharedVentConeGeo: THREE.ConeGeometry;

  // Scratch math objects (zero per-frame GC allocations)
  private readonly dummyObj = new THREE.Object3D();
  private readonly tmpColor = new THREE.Color();
  private readonly tmpUp = new THREE.Vector3(0, 1, 0);
  private readonly tmpMid = new THREE.Vector3();

  constructor(scene: THREE.Scene) {
    // 1. Instanced Spark Particle Pool (1 draw call for all 144 sparks!)
    this.sharedSparkGeo = new THREE.OctahedronGeometry(0.26, 0);
    this.sharedSparkMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.sparkMesh = new THREE.InstancedMesh(this.sharedSparkGeo, this.sharedSparkMat, SPARK_POOL_CAPACITY);
    this.sparkMesh.frustumCulled = false;
    this.sparkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    this.dummyObj.position.set(0, POOL_PARK_Y, 0);
    this.dummyObj.scale.set(0, 0, 0);
    this.dummyObj.updateMatrix();

    for (let i = 0; i < SPARK_POOL_CAPACITY; i++) {
      this.sparkMesh.setMatrixAt(i, this.dummyObj.matrix);
      this.sparkMesh.setColorAt(i, this.tmpColor.setHex(0x00f5ff));
      this.sparkSlots.push({
        active: false,
        pos: new THREE.Vector3(0, POOL_PARK_Y, 0),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.3,
        scaleStart: 0.75,
        scaleEnd: 0.05,
      });
    }
    this.sparkMesh.instanceMatrix.needsUpdate = true;
    if (this.sparkMesh.instanceColor) this.sparkMesh.instanceColor.needsUpdate = true;
    this.sparkMesh.visible = false;
    scene.add(this.sparkMesh);

    // 1b. Instanced Hexagonal VFX Explosion Shards Pool (1 draw call for all 96 hex shards!)
    const hexShardGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.08, 6);
    const hexShardMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.hexShardMesh = new THREE.InstancedMesh(hexShardGeo, hexShardMat, HEX_SHARD_CAPACITY);
    this.hexShardMesh.frustumCulled = false;
    this.hexShardMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < HEX_SHARD_CAPACITY; i++) {
      this.hexShardMesh.setMatrixAt(i, this.dummyObj.matrix);
      this.hexShardMesh.setColorAt(i, this.tmpColor.setHex(0x00f5ff));
      this.hexShardSlots.push({
        active: false,
        pos: new THREE.Vector3(0, POOL_PARK_Y, 0),
        vel: new THREE.Vector3(),
        rot: new THREE.Euler(),
        rotVel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.55,
        scale: 1.0,
      });
    }
    this.hexShardMesh.instanceMatrix.needsUpdate = true;
    if (this.hexShardMesh.instanceColor) this.hexShardMesh.instanceColor.needsUpdate = true;
    this.hexShardMesh.visible = false;
    scene.add(this.hexShardMesh);

    // 1c. Dual-Layer HDR Glowing Player Projectile Bolts (white-hot core + wide additive neon plasma halo!)
    const instBoltGeo = new THREE.BoxGeometry(0.28, 0.24, 3.6);
    const instBoltMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xffffff).multiplyScalar(1.45),
      toneMapped: false,
    });
    this.boltInstancedMesh = new THREE.InstancedMesh(instBoltGeo, instBoltMat, BOLT_INSTANCE_CAPACITY);
    this.boltInstancedMesh.frustumCulled = false;
    this.boltInstancedMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    const haloBoltGeo = new THREE.BoxGeometry(0.68, 0.52, 4.4);
    const haloBoltMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      toneMapped: false,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.boltHaloInstancedMesh = new THREE.InstancedMesh(haloBoltGeo, haloBoltMat, BOLT_INSTANCE_CAPACITY);
    this.boltHaloInstancedMesh.frustumCulled = false;
    this.boltHaloInstancedMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    for (let i = 0; i < BOLT_INSTANCE_CAPACITY; i++) {
      this.boltInstancedMesh.setMatrixAt(i, this.dummyObj.matrix);
      this.boltInstancedMesh.setColorAt(i, this.tmpColor.setHex(0xe8ffff));
      this.boltHaloInstancedMesh.setMatrixAt(i, this.dummyObj.matrix);
      this.boltHaloInstancedMesh.setColorAt(i, this.tmpColor.setHex(0x00f5ff));
    }
    this.boltInstancedMesh.count = 0;
    this.boltHaloInstancedMesh.count = 0;
    this.boltInstancedMesh.instanceMatrix.needsUpdate = true;
    this.boltHaloInstancedMesh.instanceMatrix.needsUpdate = true;
    if (this.boltInstancedMesh.instanceColor) this.boltInstancedMesh.instanceColor.needsUpdate = true;
    if (this.boltHaloInstancedMesh.instanceColor) this.boltHaloInstancedMesh.instanceColor.needsUpdate = true;
    this.boltInstancedMesh.visible = false;
    this.boltHaloInstancedMesh.visible = false;
    scene.add(this.boltInstancedMesh, this.boltHaloInstancedMesh);

    // 1d. Batched THREE.InstancedMesh for Enemy Projectile Bolts + Homing Rings (2 draw calls total!)
    const eBoltGeo = new THREE.ConeGeometry(0.28, 1.18, 4).rotateX(Math.PI / 2);
    const eBoltMat = new THREE.MeshBasicMaterial({ color: 0xff1e7a, toneMapped: false });
    this.enemyBoltInstancedMesh = new THREE.InstancedMesh(eBoltGeo, eBoltMat, ENEMY_BOLT_INSTANCE_CAPACITY);
    this.enemyBoltInstancedMesh.frustumCulled = false;
    this.enemyBoltInstancedMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    const eRingGeo = new THREE.RingGeometry(0.42, 0.54, 4);
    const eRingMat = new THREE.MeshBasicMaterial({ color: 0xffc824, side: THREE.DoubleSide });
    this.enemyBoltRingInstancedMesh = new THREE.InstancedMesh(eRingGeo, eRingMat, ENEMY_BOLT_INSTANCE_CAPACITY);
    this.enemyBoltRingInstancedMesh.frustumCulled = false;
    this.enemyBoltRingInstancedMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    for (let i = 0; i < ENEMY_BOLT_INSTANCE_CAPACITY; i++) {
      this.enemyBoltInstancedMesh.setMatrixAt(i, this.dummyObj.matrix);
      this.enemyBoltRingInstancedMesh.setMatrixAt(i, this.dummyObj.matrix);
    }
    this.enemyBoltInstancedMesh.instanceMatrix.needsUpdate = true;
    this.enemyBoltRingInstancedMesh.instanceMatrix.needsUpdate = true;
    this.enemyBoltInstancedMesh.visible = false;
    this.enemyBoltRingInstancedMesh.visible = false;
    scene.add(this.enemyBoltInstancedMesh, this.enemyBoltRingInstancedMesh);

    // 2. Explosion Shockwave Pool
    this.sharedShockGeo = new THREE.SphereGeometry(1, 14, 10);
    for (let i = 0; i < SHOCK_POOL_CAPACITY; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xff9e00,
        transparent: true,
        opacity: 0.85,
        wireframe: i % 3 === 0,
      });
      const mesh = new THREE.Mesh(this.sharedShockGeo, mat);
      mesh.position.set(0, POOL_PARK_Y, 0);
      mesh.visible = false;
      scene.add(mesh);
      this.shockSlots.push({
        active: false,
        mesh,
        mat,
        vel: new THREE.Vector3(0, 0.6, 0),
        life: 0,
        maxLife: 0.36,
        scaleStart: 0.35,
        scaleEnd: 2.6,
      });
    }

    // 3. Hex Disintegration Ring Pool
    this.sharedHexRingGeo = new THREE.RingGeometry(0.65, 1.0, 6);
    for (let i = 0; i < HEX_RING_POOL_CAPACITY; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x00f0ff,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.sharedHexRingGeo, mat);
      mesh.position.set(0, POOL_PARK_Y, 0);
      mesh.visible = false;
      scene.add(mesh);
      this.hexRingSlots.push({
        active: false,
        mesh,
        mat,
        life: 0,
        maxLife: 0.38,
        scaleStart: 0.4,
        scaleEnd: 3.1,
      });
    }

    // 4. Dodge Ghost Pool
    this.sharedDodgeGeo = new THREE.OctahedronGeometry(0.85, 0);
    for (let i = 0; i < DODGE_GHOST_CAPACITY; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x00f5ff,
        wireframe: true,
        transparent: true,
        opacity: 0.6,
      });
      const mesh = new THREE.Mesh(this.sharedDodgeGeo, mat);
      mesh.position.set(0, POOL_PARK_Y, 0);
      mesh.visible = false;
      scene.add(mesh);
      this.dodgeGhostSlots.push({
        active: false,
        mesh,
        mat,
        life: 0,
        maxLife: 0.24,
      });
    }

    // 5. Rail Beam Pool (ultra-fast cyan-white tungsten energy beam with concentric shock rings; supports single & Tri-Beam)
    const beamLen = 115;
    this.sharedRailCoreGeo = new THREE.CylinderGeometry(0.32, 0.32, beamLen, 10);
    this.sharedRailHaloGeo = new THREE.CylinderGeometry(0.92, 0.92, beamLen, 12);
    this.sharedRailCoreMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xf0feff).multiplyScalar(2.35),
      toneMapped: false,
      transparent: true,
      opacity: 0.99,
    });
    this.sharedRailHaloMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x00f5ff).multiplyScalar(1.75),
      toneMapped: false,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const shockRingGeo = new THREE.TorusGeometry(1.15, 0.08, 6, 6);
    shockRingGeo.rotateX(Math.PI / 2);
    for (let i = 0; i < RAIL_BEAM_CAPACITY; i++) {
      const group = new THREE.Group();
      const centerCore = new THREE.Mesh(this.sharedRailCoreGeo, this.sharedRailCoreMat);
      const centerHalo = new THREE.Mesh(this.sharedRailHaloGeo, this.sharedRailHaloMat);
      group.add(centerCore, centerHalo);
      // Concentric hexagonal tungsten shock rings spaced down the rail beam
      for (const ry of [-44, -28, -12, 4, 20, 36]) {
        const ring = new THREE.Mesh(shockRingGeo, this.sharedRailHaloMat);
        ring.position.y = ry;
        group.add(ring);
      }

      const sideCores: THREE.Mesh[] = [];
      const sideHalos: THREE.Mesh[] = [];
      for (const ox of [-1.15, 1.15]) {
        const sc = new THREE.Mesh(this.sharedRailCoreGeo, this.sharedRailCoreMat);
        const sh = new THREE.Mesh(this.sharedRailHaloGeo, this.sharedRailHaloMat);
        sc.position.x = ox;
        sh.position.x = ox;
        sc.visible = false;
        sh.visible = false;
        group.add(sc, sh);
        sideCores.push(sc);
        sideHalos.push(sh);
      }

      group.position.set(0, POOL_PARK_Y, 0);
      group.visible = false;
      scene.add(group);
      this.railBeamSlots.push({
        active: false,
        group,
        sideCores,
        sideHalos,
        life: 0,
        maxLife: 0.34,
      });
    }

    // 6. Thermal Vent Shock Cone Pool
    this.sharedVentConeGeo = new THREE.ConeGeometry(2.6, 8.5, 16, 1, true);
    this.sharedVentConeGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < VENT_CONE_CAPACITY; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffb326,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.sharedVentConeGeo, mat);
      mesh.position.set(0, POOL_PARK_Y, 0);
      mesh.visible = false;
      scene.add(mesh);
      this.ventConeSlots.push({
        active: false,
        mesh,
        mat,
        life: 0,
        maxLife: 0.32,
        scaleStart: 0.45,
        scaleEnd: 1.55,
        moveZ: -16,
      });
    }

    // 7. Twin Cyan Ion-Ribbon Trails + Subtle ~2px Neon-White Electricity Filaments (Zero-GC)
    this.ribbonMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uOpacity;
        varying vec2 vUv;

        float hash1(float n) {
          return fract(sin(n) * 43758.5453123);
        }

        void main() {
          // vUv.x: 0 = emitter nose, 1 = trailing tail; vUv.y: 0..1 across ribbon width
          float edgeDist = abs(vUv.y - 0.5) * 2.0;
          float coreMask = smoothstep(1.0, 0.15, edgeDist);
          float tailFade = pow(1.0 - vUv.x, 1.35) * smoothstep(0.0, 0.06, vUv.x);

          // Rich electric cyan outer ribbon + intensely luminous white-cyan inner plasma core
          // modeled directly from FLUX.2 plasma_drift_ion_ribbon_trails_0.png
          vec3 outerCyan = vec3(0.0, 0.78, 1.0);
          vec3 innerCyan = vec3(0.32, 0.97, 1.0);
          vec3 whiteCore = vec3(0.92, 0.99, 1.0);
          vec3 col = mix(outerCyan, innerCyan, pow(coreMask, 1.45));
          float coreFilament = smoothstep(0.28, 0.02, edgeDist);
          col = mix(col, whiteCore, coreFilament * 0.62);

          // Twin crackling ionized white-blue electricity wisps weaving along the plasma ribbon
          float seg = floor(vUv.x * 26.0 - uTime * 34.0);
          float jitter = (hash1(seg) - 0.5) * 0.52 + sin(vUv.x * 42.0 - uTime * 38.0) * 0.16;
          float arcDist = abs((vUv.y - 0.5) - jitter);
          float hairlineArc = smoothstep(0.068, 0.008, arcDist) * (0.52 + 0.48 * hash1(seg + 13.7));
          float wisp2 = smoothstep(0.055, 0.008, abs((vUv.y - 0.5) + jitter * 0.75)) * (0.4 + 0.6 * hash1(seg + 41.3));
          float sparkEnergy = max(hairlineArc, wisp2 * 0.78);
          col = mix(col, vec3(0.96, 1.0, 1.0), sparkEnergy * 0.72);

          float alpha = (coreMask * 0.84 + coreFilament * 0.22 + sparkEnergy * 0.3) * tailFade * uOpacity;
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    this.ribbonArcMat = new THREE.LineBasicMaterial({
      color: 0xeafaff,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    for (let r = 0; r < 2; r++) {
      const geo = new THREE.BufferGeometry();
      const verts = new Float32Array(RIBBON_SEGMENTS * 2 * 3);
      const uvs = new Float32Array(RIBBON_SEGMENTS * 2 * 2);
      const indices: number[] = [];
      for (let i = 0; i < RIBBON_SEGMENTS; i++) {
        const u = i / (RIBBON_SEGMENTS - 1);
        uvs[i * 4 + 0] = u;
        uvs[i * 4 + 1] = 0;
        uvs[i * 4 + 2] = u;
        uvs[i * 4 + 3] = 1;
        if (i < RIBBON_SEGMENTS - 1) {
          const a = i * 2;
          const b = a + 1;
          const c = a + 2;
          const d = a + 3;
          indices.push(a, b, c, b, d, c);
        }
      }
      geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      geo.setIndex(indices);

      const mesh = new THREE.Mesh(geo, this.ribbonMat);
      mesh.frustumCulled = false;
      mesh.visible = false;
      mesh.position.set(0, POOL_PARK_Y, 0);
      scene.add(mesh);

      const arcGeo = new THREE.BufferGeometry();
      const arcVerts = new Float32Array(RIBBON_SEGMENTS * 3);
      arcGeo.setAttribute('position', new THREE.BufferAttribute(arcVerts, 3));
      const arcLine = new THREE.Line(arcGeo, this.ribbonArcMat);
      arcLine.frustumCulled = false;
      arcLine.visible = false;
      arcLine.position.set(0, POOL_PARK_Y, 0);
      scene.add(arcLine);

      this.ribbonMeshes.push(mesh);
      this.ribbonPositions.push(verts);
      this.ribbonCenters.push(new Float32Array(RIBBON_SEGMENTS * 3));
      this.ribbonArcLines.push(arcLine);
      this.ribbonArcPositions.push(arcVerts);
    }

    // 8. Temporary Glowing Hexagonal Breach Holes (punched through hazard gates by Rail Gun Overdrive)
    const breachOuterGeo = new THREE.RingGeometry(1.85, 2.55, 6);
    const breachInnerGeo = new THREE.CircleGeometry(1.85, 6);
    for (let i = 0; i < HEX_BREACH_CAPACITY; i++) {
      const group = new THREE.Group();
      const outerMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(0x00f5ff).multiplyScalar(1.8),
        toneMapped: false,
        transparent: true,
        opacity: 0.95,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const innerMat = new THREE.MeshBasicMaterial({
        color: 0x051a2b,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const outerRing = new THREE.Mesh(breachOuterGeo, outerMat);
      const innerCore = new THREE.Mesh(breachInnerGeo, innerMat);
      group.add(innerCore, outerRing);
      group.position.set(0, POOL_PARK_Y, 0);
      group.visible = false;
      scene.add(group);
      this.hexBreachSlots.push({
        active: false,
        group,
        outerRing,
        innerCore,
        outerMat,
        innerMat,
        life: 0,
        maxLife: 2.8,
        followZSpeed: 0,
      });
    }
  }

  public spawnSpark(x: number, y: number, z: number, colorHex: number, life: number, speed: number): void {
    // Round-robin slot acquisition (zero allocations, gracefully recycles oldest when saturated)
    let chosenIdx = -1;
    for (let n = 0; n < SPARK_POOL_CAPACITY; n++) {
      const idx = (this.sparkCursor + n) % SPARK_POOL_CAPACITY;
      if (!this.sparkSlots[idx].active) {
        chosenIdx = idx;
        this.sparkCursor = (idx + 1) % SPARK_POOL_CAPACITY;
        break;
      }
    }
    if (chosenIdx < 0) return;

    const s = this.sparkSlots[chosenIdx];
    s.active = true;
    s.pos.set(x, y, z);
    const vx = (Math.random() - 0.5) * 2;
    const vy = Math.random() * 1.4;
    const vz = (Math.random() - 0.5) * 2;
    const len = Math.hypot(vx, vy, vz) || 1;
    const mag = speed * (0.4 + Math.random() * 0.7);
    s.vel.set((vx / len) * mag, (vy / len) * mag, (vz / len) * mag);
    s.life = life;
    s.maxLife = life;
    s.scaleStart = 0.75;
    s.scaleEnd = 0.05;

    this.tmpColor.setHex(colorHex);
    this.sparkMesh.setColorAt(chosenIdx, this.tmpColor);
    if (this.sparkMesh.instanceColor) this.sparkMesh.instanceColor.needsUpdate = true;

    this.dummyObj.position.set(x, y, z);
    this.dummyObj.scale.setScalar(s.scaleStart);
    this.dummyObj.updateMatrix();
    this.sparkMesh.setMatrixAt(chosenIdx, this.dummyObj.matrix);
    this.sparkMesh.instanceMatrix.needsUpdate = true;

    this.sparkActiveCount++;
    this.sparkMesh.visible = true;
  }

  public spawnBurst(x: number, y: number, z: number, colorHex: number, count: number, speed: number): void {
    for (let i = 0; i < count; i++) {
      this.spawnSpark(x, y, z, colorHex, 0.28 + Math.random() * 0.25, speed);
    }
  }

  public spawnExplosion(x: number, y: number, z: number, colorHex: number, radius: number): void {
    for (const s of this.shockSlots) {
      if (!s.active) {
        s.active = true;
        s.life = 0.36;
        s.maxLife = 0.36;
        s.scaleStart = 0.35;
        s.scaleEnd = radius;
        s.mat.color.setHex(colorHex);
        s.mat.opacity = 0.85;
        s.mesh.position.set(x, y, z);
        s.mesh.scale.setScalar(0.35);
        s.mesh.visible = true;
        break;
      }
    }
    this.spawnBurst(x, y, z, colorHex, 10, radius * 4.5);
  }

  public spawnHexDisintegration(x: number, y: number, z: number, colorHex: number): void {
    let spawned = 0;
    for (const r of this.hexRingSlots) {
      if (r.active) continue;
      r.active = true;
      r.life = 0.38;
      r.maxLife = 0.38;
      r.scaleStart = 0.4;
      r.scaleEnd = 3.1 + spawned * 0.8;
      r.mat.color.setHex(spawned === 0 ? colorHex : 0x00f0ff);
      r.mat.opacity = 0.85;
      r.mesh.position.set(x, y, z);
      r.mesh.rotation.set(spawned * 0.7, spawned * 1.1, Math.random() * Math.PI);
      r.mesh.scale.setScalar(0.4);
      r.mesh.visible = true;
      spawned++;
      if (spawned >= 2) break;
    }

    // Spawn 6 tumbling hexagonal explosion shards into the single InstancedMesh draw call
    for (let k = 0; k < 6; k++) {
      let idx = -1;
      for (let n = 0; n < HEX_SHARD_CAPACITY; n++) {
        const cand = (this.hexShardCursor + n) % HEX_SHARD_CAPACITY;
        if (!this.hexShardSlots[cand].active) {
          idx = cand;
          this.hexShardCursor = (cand + 1) % HEX_SHARD_CAPACITY;
          break;
        }
      }
      if (idx < 0) break;
      const sh = this.hexShardSlots[idx];
      sh.active = true;
      sh.pos.set(x, y, z);
      const ang = (k / 6) * Math.PI * 2 + Math.random() * 0.4;
      const spd = 6.5 + Math.random() * 7.5;
      sh.vel.set(Math.cos(ang) * spd, 2.5 + Math.random() * 5.0, Math.sin(ang) * spd);
      sh.rot.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
      sh.rotVel.set(5 + Math.random() * 6, 4 + Math.random() * 6, 5 + Math.random() * 6);
      sh.life = 0.52;
      sh.maxLife = 0.52;
      sh.scale = 0.85 + Math.random() * 0.55;
      this.tmpColor.setHex(k % 2 === 0 ? colorHex : 0x00f5ff);
      this.hexShardMesh.setColorAt(idx, this.tmpColor);
      if (this.hexShardMesh.instanceColor) this.hexShardMesh.instanceColor.needsUpdate = true;
      this.hexShardActiveCount++;
      this.hexShardMesh.visible = true;
    }
  }

  public syncInstancedBolts(
    bolts: ReadonlyArray<{ mesh: THREE.Mesh; isSpread?: boolean; isDeflectedLance?: boolean }>,
    spreadHexColor: number,
  ): void {
    const count = Math.min(bolts.length, BOLT_INSTANCE_CAPACITY);
    for (let i = 0; i < count; i++) {
      const b = bolts[i];
      b.mesh.visible = false; // Rendered inside batched dual-layer HDR InstancedMesh pair (2 draw calls total!)
      this.dummyObj.position.copy(b.mesh.position);
      this.dummyObj.quaternion.copy(b.mesh.quaternion);
      if (b.isDeflectedLance) {
        this.dummyObj.scale.set(1.35, 1.35, 1.55);
        this.tmpColor.setHex(0x88ffff);
      } else if (b.isSpread) {
        this.dummyObj.scale.set(1.15, 1.15, 1.15);
        this.tmpColor.setHex(spreadHexColor);
      } else {
        this.dummyObj.scale.set(1.0, 1.0, 1.0);
        this.tmpColor.setHex(0x00f5ff);
      }
      this.dummyObj.updateMatrix();
      this.boltHaloInstancedMesh.setMatrixAt(i, this.dummyObj.matrix);
      this.boltHaloInstancedMesh.setColorAt(i, this.tmpColor);

      this.boltInstancedMesh.setMatrixAt(i, this.dummyObj.matrix);
      this.tmpColor.setHex(b.isSpread ? 0xfff8d6 : 0xf0ffff);
      this.boltInstancedMesh.setColorAt(i, this.tmpColor);
    }

    this.boltInstancedMesh.count = count;
    this.boltHaloInstancedMesh.count = count;
    this.boltInstancedMesh.visible = count > 0;
    this.boltHaloInstancedMesh.visible = count > 0;
    if (count > 0 || this.boltInstancePrevCount > 0) {
      this.boltInstancedMesh.instanceMatrix.needsUpdate = true;
      this.boltHaloInstancedMesh.instanceMatrix.needsUpdate = true;
      if (this.boltInstancedMesh.instanceColor) this.boltInstancedMesh.instanceColor.needsUpdate = true;
      if (this.boltHaloInstancedMesh.instanceColor) this.boltHaloInstancedMesh.instanceColor.needsUpdate = true;
    }
    this.boltInstancePrevCount = count;
  }

  public syncInstancedEnemyBolts(
    bolts: ReadonlyArray<{ group: THREE.Group; ring: THREE.Mesh; homingActive: boolean; vfxEnabled?: boolean }>,
  ): void {
    const count = Math.min(bolts.length, ENEMY_BOLT_INSTANCE_CAPACITY);
    for (let i = 0; i < count; i++) {
      const b = bolts[i];
      b.group.visible = false; // Batched in InstancedMesh (cuts 3 draw calls per enemy bolt -> 2 draw calls total!)
      this.dummyObj.position.copy(b.group.position);
      this.dummyObj.quaternion.copy(b.group.quaternion);
      this.dummyObj.scale.set(1, 1, 1);
      this.dummyObj.updateMatrix();
      this.enemyBoltInstancedMesh.setMatrixAt(i, this.dummyObj.matrix);

      if (b.homingActive && b.vfxEnabled !== false) {
        this.dummyObj.rotation.copy(b.group.rotation);
        this.dummyObj.rotation.z += b.ring.rotation.z;
        this.dummyObj.updateMatrix();
        this.enemyBoltRingInstancedMesh.setMatrixAt(i, this.dummyObj.matrix);
      } else {
        this.dummyObj.position.set(0, POOL_PARK_Y, 0);
        this.dummyObj.scale.set(0, 0, 0);
        this.dummyObj.updateMatrix();
        this.enemyBoltRingInstancedMesh.setMatrixAt(i, this.dummyObj.matrix);
      }
    }
    if (this.enemyBoltInstancePrevCount > count) {
      this.dummyObj.position.set(0, POOL_PARK_Y, 0);
      this.dummyObj.scale.set(0, 0, 0);
      this.dummyObj.updateMatrix();
      for (let i = count; i < this.enemyBoltInstancePrevCount; i++) {
        this.enemyBoltInstancedMesh.setMatrixAt(i, this.dummyObj.matrix);
        this.enemyBoltRingInstancedMesh.setMatrixAt(i, this.dummyObj.matrix);
      }
    }
    const dirty = count > 0 || this.enemyBoltInstancePrevCount > 0;
    this.enemyBoltInstancePrevCount = count;
    this.enemyBoltInstancedMesh.visible = count > 0;
    this.enemyBoltRingInstancedMesh.visible = count > 0;
    if (dirty) {
      this.enemyBoltInstancedMesh.instanceMatrix.needsUpdate = true;
      this.enemyBoltRingInstancedMesh.instanceMatrix.needsUpdate = true;
    }
  }

  public spawnDodgeGhost(x: number, y: number, z: number): void {
    for (const g of this.dodgeGhostSlots) {
      if (!g.active) {
        g.active = true;
        g.life = 0.24;
        g.maxLife = 0.24;
        g.mat.opacity = 0.6;
        g.mesh.position.set(x, y, z);
        g.mesh.scale.setScalar(0.8);
        g.mesh.visible = true;
        return;
      }
    }
  }

  public spawnRailBeam(origin: THREE.Vector3, end: THREE.Vector3, dir: THREE.Vector3, hasTriBeam: boolean): void {
    let slot = this.railBeamSlots.find((s) => !s.active);
    if (!slot) slot = this.railBeamSlots[0];
    slot.active = true;
    slot.life = 0.34;
    slot.maxLife = 0.34;
    for (let i = 0; i < slot.sideCores.length; i++) {
      slot.sideCores[i].visible = hasTriBeam;
      slot.sideHalos[i].visible = hasTriBeam;
    }
    this.tmpMid.addVectors(origin, end).multiplyScalar(0.5);
    slot.group.position.copy(this.tmpMid);
    slot.group.quaternion.setFromUnitVectors(this.tmpUp, dir);
    slot.group.scale.set(1, 1, 1);
    slot.group.visible = true;
  }

  public spawnVentCone(x: number, y: number, z: number): void {
    for (const v of this.ventConeSlots) {
      if (!v.active) {
        v.active = true;
        v.life = 0.32;
        v.maxLife = 0.32;
        v.mat.opacity = 0.65;
        v.mesh.position.set(x, y, z);
        v.mesh.scale.setScalar(v.scaleStart);
        v.mesh.visible = true;
        return;
      }
    }
  }

  public spawnHexBreachHole(
    x: number,
    y: number,
    z: number,
    followZSpeed = 0,
    orientVerticalLane = false,
  ): void {
    let slot = this.hexBreachSlots.find((s) => !s.active);
    if (!slot) slot = this.hexBreachSlots[0];
    slot.active = true;
    slot.life = 2.8;
    slot.maxLife = 2.8;
    slot.followZSpeed = followZSpeed;
    slot.group.position.set(x, y, z);
    slot.group.rotation.set(0, orientVerticalLane ? Math.PI / 2 : 0, 0);
    slot.group.scale.setScalar(1.0);
    slot.outerMat.opacity = 0.95;
    slot.innerMat.opacity = 0.65;
    slot.group.visible = true;
    this.spawnBurst(x, y, z, 0x00f5ff, 14, 14);
    this.spawnBurst(x, y, z, 0xffffff, 6, 11);
  }

  public spawnGrazeFlash(x: number, y: number, z: number): void {
    this.spawnBurst(x, y, z, 0x00f5ff, 16, 15.0);
    this.spawnBurst(x, y, z, 0xf0ffff, 7, 11.5);
    this.spawnHexDisintegration(x, y, z, 0x00f5ff);
    // Crisp expanding cyan hexagonal ring flash on Near-Miss Graze
    for (const ring of this.hexRingSlots) {
      if (!ring.active) {
        ring.active = true;
        ring.life = 0.26;
        ring.maxLife = 0.26;
        ring.scaleStart = 0.45;
        ring.scaleEnd = 2.6;
        ring.mat.color.setHex(0x66ffff);
        ring.mat.opacity = 0.95;
        ring.mesh.position.set(x, y, z);
        ring.mesh.scale.setScalar(ring.scaleStart);
        ring.mesh.visible = true;
        break;
      }
    }
  }

  public updatePlasmaDriftRibbons(
    dt: number,
    active: boolean,
    leftEmitter: THREE.Vector3,
    rightEmitter: THREE.Vector3,
    forwardScrollSpeed = 34.0,
  ): void {
    this.ribbonElapsed += dt;
    if (active) {
      this.ribbonFade = Math.min(1, this.ribbonFade + dt * 11.0);
    } else {
      this.ribbonFade = Math.max(0, this.ribbonFade - dt * 4.5);
    }

    if (this.ribbonFade <= 0.005) {
      if (this.ribbonSeeded) {
        this.ribbonSeeded = false;
        for (let r = 0; r < 2; r++) {
          this.ribbonMeshes[r].visible = false;
          this.ribbonMeshes[r].position.set(0, POOL_PARK_Y, 0);
          this.ribbonArcLines[r].visible = false;
          this.ribbonArcLines[r].position.set(0, POOL_PARK_Y, 0);
        }
      }
      return;
    }

    const emitters = [leftEmitter, rightEmitter];
    this.ribbonMat.uniforms.uTime.value = this.ribbonElapsed;
    this.ribbonMat.uniforms.uOpacity.value = this.ribbonFade * 0.92;
    // Subtle hairline neon-white electric crackle (~1-2px) capped at 0.58 opacity so cyan stays dominant
    this.ribbonArcMat.opacity = this.ribbonFade * 0.58;

    for (let r = 0; r < 2; r++) {
      const centers = this.ribbonCenters[r];
      const verts = this.ribbonPositions[r];
      const arcVerts = this.ribbonArcPositions[r];
      const em = emitters[r];

      if (!this.ribbonSeeded) {
        for (let i = 0; i < RIBBON_SEGMENTS; i++) {
          centers[i * 3 + 0] = em.x;
          centers[i * 3 + 1] = em.y;
          centers[i * 3 + 2] = em.z + i * 0.12;
        }
      } else {
        // Shift trail history backward and drift past camera along +Z highway speed
        for (let i = RIBBON_SEGMENTS - 1; i > 0; i--) {
          centers[i * 3 + 0] = centers[(i - 1) * 3 + 0];
          centers[i * 3 + 1] = centers[(i - 1) * 3 + 1];
          centers[i * 3 + 2] = centers[(i - 1) * 3 + 2] + forwardScrollSpeed * dt;
        }
        centers[0] = em.x;
        centers[1] = em.y;
        centers[2] = em.z;
      }

      for (let i = 0; i < RIBBON_SEGMENTS; i++) {
        const cx = centers[i * 3 + 0];
        const cy = centers[i * 3 + 1];
        const cz = centers[i * 3 + 2];
        const taper = 1.0 - (i / (RIBBON_SEGMENTS - 1)) * 0.65;
        const hw = RIBBON_HALF_WIDTH * taper;

        // Twin ribbon vertical-angled cross-section for crisp 3D visibility from chase cam
        const vi = i * 6;
        verts[vi + 0] = cx - hw * 0.45;
        verts[vi + 1] = cy - hw;
        verts[vi + 2] = cz;
        verts[vi + 3] = cx + hw * 0.45;
        verts[vi + 4] = cy + hw;
        verts[vi + 5] = cz;

        // Subtle ~2px neon-white electric crackle line dancing lightly around the ribbon centerline
        const phase = this.ribbonElapsed * 36.0 + i * 1.9 + r * 4.3;
        const crackleX = Math.sin(phase) * 0.14 * taper;
        const crackleY = Math.cos(phase * 1.37) * 0.12 * taper;
        arcVerts[i * 3 + 0] = cx + crackleX;
        arcVerts[i * 3 + 1] = cy + crackleY;
        arcVerts[i * 3 + 2] = cz;
      }

      this.ribbonMeshes[r].position.set(0, 0, 0);
      this.ribbonMeshes[r].visible = true;
      (this.ribbonMeshes[r].geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;

      this.ribbonArcLines[r].position.set(0, 0, 0);
      this.ribbonArcLines[r].visible = true;
      (this.ribbonArcLines[r].geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    }
    this.ribbonSeeded = true;
  }

  public update(dt: number): void {
    // 1. Update Instanced Sparks
    if (this.sparkActiveCount > 0) {
      let remaining = 0;
      for (let i = 0; i < SPARK_POOL_CAPACITY; i++) {
        const s = this.sparkSlots[i];
        if (!s.active) continue;
        s.life -= dt;
        if (s.life <= 0) {
          s.active = false;
          s.pos.set(0, POOL_PARK_Y, 0);
          this.dummyObj.position.set(0, POOL_PARK_Y, 0);
          this.dummyObj.scale.set(0, 0, 0);
          this.dummyObj.updateMatrix();
          this.sparkMesh.setMatrixAt(i, this.dummyObj.matrix);
          continue;
        }
        remaining++;
        const t = 1 - s.life / s.maxLife;
        s.pos.addScaledVector(s.vel, dt);
        this.dummyObj.position.copy(s.pos);
        this.dummyObj.scale.setScalar(s.scaleStart + (s.scaleEnd - s.scaleStart) * t);
        this.dummyObj.updateMatrix();
        this.sparkMesh.setMatrixAt(i, this.dummyObj.matrix);
      }
      this.sparkActiveCount = remaining;
      this.sparkMesh.instanceMatrix.needsUpdate = true;
      if (remaining === 0) {
        this.sparkMesh.visible = false;
      }
    }

    // 1b. Update Instanced Hexagonal VFX Explosion Shards
    if (this.hexShardActiveCount > 0) {
      let remShards = 0;
      for (let i = 0; i < HEX_SHARD_CAPACITY; i++) {
        const sh = this.hexShardSlots[i];
        if (!sh.active) continue;
        sh.life -= dt;
        if (sh.life <= 0) {
          sh.active = false;
          sh.pos.set(0, POOL_PARK_Y, 0);
          this.dummyObj.position.set(0, POOL_PARK_Y, 0);
          this.dummyObj.scale.set(0, 0, 0);
          this.dummyObj.updateMatrix();
          this.hexShardMesh.setMatrixAt(i, this.dummyObj.matrix);
          continue;
        }
        remShards++;
        const ratio = sh.life / sh.maxLife;
        sh.vel.y -= 11.5 * dt;
        sh.pos.addScaledVector(sh.vel, dt);
        sh.rot.x += sh.rotVel.x * dt;
        sh.rot.y += sh.rotVel.y * dt;
        sh.rot.z += sh.rotVel.z * dt;
        this.dummyObj.position.copy(sh.pos);
        this.dummyObj.rotation.copy(sh.rot);
        this.dummyObj.scale.setScalar(sh.scale * ratio);
        this.dummyObj.updateMatrix();
        this.hexShardMesh.setMatrixAt(i, this.dummyObj.matrix);
      }
      this.hexShardActiveCount = remShards;
      this.hexShardMesh.instanceMatrix.needsUpdate = true;
      if (remShards === 0) {
        this.hexShardMesh.visible = false;
      }
    }

    // 2. Shockwaves
    for (const s of this.shockSlots) {
      if (!s.active) continue;
      s.life -= dt;
      if (s.life <= 0) {
        s.active = false;
        s.mesh.visible = false;
        s.mesh.position.set(0, POOL_PARK_Y, 0);
        continue;
      }
      const t = 1 - s.life / s.maxLife;
      s.mesh.position.addScaledVector(s.vel, dt);
      s.mesh.scale.setScalar(s.scaleStart + (s.scaleEnd - s.scaleStart) * t);
      s.mat.opacity = (1 - t) * 0.9;
    }

    // 3. Hex Disintegration Rings
    for (const r of this.hexRingSlots) {
      if (!r.active) continue;
      r.life -= dt;
      if (r.life <= 0) {
        r.active = false;
        r.mesh.visible = false;
        r.mesh.position.set(0, POOL_PARK_Y, 0);
        continue;
      }
      const t = 1 - r.life / r.maxLife;
      r.mesh.scale.setScalar(r.scaleStart + (r.scaleEnd - r.scaleStart) * t);
      r.mat.opacity = (1 - t) * 0.72;
    }

    // 4. Dodge Ghosts
    for (const g of this.dodgeGhostSlots) {
      if (!g.active) continue;
      g.life -= dt;
      if (g.life <= 0) {
        g.active = false;
        g.mesh.visible = false;
        g.mesh.position.set(0, POOL_PARK_Y, 0);
        continue;
      }
      const ratio = g.life / g.maxLife;
      g.mat.opacity = ratio * 0.6;
      g.mesh.scale.setScalar(0.8 + (1 - ratio) * 0.4);
    }

    // 5. Rail Beams
    for (const rb of this.railBeamSlots) {
      if (!rb.active) continue;
      rb.life -= dt;
      if (rb.life <= 0) {
        rb.active = false;
        rb.group.visible = false;
        rb.group.position.set(0, POOL_PARK_Y, 0);
        continue;
      }
      const ratio = rb.life / rb.maxLife;
      rb.group.scale.set(ratio, 1, ratio);
    }

    // 6. Thermal Vent Cones
    for (const v of this.ventConeSlots) {
      if (!v.active) continue;
      v.life -= dt;
      if (v.life <= 0) {
        v.active = false;
        v.mesh.visible = false;
        v.mesh.position.set(0, POOL_PARK_Y, 0);
        continue;
      }
      const t = 1 - v.life / v.maxLife;
      v.mesh.scale.setScalar(v.scaleStart + (v.scaleEnd - v.scaleStart) * t);
      v.mesh.position.z += v.moveZ * dt;
      v.mat.opacity = (1 - t) * 0.72;
    }

    // 7. Hexagonal Hazard Gate Breach Holes
    for (const hb of this.hexBreachSlots) {
      if (!hb.active) continue;
      hb.life -= dt;
      if (hb.life <= 0 || hb.group.position.z > 18) {
        hb.active = false;
        hb.group.visible = false;
        hb.group.position.set(0, POOL_PARK_Y, 0);
        continue;
      }
      hb.group.position.z += hb.followZSpeed * dt;
      hb.outerRing.rotation.z += dt * 1.4;
      const ratio = hb.life / hb.maxLife;
      const fade = ratio < 0.25 ? ratio / 0.25 : 1.0;
      hb.outerMat.opacity = 0.95 * fade;
      hb.innerMat.opacity = 0.65 * fade;
    }
  }

  public clearAll(): void {
    if (this.sparkActiveCount > 0) {
      this.dummyObj.position.set(0, POOL_PARK_Y, 0);
      this.dummyObj.scale.set(0, 0, 0);
      this.dummyObj.updateMatrix();
      for (let i = 0; i < SPARK_POOL_CAPACITY; i++) {
        this.sparkSlots[i].active = false;
        this.sparkSlots[i].pos.set(0, POOL_PARK_Y, 0);
        this.sparkMesh.setMatrixAt(i, this.dummyObj.matrix);
      }
      this.sparkMesh.instanceMatrix.needsUpdate = true;
      this.sparkActiveCount = 0;
      this.sparkMesh.visible = false;
    }
    if (this.hexShardActiveCount > 0) {
      this.dummyObj.position.set(0, POOL_PARK_Y, 0);
      this.dummyObj.scale.set(0, 0, 0);
      this.dummyObj.updateMatrix();
      for (let i = 0; i < HEX_SHARD_CAPACITY; i++) {
        this.hexShardSlots[i].active = false;
        this.hexShardSlots[i].pos.set(0, POOL_PARK_Y, 0);
        this.hexShardMesh.setMatrixAt(i, this.dummyObj.matrix);
      }
      this.hexShardMesh.instanceMatrix.needsUpdate = true;
      this.hexShardActiveCount = 0;
      this.hexShardMesh.visible = false;
    }
    this.syncInstancedBolts([], 0x00f5ff);
    this.syncInstancedEnemyBolts([]);
    for (const s of this.shockSlots) {
      s.active = false;
      s.mesh.visible = false;
      s.mesh.position.set(0, POOL_PARK_Y, 0);
    }
    for (const r of this.hexRingSlots) {
      r.active = false;
      r.mesh.visible = false;
      r.mesh.position.set(0, POOL_PARK_Y, 0);
    }
    for (const g of this.dodgeGhostSlots) {
      g.active = false;
      g.mesh.visible = false;
      g.mesh.position.set(0, POOL_PARK_Y, 0);
    }
    for (const rb of this.railBeamSlots) {
      rb.active = false;
      rb.group.visible = false;
      rb.group.position.set(0, POOL_PARK_Y, 0);
    }
    for (const v of this.ventConeSlots) {
      v.active = false;
      v.mesh.visible = false;
      v.mesh.position.set(0, POOL_PARK_Y, 0);
    }
    for (const hb of this.hexBreachSlots) {
      hb.active = false;
      hb.group.visible = false;
      hb.group.position.set(0, POOL_PARK_Y, 0);
    }
    this.ribbonFade = 0;
    this.ribbonSeeded = false;
    for (let r = 0; r < 2; r++) {
      this.ribbonMeshes[r].visible = false;
      this.ribbonMeshes[r].position.set(0, POOL_PARK_Y, 0);
      this.ribbonArcLines[r].visible = false;
      this.ribbonArcLines[r].position.set(0, POOL_PARK_Y, 0);
    }
  }
}

export interface PooledRailStrider extends RailStriderRig {
  active: boolean;
}
export interface PooledAegisTank extends AegisTankRig {
  active: boolean;
}
export interface PooledHeliosArtillery extends HeliosArtilleryRig {
  active: boolean;
}

/**
 * Pre-allocated pool for procedural showcase enemies (Rail-Strider-Skimmers,
 * AEGIS-04 Ground Tanks, HELIOS-09 Artillery) parked at y = -10000 when inactive.
 * Eliminates runtime geometry construction, scene.add/remove stalls, and VRAM leaks.
 */
export class ProceduralUnitPool {
  private readonly railStriders: PooledRailStrider[] = [];
  private readonly aegisTanks: PooledAegisTank[] = [];
  private readonly heliosArtilleries: PooledHeliosArtillery[] = [];

  constructor(scene: THREE.Scene) {
    // 2 Rail-Strider-Skimmers (one left, one right)
    for (const side of [-1, 1] as const) {
      const rig = buildRailStriderSkimmer(side);
      mergeStaticMeshesByMaterial(rig.group, {
        keepObjects: new Set<THREE.Object3D>([rig.beamMesh, ...rig.legs]),
      });
      rig.group.position.set(0, POOL_PARK_Y, 0);
      rig.group.visible = false;
      scene.add(rig.group);
      this.railStriders.push({ ...rig, active: false });
    }

    // 2 AEGIS-04 Vanguard Heavy Tanks
    for (let i = 0; i < 2; i++) {
      const rig = buildAegis04GroundTank();
      mergeStaticMeshesByMaterial(rig.group, {
        keepObjects: new Set<THREE.Object3D>([rig.turretPivot]),
      });
      mergeStaticMeshesByMaterial(rig.turretPivot, {
        keepObjects: new Set<THREE.Object3D>([rig.shieldArcMesh, ...rig.floatingHexPlates]),
      });
      rig.group.position.set(0, POOL_PARK_Y, 0);
      rig.group.visible = false;
      scene.add(rig.group);
      this.aegisTanks.push({ ...rig, active: false });
    }

    // 2 HELIOS-09 Stationary Artillery Pieces
    for (let i = 0; i < 2; i++) {
      const rig = buildHelios09ArtilleryPiece();
      mergeStaticMeshesByMaterial(rig.group, {
        keepObjects: new Set<THREE.Object3D>([rig.turretPivot]),
      });
      mergeStaticMeshesByMaterial(rig.turretPivot, {
        keepObjects: new Set<THREE.Object3D>([rig.twinBarrels]),
      });
      rig.group.position.set(0, POOL_PARK_Y, 0);
      rig.group.visible = false;
      scene.add(rig.group);
      this.heliosArtilleries.push({ ...rig, active: false });
    }
  }

  public acquireRailStrider(side: -1 | 1): PooledRailStrider | null {
    const slot = this.railStriders.find((r) => !r.active && r.side === side)
      ?? this.railStriders.find((r) => !r.active);
    if (!slot) return null;
    slot.active = true;
    slot.hp = slot.maxHp;
    slot.fireTimer = 1.35;
    slot.beamActiveTimer = 0;
    slot.beamMesh.visible = false;
    slot.group.visible = true;
    return slot;
  }

  public releaseRailStrider(slot: PooledRailStrider): void {
    slot.active = false;
    slot.beamActiveTimer = 0;
    slot.beamMesh.visible = false;
    slot.group.visible = false;
    slot.group.position.set(0, POOL_PARK_Y, 0);
  }

  public acquireAegisTank(): PooledAegisTank | null {
    const slot = this.aegisTanks.find((t) => !t.active);
    if (!slot) return null;
    slot.active = true;
    slot.hp = slot.maxHp;
    slot.shieldCharges = 3;
    slot.shieldArcMesh.visible = true;
    slot.lateralDir = Math.random() < 0.5 ? -1 : 1;
    slot.fireTimer = 1.7;
    slot.age = 0;
    slot.turretPivot.rotation.set(0, 0, 0);
    slot.group.visible = true;
    return slot;
  }

  public releaseAegisTank(slot: PooledAegisTank): void {
    slot.active = false;
    slot.group.visible = false;
    slot.group.position.set(0, POOL_PARK_Y, 0);
  }

  public acquireHeliosArtillery(): PooledHeliosArtillery | null {
    const slot = this.heliosArtilleries.find((h) => !h.active);
    if (!slot) return null;
    slot.active = true;
    slot.hp = slot.maxHp;
    slot.chargeTimer = 1.5;
    slot.recoil = 0;
    slot.age = 0;
    slot.turretPivot.rotation.set(0, 0, 0);
    slot.twinBarrels.position.z = 0.75;
    slot.group.visible = true;
    return slot;
  }

  public releaseHeliosArtillery(slot: PooledHeliosArtillery): void {
    slot.active = false;
    slot.group.visible = false;
    slot.group.position.set(0, POOL_PARK_Y, 0);
  }

  public releaseAll(): void {
    for (const r of this.railStriders) this.releaseRailStrider(r);
    for (const t of this.aegisTanks) this.releaseAegisTank(t);
    for (const h of this.heliosArtilleries) this.releaseHeliosArtillery(h);
  }
}
