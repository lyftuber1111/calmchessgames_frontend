import * as THREE from 'three';
import { GameAssets } from './assets';
import { createCrackedCoreMaterial, createHexBreachMaterial } from './shaders';
import { TRENCH_HALF_H, TRENCH_HALF_W } from './trench';
import { EnvironmentPoolLike, GateType, LaserGridPattern } from './types';

export type BreachPhase = 'intact' | 'imploding' | 'shattered';
const POOL_PARK_Y = -10000;

export interface ActiveLaserArray {
  group: THREE.Group;
  pattern: LaserGridPattern;
  gateType: GateType;
  dist: number;
  speed: number;
  phase: number;
  humPlayed: boolean;
  warned: boolean;
  resolved: boolean;
  active: boolean;
  inPool: boolean;
  physicsEnabled: boolean;
  movementEnabled: boolean;
  vfxEnabled?: boolean;
  sfxEnabled?: boolean;
  sfxOwnerId?: string;
  sweepCarriage: THREE.Group | null;
  sweepX: number;
  beamPulseGroups: THREE.Mesh[];
  safeCenterX: number;
  safeCenterY: number;

  // Cracked Cyan-Core Gate state
  coreCenterX: number;
  coreCenterY: number;
  coreHalfW: number;
  coreHalfH: number;
  coreHp: number;
  coreMaxHp: number;
  breached: boolean;
  breachPhase: BreachPhase;
  breachTimer: number;
  breachImplodeDuration: number;
  coreHitFlash: number;
  corePanelMesh: THREE.Mesh | null;
  coreCrystalGroup: THREE.Group | null;
  coreMaterial: THREE.ShaderMaterial | null;
  hexBreachMesh: THREE.Mesh | null;
  hexBreachMaterial: THREE.ShaderMaterial | null;
  breachGuideMeshes: THREE.Mesh[];

  // Sweeping Scanner Beam state
  scannerAxis: 'horizontal' | 'vertical' | null;
  scannerPos: number;
  scannerHalfBand: number;
  scannerBeamGroup: THREE.Group | null;
  scannerCountered: boolean;
}

function createHazardStripeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#181d2c';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#ffb703';
  const stripeW = 24;
  for (let i = -128; i < 256; i += stripeW * 2) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + stripeW, 0);
    ctx.lineTo(i + stripeW - 128, 128);
    ctx.lineTo(i - 128, 128);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.repeat.set(2, 1);
  return tex;
}

export function getGateTypeForPattern(pattern: LaserGridPattern): GateType {
  if (pattern === 'core_center' || pattern === 'core_left' || pattern === 'core_right') {
    return 'cracked_core';
  }
  if (pattern === 'scanner_horizontal' || pattern === 'scanner_vertical') {
    return 'scanner_sweep';
  }
  return 'solid';
}

/**
 * Shared-geometry & pooled-instance manager for high-craft 3D hybrid gate arrays:
 * 1. Solid Emitters (magenta laser barriers with open safe lanes)
 * 2. Cracked Cyan-Core Gates (shootable cyan-core panels that implode into a hex grid & shatter)
 * 3. Sweeping Scanner Beams (amber/gold sweeping laser blades rewarding timed dash or shield parry)
 */
export class LaserArraySystem {
  private readonly scene: THREE.Scene;

  // Shared materials
  private readonly armorMat: THREE.MeshStandardMaterial;
  private readonly trimMat: THREE.MeshStandardMaterial;
  private readonly hazardStripeMat: THREE.MeshStandardMaterial;
  private readonly lensMat: THREE.MeshStandardMaterial;
  private readonly cyanLensMat: THREE.MeshStandardMaterial;
  private readonly scannerLensMat: THREE.MeshStandardMaterial;
  private readonly beaconMat: THREE.MeshStandardMaterial;
  private readonly cyanBeaconMat: THREE.MeshStandardMaterial;
  private readonly railMat: THREE.MeshStandardMaterial;
  private readonly beamCoreMat: THREE.MeshBasicMaterial;
  private readonly beamMidMat: THREE.MeshBasicMaterial;
  private readonly beamOuterMat: THREE.MeshBasicMaterial;
  private readonly scannerCoreMat: THREE.MeshBasicMaterial;
  private readonly scannerMidMat: THREE.MeshBasicMaterial;
  private readonly scannerOuterMat: THREE.MeshBasicMaterial;
  private readonly scannerSheetMat: THREE.MeshBasicMaterial;
  private readonly flareMat: THREE.MeshBasicMaterial;
  private readonly scannerFlareMat: THREE.MeshBasicMaterial;
  private readonly latticeMat: THREE.MeshBasicMaterial;
  private readonly safeGuideMat: THREE.MeshBasicMaterial;
  private readonly coreCrystalMat: THREE.MeshStandardMaterial;
  private readonly coreRingMat: THREE.MeshBasicMaterial;

  // Shared emitter geometries (emitter oriented shooting along +Y in local space)
  private readonly basePlateGeo = new THREE.BoxGeometry(1.18, 0.32, 1.34);
  private readonly hazardCollarGeo = new THREE.BoxGeometry(0.94, 0.24, 1.06);
  private readonly finGeo = new THREE.BoxGeometry(0.16, 0.68, 0.88);
  private readonly barrelGeo = new THREE.CylinderGeometry(0.24, 0.34, 0.56, 8);
  private readonly focusRingGeo = new THREE.TorusGeometry(0.26, 0.055, 8, 16);
  private readonly lensGeo = new THREE.SphereGeometry(0.19, 10, 8);
  private readonly beaconGeo = new THREE.BoxGeometry(0.76, 0.12, 0.14);
  private readonly flareGeo = new THREE.CircleGeometry(0.48, 16);

  // Shared beam unit cylinders (height = 1, scaled along Y)
  private readonly beamCoreGeo = new THREE.CylinderGeometry(0.068, 0.068, 1, 8, 1, true);
  private readonly beamMidGeo = new THREE.CylinderGeometry(0.19, 0.19, 1, 10, 1, true);
  private readonly beamOuterGeo = new THREE.CylinderGeometry(0.42, 0.42, 1, 10, 1, true);

  // Shared scanner blade geometries (unit height along Y)
  private readonly scannerCoreGeo = new THREE.CylinderGeometry(0.095, 0.095, 1, 8, 1, true);
  private readonly scannerMidGeo = new THREE.CylinderGeometry(0.26, 0.26, 1, 10, 1, true);
  private readonly scannerOuterGeo = new THREE.CylinderGeometry(0.58, 0.58, 1, 10, 1, true);

  // Shared rail unit boxes
  private readonly railUnitGeo = new THREE.BoxGeometry(1, 0.26, 0.56);
  private readonly railTrimUnitGeo = new THREE.BoxGeometry(1, 0.09, 0.62);

  // Shared cracked-core centerpiece geometries
  private readonly coreCrystalGeo = new THREE.OctahedronGeometry(0.68, 0);
  private readonly coreRingOuterGeo = new THREE.TorusGeometry(1.18, 0.055, 8, 6);
  private readonly coreRingInnerGeo = new THREE.TorusGeometry(0.86, 0.04, 8, 6);
  private readonly corePylonGeo = new THREE.BoxGeometry(0.32, 1, 0.48);

  // Per-level EnvironmentPool binding so runtime spawns allocate zero geometries/materials
  private envPool: EnvironmentPoolLike | null = null;
  private readonly registeredPools = new WeakSet<EnvironmentPoolLike>();
  private poolPerPattern: number;

  constructor(
    scene: THREE.Scene,
    assets: GameAssets,
    options?: { environmentPool?: EnvironmentPoolLike; poolPerPattern?: number }
  ) {
    this.scene = scene;
    this.poolPerPattern = options?.poolPerPattern ?? 2;

    this.armorMat = new THREE.MeshStandardMaterial({
      map: assets.hullMetalMap,
      normalMap: assets.hullMetalNormal,
      roughnessMap: assets.hullMetalRoughness,
      color: new THREE.Color(0x4c628c),
      metalness: 0.72,
      roughness: 0.34,
      emissive: new THREE.Color(0x101c38),
      emissiveIntensity: 0.45,
    });

    this.trimMat = new THREE.MeshStandardMaterial({
      color: 0x1b243c,
      metalness: 0.85,
      roughness: 0.26,
      emissive: 0x0a1024,
      emissiveIntensity: 0.3,
    });

    this.hazardStripeMat = new THREE.MeshStandardMaterial({
      map: createHazardStripeTexture(),
      metalness: 0.35,
      roughness: 0.42,
      emissive: new THREE.Color(0x553300),
      emissiveIntensity: 0.42,
    });

    this.lensMat = new THREE.MeshStandardMaterial({
      color: 0xff66aa,
      emissive: 0xff1470,
      emissiveIntensity: 2.6,
      roughness: 0.12,
      metalness: 0.1,
    });

    this.cyanLensMat = new THREE.MeshStandardMaterial({
      color: 0x7df9ff,
      emissive: 0x00e5ff,
      emissiveIntensity: 2.8,
      roughness: 0.12,
      metalness: 0.1,
    });

    this.scannerLensMat = new THREE.MeshStandardMaterial({
      color: 0xffe484,
      emissive: 0xffb703,
      emissiveIntensity: 2.8,
      roughness: 0.12,
      metalness: 0.1,
    });

    this.beaconMat = new THREE.MeshStandardMaterial({
      color: 0xff9f1c,
      emissive: 0xff4d00,
      emissiveIntensity: 2.2,
      roughness: 0.2,
      metalness: 0.1,
    });

    this.cyanBeaconMat = new THREE.MeshStandardMaterial({
      color: 0x7df9ff,
      emissive: 0x00f0ff,
      emissiveIntensity: 2.4,
      roughness: 0.18,
      metalness: 0.1,
    });

    this.railMat = new THREE.MeshStandardMaterial({
      map: assets.hullMetalMap,
      normalMap: assets.hullMetalNormal,
      color: new THREE.Color(0x36476b),
      metalness: 0.75,
      roughness: 0.36,
      emissive: new THREE.Color(0x0d152a),
      emissiveIntensity: 0.35,
    });

    this.beamCoreMat = new THREE.MeshBasicMaterial({
      color: 0xfff2f8,
      transparent: true,
      opacity: 0.98,
    });

    this.beamMidMat = new THREE.MeshBasicMaterial({
      color: 0xff1e82,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.beamOuterMat = new THREE.MeshBasicMaterial({
      color: 0xff0d68,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.scannerCoreMat = new THREE.MeshBasicMaterial({
      color: 0xfffbe6,
      transparent: true,
      opacity: 0.98,
    });

    this.scannerMidMat = new THREE.MeshBasicMaterial({
      color: 0xffb703,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.scannerOuterMat = new THREE.MeshBasicMaterial({
      color: 0xff8c00,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.scannerSheetMat = new THREE.MeshBasicMaterial({
      color: 0xffc300,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.flareMat = new THREE.MeshBasicMaterial({
      color: 0xff4da6,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.scannerFlareMat = new THREE.MeshBasicMaterial({
      color: 0xffd166,
      transparent: true,
      opacity: 0.8,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.latticeMat = new THREE.MeshBasicMaterial({
      color: 0xff1e8a,
      transparent: true,
      opacity: 0.085,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.safeGuideMat = new THREE.MeshBasicMaterial({
      color: 0x00f5ff,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.coreCrystalMat = new THREE.MeshStandardMaterial({
      color: 0x80faff,
      emissive: 0x00f0ff,
      emissiveIntensity: 3.1,
      roughness: 0.08,
      metalness: 0.2,
    });

    this.coreRingMat = new THREE.MeshBasicMaterial({
      color: 0x4df7ff,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    if (options?.environmentPool) {
      this.setEnvironmentPool(options.environmentPool);
    }
  }

  /**
   * Binds a level-specific EnvironmentPool and pre-allocates all laser array patterns,
   * parking them at y = -10000 with physics & movement suspended.
   */
  setEnvironmentPool(envPool: EnvironmentPoolLike, poolPerPattern?: number): void {
    if (poolPerPattern) this.poolPerPattern = poolPerPattern;
    this.envPool = envPool;

    if (this.registeredPools.has(envPool)) return;
    const patterns: LaserGridPattern[] = [
      'left_open',
      'right_open',
      'center_open',
      'high_gap',
      'low_gap',
      'sweep',
      'core_center',
      'core_left',
      'core_right',
      'scanner_horizontal',
      'scanner_vertical',
    ];
    for (const pattern of patterns) {
      for (let i = 0; i < this.poolPerPattern; i++) {
        const arr = this.buildLaserArray(pattern);
        arr.group.position.set(0, POOL_PARK_Y, 0);
        arr.group.visible = false;
        this.scene.add(arr.group);
        envPool.registerLaserArray(pattern, arr);
      }
    }
    this.registeredPools.add(envPool);
  }

  /**
   * Builds a detailed mechanical wall/ceiling/floor emitter housing shooting along local +Y.
   */
  private createMechanicalEmitter(variant: 'solid' | 'cyan' | 'scanner' = 'solid'): THREE.Group {
    const g = new THREE.Group();

    const base = new THREE.Mesh(this.basePlateGeo, this.armorMat);
    base.position.set(0, 0.16, 0);
    g.add(base);

    const collar = new THREE.Mesh(this.hazardCollarGeo, this.hazardStripeMat);
    collar.position.set(0, 0.42, 0);
    g.add(collar);

    const finL = new THREE.Mesh(this.finGeo, this.trimMat);
    finL.position.set(-0.46, 0.48, 0);
    finL.rotation.z = -0.14;
    g.add(finL);

    const finR = new THREE.Mesh(this.finGeo, this.trimMat);
    finR.position.set(0.46, 0.48, 0);
    finR.rotation.z = 0.14;
    g.add(finR);

    const barrel = new THREE.Mesh(this.barrelGeo, this.armorMat);
    barrel.position.set(0, 0.76, 0);
    g.add(barrel);

    const chosenLens =
      variant === 'cyan' ? this.cyanLensMat : variant === 'scanner' ? this.scannerLensMat : this.lensMat;
    const chosenBeacon = variant === 'cyan' ? this.cyanBeaconMat : this.beaconMat;
    const chosenFlare = variant === 'scanner' ? this.scannerFlareMat : this.flareMat;

    const focusRing = new THREE.Mesh(this.focusRingGeo, chosenLens);
    focusRing.rotation.x = Math.PI / 2;
    focusRing.position.set(0, 1.02, 0);
    g.add(focusRing);

    const lens = new THREE.Mesh(this.lensGeo, chosenLens);
    lens.position.set(0, 1.0, 0);
    g.add(lens);

    // Front-facing pulsing hazard beacon bar (faces +Z toward oncoming player)
    const beacon = new THREE.Mesh(this.beaconGeo, chosenBeacon);
    beacon.position.set(0, 0.56, 0.56);
    g.add(beacon);

    // Subtle muzzle flare facing player camera (+Z)
    const flare = new THREE.Mesh(this.flareGeo, chosenFlare);
    flare.position.set(0, 1.08, 0.08);
    g.add(flare);

    return g;
  }

  /**
   * Builds a 3-layer volumetric 3D laser beam (hot white core + magenta plasma + outer glow)
   * spanning `length` along local Y.
   */
  private createLaserBeam(length: number, pulseOut: THREE.Mesh[]): THREE.Group {
    const g = new THREE.Group();

    const core = new THREE.Mesh(this.beamCoreGeo, this.beamCoreMat);
    core.scale.set(1, length, 1);
    g.add(core);

    const mid = new THREE.Mesh(this.beamMidGeo, this.beamMidMat);
    mid.scale.set(1, length, 1);
    g.add(mid);
    pulseOut.push(mid);

    const outer = new THREE.Mesh(this.beamOuterGeo, this.beamOuterMat);
    outer.scale.set(1, length, 1);
    g.add(outer);
    pulseOut.push(outer);

    return g;
  }

  /**
   * Builds a bright amber-gold sweeping scanner beam blade spanning `length` along local Y.
   */
  private createScannerBeam(length: number): THREE.Group {
    const g = new THREE.Group();

    const core = new THREE.Mesh(this.scannerCoreGeo, this.scannerCoreMat);
    core.scale.set(1, length, 1);
    g.add(core);

    const mid = new THREE.Mesh(this.scannerMidGeo, this.scannerMidMat);
    mid.scale.set(1, length, 1);
    g.add(mid);

    const outer = new THREE.Mesh(this.scannerOuterGeo, this.scannerOuterMat);
    outer.scale.set(1, length, 1);
    g.add(outer);

    // Translucent volumetric sweep blade sheen
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(1.15, length), this.scannerSheetMat);
    sheet.position.z = -0.15;
    g.add(sheet);

    return g;
  }

  private addVerticalBeamUnit(
    parent: THREE.Group,
    x: number,
    pulseOut: THREE.Mesh[]
  ): void {
    const floorEmitter = this.createMechanicalEmitter('solid');
    floorEmitter.position.set(x, -TRENCH_HALF_H, 0);
    parent.add(floorEmitter);

    const ceilEmitter = this.createMechanicalEmitter('solid');
    ceilEmitter.position.set(x, TRENCH_HALF_H, 0);
    ceilEmitter.rotation.z = Math.PI;
    parent.add(ceilEmitter);

    const span = TRENCH_HALF_H * 2 - 2.0;
    const beam = this.createLaserBeam(span, pulseOut);
    beam.position.set(x, 0, 0);
    parent.add(beam);
  }

  private addHorizontalBeamUnit(
    parent: THREE.Group,
    y: number,
    pulseOut: THREE.Mesh[]
  ): void {
    const leftEmitter = this.createMechanicalEmitter('solid');
    leftEmitter.position.set(-TRENCH_HALF_W, y, 0);
    leftEmitter.rotation.z = -Math.PI / 2;
    parent.add(leftEmitter);

    const rightEmitter = this.createMechanicalEmitter('solid');
    rightEmitter.position.set(TRENCH_HALF_W, y, 0);
    rightEmitter.rotation.z = Math.PI / 2;
    parent.add(rightEmitter);

    const span = TRENCH_HALF_W * 2 - 2.0;
    const beam = this.createLaserBeam(span, pulseOut);
    beam.position.set(0, y, 0);
    beam.rotation.z = Math.PI / 2;
    parent.add(beam);
  }

  private addGantryRail(
    parent: THREE.Group,
    cx: number,
    cy: number,
    length: number,
    vertical: boolean
  ): void {
    const rail = new THREE.Mesh(this.railUnitGeo, this.railMat);
    rail.scale.set(length, 1, 1);
    rail.position.set(cx, cy, 0);
    if (vertical) rail.rotation.z = Math.PI / 2;
    parent.add(rail);

    const trim = new THREE.Mesh(this.railTrimUnitGeo, this.hazardStripeMat);
    trim.scale.set(length, 1, 1);
    trim.position.set(cx, cy, 0.24);
    if (vertical) trim.rotation.z = Math.PI / 2;
    parent.add(trim);
  }

  /**
   * Builds the shootable cracked cyan-core barrier section + hidden hex-breach implosion mesh
   * and safe-lane breach guides at local (centerX, 0).
   */
  private buildCrackedCoreSection(
    parent: THREE.Group,
    centerX: number,
    halfW: number,
    halfH: number
  ): {
    corePanelMesh: THREE.Mesh;
    coreCrystalGroup: THREE.Group;
    coreMaterial: THREE.ShaderMaterial;
    hexBreachMesh: THREE.Mesh;
    hexBreachMaterial: THREE.ShaderMaterial;
    breachGuideMeshes: THREE.Mesh[];
  } {
    const panelW = halfW * 2;
    const panelH = halfH * 2;

    // Cyan-accented framing pylons on left & right of the breachable panel
    const breachGuideMeshes: THREE.Mesh[] = [];
    for (const side of [-1, 1]) {
      const px = centerX + side * (halfW + 0.16);
      const pylon = new THREE.Mesh(this.corePylonGeo, this.armorMat);
      pylon.scale.set(1, panelH + 0.4, 1);
      pylon.position.set(px, 0, 0);
      parent.add(pylon);

      const clampTop = this.createMechanicalEmitter('cyan');
      clampTop.position.set(px, TRENCH_HALF_H, 0);
      clampTop.rotation.z = Math.PI;
      clampTop.scale.setScalar(0.8);
      parent.add(clampTop);

      const clampBot = this.createMechanicalEmitter('cyan');
      clampBot.position.set(px, -TRENCH_HALF_H, 0);
      clampBot.scale.setScalar(0.8);
      parent.add(clampBot);

      // Safe-lane cyan guide bar (lights up once breached!)
      const guide = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, TRENCH_HALF_H * 1.82, 0.16),
        this.safeGuideMat
      );
      guide.position.set(centerX + side * (halfW - 0.08), 0, 0.28);
      guide.visible = false;
      parent.add(guide);
      breachGuideMeshes.push(guide);
    }

    // Glowing cracked cyan-core energy panel
    const coreMaterial = createCrackedCoreMaterial();
    const corePanelMesh = new THREE.Mesh(new THREE.PlaneGeometry(panelW, panelH), coreMaterial);
    corePanelMesh.position.set(centerX, 0, 0.06);
    parent.add(corePanelMesh);

    // 3D glowing cyan crystal core + rotating hex containment rings in the middle
    const coreCrystalGroup = new THREE.Group();
    coreCrystalGroup.position.set(centerX, 0, 0.22);

    const crystal = new THREE.Mesh(this.coreCrystalGeo, this.coreCrystalMat);
    coreCrystalGroup.add(crystal);

    const ringOuter = new THREE.Mesh(this.coreRingOuterGeo, this.coreRingMat);
    coreCrystalGroup.add(ringOuter);

    const ringInner = new THREE.Mesh(this.coreRingInnerGeo, this.coreRingMat);
    ringInner.rotation.z = Math.PI / 6;
    coreCrystalGroup.add(ringInner);

    parent.add(coreCrystalGroup);

    // Hexagon grid implosion overlay mesh (becomes visible when shot open!)
    const hexBreachMaterial = createHexBreachMaterial();
    const hexBreachMesh = new THREE.Mesh(new THREE.PlaneGeometry(panelW, panelH), hexBreachMaterial);
    hexBreachMesh.position.set(centerX, 0, 0.12);
    hexBreachMesh.visible = false;
    parent.add(hexBreachMesh);

    return {
      corePanelMesh,
      coreCrystalGroup,
      coreMaterial,
      hexBreachMesh,
      hexBreachMaterial,
      breachGuideMeshes,
    };
  }

  private buildLaserArray(pattern: LaserGridPattern): ActiveLaserArray {
    const group = new THREE.Group();
    const gateType = getGateTypeForPattern(pattern);
    const beamPulseGroups: THREE.Mesh[] = [];
    let sweepCarriage: THREE.Group | null = null;
    let safeCenterX = 0;
    let safeCenterY = 0;

    // Cracked core defaults
    let coreCenterX = 0;
    const coreCenterY = 0;
    let coreHalfW = 0;
    let coreHalfH = 0;
    let corePanelMesh: THREE.Mesh | null = null;
    let coreCrystalGroup: THREE.Group | null = null;
    let coreMaterial: THREE.ShaderMaterial | null = null;
    let hexBreachMesh: THREE.Mesh | null = null;
    let hexBreachMaterial: THREE.ShaderMaterial | null = null;
    let breachGuideMeshes: THREE.Mesh[] = [];

    // Scanner defaults
    let scannerAxis: 'horizontal' | 'vertical' | null = null;
    let scannerBeamGroup: THREE.Group | null = null;

    if (pattern === 'left_open' || pattern === 'right_open') {
      const sign = pattern === 'left_open' ? 1 : -1;
      safeCenterX = -sign * 4.6;
      safeCenterY = 0;

      this.addGantryRail(group, sign * 3.5, -TRENCH_HALF_H + 0.1, TRENCH_HALF_W + 1.5, false);
      this.addGantryRail(group, sign * 3.5, TRENCH_HALF_H - 0.1, TRENCH_HALF_W + 1.5, false);

      const beamXs = [-0.6, 1.8, 4.2, 6.5].map((x) => x * sign);
      for (const bx of beamXs) {
        this.addVerticalBeamUnit(group, bx, beamPulseGroups);
      }

      const hazeW = 7.8;
      const haze = new THREE.Mesh(
        new THREE.PlaneGeometry(hazeW, TRENCH_HALF_H * 1.85),
        this.latticeMat
      );
      haze.position.set(sign * 3.1, 0, 0);
      group.add(haze);

      const guide = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, TRENCH_HALF_H * 1.82, 0.14),
        this.safeGuideMat
      );
      guide.position.set(-sign * 1.35, 0, 0.28);
      group.add(guide);
    } else if (pattern === 'center_open') {
      safeCenterX = 0;
      safeCenterY = 0;

      for (const side of [-1, 1]) {
        this.addGantryRail(group, side * 5.4, -TRENCH_HALF_H + 0.1, 5.4, false);
        this.addGantryRail(group, side * 5.4, TRENCH_HALF_H - 0.1, 5.4, false);

        for (const bx of [3.2, 5.0, 6.8]) {
          this.addVerticalBeamUnit(group, side * bx, beamPulseGroups);
        }

        const haze = new THREE.Mesh(
          new THREE.PlaneGeometry(4.4, TRENCH_HALF_H * 1.85),
          this.latticeMat
        );
        haze.position.set(side * 5.1, 0, 0);
        group.add(haze);

        const guide = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, TRENCH_HALF_H * 1.82, 0.14),
          this.safeGuideMat
        );
        guide.position.set(side * 2.55, 0, 0.28);
        group.add(guide);
      }
    } else if (pattern === 'high_gap' || pattern === 'low_gap') {
      const sign = pattern === 'high_gap' ? -1 : 1;
      safeCenterX = 0;
      safeCenterY = -sign * 2.5;

      this.addGantryRail(group, -TRENCH_HALF_W + 0.12, sign * 2.1, TRENCH_HALF_H + 1.2, true);
      this.addGantryRail(group, TRENCH_HALF_W - 0.12, sign * 2.1, TRENCH_HALF_H + 1.2, true);

      const beamYs = [0.1, 1.4, 2.75, 4.1].map((y) => y * sign);
      for (const by of beamYs) {
        this.addHorizontalBeamUnit(group, by, beamPulseGroups);
      }

      const haze = new THREE.Mesh(
        new THREE.PlaneGeometry(TRENCH_HALF_W * 1.85, 4.7),
        this.latticeMat
      );
      haze.position.set(0, sign * 2.2, 0);
      group.add(haze);

      const guide = new THREE.Mesh(
        new THREE.BoxGeometry(TRENCH_HALF_W * 1.82, 0.14, 0.14),
        this.safeGuideMat
      );
      guide.position.set(0, -sign * 0.55, 0.28);
      group.add(guide);
    } else if (pattern === 'sweep') {
      this.addGantryRail(group, 0, -TRENCH_HALF_H + 0.1, TRENCH_HALF_W * 2, false);
      this.addGantryRail(group, 0, TRENCH_HALF_H - 0.1, TRENCH_HALF_W * 2, false);

      sweepCarriage = new THREE.Group();
      for (const bx of [-1.6, 0, 1.6]) {
        this.addVerticalBeamUnit(sweepCarriage, bx, beamPulseGroups);
      }
      const haze = new THREE.Mesh(
        new THREE.PlaneGeometry(3.8, TRENCH_HALF_H * 1.85),
        this.latticeMat
      );
      sweepCarriage.add(haze);
      group.add(sweepCarriage);
    } else if (pattern === 'core_center') {
      // Full-trench gate: solid magenta flanks + shootable cracked cyan-core panel in center
      coreCenterX = 0;
      coreHalfW = 2.75;
      coreHalfH = TRENCH_HALF_H - 0.55;
      safeCenterX = 0;
      safeCenterY = 0;

      this.addGantryRail(group, 0, -TRENCH_HALF_H + 0.1, TRENCH_HALF_W * 2, false);
      this.addGantryRail(group, 0, TRENCH_HALF_H - 0.1, TRENCH_HALF_W * 2, false);

      for (const side of [-1, 1]) {
        for (const bx of [3.5, 5.2, 6.8]) {
          this.addVerticalBeamUnit(group, side * bx, beamPulseGroups);
        }
        const haze = new THREE.Mesh(
          new THREE.PlaneGeometry(4.1, TRENCH_HALF_H * 1.85),
          this.latticeMat
        );
        haze.position.set(side * 5.2, 0, 0);
        group.add(haze);
      }

      const built = this.buildCrackedCoreSection(group, coreCenterX, coreHalfW, coreHalfH);
      corePanelMesh = built.corePanelMesh;
      coreCrystalGroup = built.coreCrystalGroup;
      coreMaterial = built.coreMaterial;
      hexBreachMesh = built.hexBreachMesh;
      hexBreachMaterial = built.hexBreachMaterial;
      breachGuideMeshes = built.breachGuideMeshes;
    } else if (pattern === 'core_left' || pattern === 'core_right') {
      // Solid magenta barrier on one side + shootable cracked cyan-core panel on the other
      const coreSign = pattern === 'core_left' ? -1 : 1;
      coreCenterX = coreSign * 3.9;
      coreHalfW = 2.85;
      coreHalfH = TRENCH_HALF_H - 0.55;
      safeCenterX = coreCenterX;
      safeCenterY = 0;

      this.addGantryRail(group, 0, -TRENCH_HALF_H + 0.1, TRENCH_HALF_W * 2, false);
      this.addGantryRail(group, 0, TRENCH_HALF_H - 0.1, TRENCH_HALF_W * 2, false);

      const solidSign = -coreSign;
      const beamXs = [-0.4, 1.8, 4.1, 6.4].map((x) => x * solidSign);
      for (const bx of beamXs) {
        this.addVerticalBeamUnit(group, bx, beamPulseGroups);
      }
      const haze = new THREE.Mesh(
        new THREE.PlaneGeometry(7.8, TRENCH_HALF_H * 1.85),
        this.latticeMat
      );
      haze.position.set(solidSign * 3.0, 0, 0);
      group.add(haze);

      const built = this.buildCrackedCoreSection(group, coreCenterX, coreHalfW, coreHalfH);
      corePanelMesh = built.corePanelMesh;
      coreCrystalGroup = built.coreCrystalGroup;
      coreMaterial = built.coreMaterial;
      hexBreachMesh = built.hexBreachMesh;
      hexBreachMaterial = built.hexBreachMaterial;
      breachGuideMeshes = built.breachGuideMeshes;
    } else if (pattern === 'scanner_horizontal') {
      // Sweeping amber-gold horizontal scanner beam moving up and down along wall tracks
      scannerAxis = 'horizontal';
      safeCenterX = 0;
      safeCenterY = 0;

      this.addGantryRail(group, -TRENCH_HALF_W + 0.12, 0, TRENCH_HALF_H * 2, true);
      this.addGantryRail(group, TRENCH_HALF_W - 0.12, 0, TRENCH_HALF_H * 2, true);

      scannerBeamGroup = new THREE.Group();
      const leftCarriage = this.createMechanicalEmitter('scanner');
      leftCarriage.position.set(-TRENCH_HALF_W, 0, 0);
      leftCarriage.rotation.z = -Math.PI / 2;
      scannerBeamGroup.add(leftCarriage);

      const rightCarriage = this.createMechanicalEmitter('scanner');
      rightCarriage.position.set(TRENCH_HALF_W, 0, 0);
      rightCarriage.rotation.z = Math.PI / 2;
      scannerBeamGroup.add(rightCarriage);

      const span = TRENCH_HALF_W * 2 - 2.0;
      const beam = this.createScannerBeam(span);
      beam.rotation.z = Math.PI / 2;
      scannerBeamGroup.add(beam);

      group.add(scannerBeamGroup);
    } else {
      // 'scanner_vertical': sweeping amber-gold vertical scanner beam moving left & right along floor/ceiling tracks
      scannerAxis = 'vertical';
      safeCenterX = 0;
      safeCenterY = 0;

      this.addGantryRail(group, 0, -TRENCH_HALF_H + 0.1, TRENCH_HALF_W * 2, false);
      this.addGantryRail(group, 0, TRENCH_HALF_H - 0.1, TRENCH_HALF_W * 2, false);

      scannerBeamGroup = new THREE.Group();
      const floorCarriage = this.createMechanicalEmitter('scanner');
      floorCarriage.position.set(0, -TRENCH_HALF_H, 0);
      scannerBeamGroup.add(floorCarriage);

      const ceilCarriage = this.createMechanicalEmitter('scanner');
      ceilCarriage.position.set(0, TRENCH_HALF_H, 0);
      ceilCarriage.rotation.z = Math.PI;
      scannerBeamGroup.add(ceilCarriage);

      const span = TRENCH_HALF_H * 2 - 2.0;
      const beam = this.createScannerBeam(span);
      scannerBeamGroup.add(beam);

      group.add(scannerBeamGroup);
    }

    return {
      group,
      pattern,
      gateType,
      dist: 138,
      speed: 28,
      phase: 0,
      humPlayed: false,
      warned: false,
      resolved: false,
      active: false,
      inPool: true,
      physicsEnabled: false,
      movementEnabled: false,
      vfxEnabled: false,
      sfxEnabled: false,
      sweepCarriage,
      sweepX: 0,
      beamPulseGroups,
      safeCenterX,
      safeCenterY,
      coreCenterX,
      coreCenterY,
      coreHalfW,
      coreHalfH,
      coreHp: 3,
      coreMaxHp: 3,
      breached: false,
      breachPhase: 'intact',
      breachTimer: 0,
      breachImplodeDuration: 0.24,
      coreHitFlash: 0,
      corePanelMesh,
      coreCrystalGroup,
      coreMaterial,
      hexBreachMesh,
      hexBreachMaterial,
      breachGuideMeshes,
      scannerAxis,
      scannerPos: 0,
      scannerHalfBand: 1.75,
      scannerBeamGroup,
      scannerCountered: false,
    };
  }

  acquire(pattern: LaserGridPattern, spawnDist: number, speed: number): ActiveLaserArray {
    let arr = this.envPool?.acquireLaserArray<ActiveLaserArray>(pattern) ?? null;
    if (!arr) {
      arr = this.buildLaserArray(pattern);
      this.scene.add(arr.group);
      arr.active = true;
      arr.inPool = false;
      arr.physicsEnabled = true;
      arr.movementEnabled = true;
    }
    if (!arr.group.parent) {
      this.scene.add(arr.group);
    }
    arr.dist = spawnDist;
    arr.speed = speed;
    arr.phase = Math.random() * Math.PI * 2;
    arr.humPlayed = false;
    arr.warned = false;
    arr.resolved = false;
    arr.sweepX = 0;
    if (arr.sweepCarriage) {
      arr.sweepCarriage.position.x = 0;
    }

    // Reset cracked cyan-core state
    arr.coreHp = arr.coreMaxHp;
    arr.breached = false;
    arr.breachPhase = 'intact';
    arr.breachTimer = 0;
    arr.coreHitFlash = 0;
    if (arr.corePanelMesh) arr.corePanelMesh.visible = true;
    if (arr.coreCrystalGroup) {
      arr.coreCrystalGroup.visible = true;
      arr.coreCrystalGroup.scale.setScalar(1);
    }
    if (arr.coreMaterial) {
      arr.coreMaterial.uniforms.uDamage.value = 0;
      arr.coreMaterial.uniforms.uHitFlash.value = 0;
    }
    if (arr.hexBreachMesh) {
      arr.hexBreachMesh.visible = false;
      arr.hexBreachMesh.scale.set(1, 1, 1);
    }
    if (arr.hexBreachMaterial) {
      arr.hexBreachMaterial.uniforms.uProgress.value = 0;
    }
    for (const guide of arr.breachGuideMeshes) {
      guide.visible = false;
    }

    // Reset scanner beam state
    arr.scannerPos = 0;
    arr.scannerCountered = false;
    if (arr.scannerBeamGroup) {
      arr.scannerBeamGroup.visible = true;
      arr.scannerBeamGroup.position.set(0, 0, 0);
    }

    arr.group.visible = true;
    return arr;
  }

  release(arr: ActiveLaserArray): void {
    if (this.envPool) {
      this.envPool.releaseLaserArray(arr);
      return;
    }
    arr.active = false;
    arr.inPool = true;
    arr.physicsEnabled = false;
    arr.movementEnabled = false;
    arr.group.visible = false;
    arr.group.position.set(0, POOL_PARK_Y, 0);
  }

  /**
   * Applies pulse laser damage to a Cracked Cyan-Core Gate panel.
   * Returns 'damaged' | 'breached' | 'ignored'.
   */
  damageCore(arr: ActiveLaserArray, amount: number): 'damaged' | 'breached' | 'ignored' {
    if (arr.gateType !== 'cracked_core' || arr.breached) return 'ignored';
    arr.coreHp = Math.max(0, arr.coreHp - amount);
    arr.coreHitFlash = 1.0;

    if (arr.coreMaterial) {
      arr.coreMaterial.uniforms.uDamage.value = 1 - arr.coreHp / arr.coreMaxHp;
      arr.coreMaterial.uniforms.uHitFlash.value = 1.0;
    }

    if (arr.coreHp <= 0) {
      arr.breached = true;
      arr.breachPhase = 'imploding';
      arr.breachTimer = 0;
      if (arr.corePanelMesh) arr.corePanelMesh.visible = false;
      if (arr.coreCrystalGroup) arr.coreCrystalGroup.visible = false;
      if (arr.hexBreachMesh) {
        arr.hexBreachMesh.visible = true;
        arr.hexBreachMesh.scale.set(1, 1, 1);
      }
      if (arr.hexBreachMaterial) {
        arr.hexBreachMaterial.uniforms.uProgress.value = 0;
      }
      for (const guide of arr.breachGuideMeshes) {
        guide.visible = true;
      }
      arr.safeCenterX = arr.coreCenterX;
      arr.safeCenterY = 0;
      return 'breached';
    }

    return 'damaged';
  }

  /**
   * Neutralizes a sweeping scanner beam visually after a successful timed dash or shield parry.
   */
  markScannerCountered(arr: ActiveLaserArray): void {
    arr.scannerCountered = true;
    if (arr.scannerBeamGroup) {
      arr.scannerBeamGroup.visible = false;
    }
  }

  isOutOfView(arr: ActiveLaserArray, frustum?: THREE.Frustum | null): boolean {
    if (arr.dist < -6.0) return true;
    if (arr.dist > 165) return true;
    if (frustum && arr.dist < 6.0 && this.envPool?.isPositionInFov) {
      return !this.envPool.isPositionInFov(arr.group.position, 10.5, frustum, 165);
    }
    return false;
  }

  /**
   * Animates shared emitter beacons, laser shimmer, sweeping carriages,
   * cracked cyan-core pulses, hex-grid implosions, and sweeping scanner beams.
   */
  animate(
    arrays: ActiveLaserArray[],
    elapsed: number,
    dt: number,
    onHexShatter?: (arr: ActiveLaserArray) => void
  ): void {
    const strobe = 0.5 + 0.5 * Math.sin(elapsed * 14.0);
    this.beaconMat.emissiveIntensity = 1.1 + strobe * 2.4;
    this.cyanBeaconMat.emissiveIntensity = 1.4 + strobe * 2.2;
    this.lensMat.emissiveIntensity = 2.1 + strobe * 0.9;
    this.cyanLensMat.emissiveIntensity = 2.2 + strobe * 1.1;
    this.scannerLensMat.emissiveIntensity = 2.3 + strobe * 1.2;
    this.beamMidMat.opacity = 0.56 + 0.14 * Math.sin(elapsed * 26.0);
    this.beamOuterMat.opacity = 0.2 + 0.08 * Math.sin(elapsed * 18.0 + 0.8);
    this.scannerMidMat.opacity = 0.64 + 0.16 * Math.sin(elapsed * 30.0);
    this.scannerOuterMat.opacity = 0.24 + 0.1 * Math.sin(elapsed * 22.0);
    this.coreCrystalMat.emissiveIntensity = 2.6 + 0.9 * Math.sin(elapsed * 9.0);

    for (const arr of arrays) {
      if (!arr.active || arr.inPool || !arr.movementEnabled) continue;
      if (arr.pattern === 'sweep' && arr.sweepCarriage) {
        const oscX = Math.sin(elapsed * 1.9 + arr.phase) * 3.8;
        arr.sweepX = oscX;
        arr.sweepCarriage.position.x = oscX;
        arr.safeCenterX = oscX >= 0 ? -4.8 : 4.8;
        arr.safeCenterY = 0;
      } else if (arr.gateType === 'cracked_core') {
        if (arr.coreHitFlash > 0) {
          arr.coreHitFlash = Math.max(0, arr.coreHitFlash - dt * 6.5);
        }
        if (arr.coreMaterial) {
          arr.coreMaterial.uniforms.uTime.value = elapsed;
          arr.coreMaterial.uniforms.uHitFlash.value = arr.coreHitFlash;
        }
        if (arr.coreCrystalGroup && arr.coreCrystalGroup.visible) {
          arr.coreCrystalGroup.rotation.z = elapsed * 1.8 + arr.phase;
          const crystal = arr.coreCrystalGroup.children[0];
          if (crystal) {
            crystal.rotation.y = elapsed * 2.6;
            crystal.rotation.x = elapsed * 1.4;
          }
          const pulseScale = 1.0 + 0.08 * Math.sin(elapsed * 7.0) + arr.coreHitFlash * 0.22;
          arr.coreCrystalGroup.scale.setScalar(pulseScale);
        }
        if (arr.breachPhase === 'imploding' && arr.hexBreachMesh && arr.hexBreachMaterial) {
          arr.breachTimer += dt;
          const p = Math.min(1, arr.breachTimer / arr.breachImplodeDuration);
          arr.hexBreachMaterial.uniforms.uTime.value = elapsed;
          arr.hexBreachMaterial.uniforms.uProgress.value = p;
          // Rapidly implode the glowing cyan hexagon grid inward toward the breach core
          const easeIn = p * p;
          const sx = Math.max(0.16, 1.0 - easeIn * 0.82);
          const sy = Math.max(0.16, 1.0 - easeIn * 0.82);
          arr.hexBreachMesh.scale.set(sx, sy, 1);

          if (p >= 1) {
            arr.breachPhase = 'shattered';
            arr.hexBreachMesh.visible = false;
            onHexShatter?.(arr);
          }
        }
      } else if (arr.gateType === 'scanner_sweep' && arr.scannerBeamGroup && !arr.scannerCountered) {
        if (arr.scannerAxis === 'horizontal') {
          const oscY = Math.sin(elapsed * 2.15 + arr.phase) * (TRENCH_HALF_H - 1.35);
          arr.scannerPos = oscY;
          arr.scannerBeamGroup.position.y = oscY;
          arr.safeCenterX = 0;
          arr.safeCenterY = oscY >= 0 ? -3.0 : 3.0;
        } else {
          const oscX = Math.sin(elapsed * 2.05 + arr.phase) * (TRENCH_HALF_W - 1.8);
          arr.scannerPos = oscX;
          arr.scannerBeamGroup.position.x = oscX;
          arr.safeCenterX = oscX >= 0 ? -4.8 : 4.8;
          arr.safeCenterY = 0;
        }
      }
    }
  }

  /**
   * Returns true if the player at (playerX, playerY) hits a blocked laser/core/scanner zone.
   */
  checkCollision(arr: ActiveLaserArray, playerX: number, playerY: number): boolean {
    switch (arr.pattern) {
      case 'left_open':
        return playerX > -1.0;
      case 'right_open':
        return playerX < 1.0;
      case 'center_open':
        return Math.abs(playerX) > 2.75;
      case 'high_gap':
        return playerY < 0.35;
      case 'low_gap':
        return playerY > -0.35;
      case 'sweep':
        return Math.abs(playerX - arr.sweepX) < 2.05;
      case 'core_center':
      case 'core_left':
      case 'core_right': {
        // Entire gate blocks the trench unless the cracked cyan-core panel has been breached
        if (!arr.breached) return true;
        // Once breached, the cyan-core lane is open and safe!
        return Math.abs(playerX - arr.coreCenterX) > arr.coreHalfW + 0.25;
      }
      case 'scanner_horizontal':
        if (arr.scannerCountered) return false;
        return Math.abs(playerY - arr.scannerPos) < arr.scannerHalfBand;
      case 'scanner_vertical':
        if (arr.scannerCountered) return false;
        return Math.abs(playerX - arr.scannerPos) < arr.scannerHalfBand + 0.35;
    }
  }
}
