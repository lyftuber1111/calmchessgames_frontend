import * as THREE from 'three';

export interface RailgunAssembly {
  side: -1 | 1;
  gimbalMount: THREE.Group;
  barrelGroup: THREE.Group;
  recoilSlide: THREE.Group;
  pistonMesh: THREE.Mesh;
  muzzlePoint: THREE.Object3D;
  muzzleFlash: THREE.Group;
  heatVentMats: THREE.MeshStandardMaterial[];
  cyanStripMats: THREE.MeshStandardMaterial[];
  overclockArcMesh: THREE.Mesh;
  recoilOffset: number;
  muzzleTimer: number;
}

export class TwinRailgunRig {
  readonly root = new THREE.Group();
  readonly left: RailgunAssembly;
  readonly right: RailgunAssembly;
  readonly muzzleLight: THREE.PointLight;

  private activeBarrel: 0 | 1 = 0;
  private heat = 0; // 0..1
  private readonly coolColor = new THREE.Color(0x00e8ff);
  private readonly midColor = new THREE.Color(0x9d4edd);
  private readonly hotColor = new THREE.Color(0xff1e8a);
  private readonly tmpColor = new THREE.Color();
  private readonly targetQuat = new THREE.Quaternion();
  private readonly lookMatrix = new THREE.Matrix4();
  private readonly upVec = new THREE.Vector3(0, 1, 0);
  private readonly aimTargetCam = new THREE.Vector3();
  private readonly muzzleScratchA = new THREE.Vector3();
  private readonly muzzleScratchB = new THREE.Vector3();
  private readonly muzzleOutSingle: THREE.Vector3[] = [];
  private readonly muzzleOutTwin: THREE.Vector3[] = [];
  private readonly fireResult: { muzzles: THREE.Vector3[]; firedSide: -1 | 1 } = {
    muzzles: [],
    firedSide: -1,
  };

  constructor() {
    this.muzzleOutSingle = [this.muzzleScratchA];
    this.muzzleOutTwin = [this.muzzleScratchA, this.muzzleScratchB];
    this.left = this.buildRailgun(-1);
    this.right = this.buildRailgun(1);
    this.root.add(this.left.gimbalMount);
    this.root.add(this.right.gimbalMount);

    this.muzzleLight = new THREE.PointLight(0x00f0ff, 0, 9, 2);
    this.muzzleLight.position.set(0, -0.25, -1.1);
    this.root.add(this.muzzleLight);
  }

  getHeat(): number {
    return this.heat;
  }

  private buildRailgun(side: -1 | 1): RailgunAssembly {
    const gimbalMount = new THREE.Group();
    // Sleek wide-set foreground mount so lower center viewport stays completely clear
    gimbalMount.position.set(side * 0.62, -0.44, -0.78);

    // Dark-titanium sculpted chassis materials (high metalness, low specular blowout)
    const titaniumMat = new THREE.MeshStandardMaterial({
      color: 0x1b2333,
      metalness: 0.86,
      roughness: 0.28,
      emissive: 0x050914,
      emissiveIntensity: 0.2,
    });
    const gunmetalMat = new THREE.MeshStandardMaterial({
      color: 0x2c364c,
      metalness: 0.82,
      roughness: 0.34,
    });
    const chromePistonMat = new THREE.MeshStandardMaterial({
      color: 0x8ea4c8,
      metalness: 0.94,
      roughness: 0.16,
    });

    const cyanStripMat = new THREE.MeshStandardMaterial({
      color: 0x00f0ff,
      emissive: 0x00f0ff,
      emissiveIntensity: 2.1,
      roughness: 0.15,
      metalness: 0.1,
    });

    const heatVentMat = new THREE.MeshStandardMaterial({
      color: 0x00e8ff,
      emissive: 0x00e8ff,
      emissiveIntensity: 1.35,
      roughness: 0.2,
      metalness: 0.15,
    });

    // Gimbal yoke ring & base collar
    const yoke = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.018, 8, 18, Math.PI), gunmetalMat);
    yoke.rotation.x = Math.PI * 0.5;
    yoke.position.set(0, -0.05, 0.08);
    gimbalMount.add(yoke);

    const swivelCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, 0.1, 10), titaniumMat);
    swivelCollar.position.set(0, -0.07, 0.08);
    gimbalMount.add(swivelCollar);

    // Barrel swivel assembly (tracks reticle smoothly)
    const barrelGroup = new THREE.Group();
    gimbalMount.add(barrelGroup);

    // Rear receiver body (fixed to swivel)
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.11, 0.34), titaniumMat);
    receiver.position.set(0, 0, 0.04);
    barrelGroup.add(receiver);

    // Angled side armor bevels
    const bevelGeo = new THREE.BoxGeometry(0.025, 0.07, 0.32);
    const bevelL = new THREE.Mesh(bevelGeo, gunmetalMat);
    bevelL.position.set(-0.072, 0.01, 0.03);
    bevelL.rotation.z = 0.28;
    barrelGroup.add(bevelL);

    const bevelR = new THREE.Mesh(bevelGeo, gunmetalMat);
    bevelR.position.set(0.072, 0.01, 0.03);
    bevelR.rotation.z = -0.28;
    barrelGroup.add(bevelR);

    // Recoil sliding barrel + magnetic rails assembly
    const recoilSlide = new THREE.Group();
    barrelGroup.add(recoilSlide);

    // Twin upper & lower magnetic rail blades with open slot between them
    const railGeo = new THREE.BoxGeometry(0.042, 0.032, 0.62);
    const upperRail = new THREE.Mesh(railGeo, titaniumMat);
    upperRail.position.set(0, 0.046, -0.34);
    recoilSlide.add(upperRail);

    const lowerRail = new THREE.Mesh(railGeo, titaniumMat);
    lowerRail.position.set(0, -0.036, -0.32);
    recoilSlide.add(lowerRail);

    // Side shroud fins
    const finGeo = new THREE.BoxGeometry(0.018, 0.068, 0.44);
    const finOut = new THREE.Mesh(finGeo, gunmetalMat);
    finOut.position.set(side * 0.062, 0.006, -0.24);
    recoilSlide.add(finOut);

    // Razor-sharp thin self-lit cyan rail strips along inner magnetic gap
    const stripGeo = new THREE.BoxGeometry(0.01, 0.008, 0.58);
    const stripTop = new THREE.Mesh(stripGeo, cyanStripMat);
    stripTop.position.set(0, 0.026, -0.34);
    recoilSlide.add(stripTop);

    const stripBot = new THREE.Mesh(stripGeo, cyanStripMat);
    stripBot.position.set(0, -0.016, -0.33);
    recoilSlide.add(stripBot);

    const sideStrip = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.008, 0.42), cyanStripMat);
    sideStrip.position.set(-side * 0.048, 0.036, -0.26);
    recoilSlide.add(sideStrip);

    // Physical moving kickback recoil piston rod on outer flank
    const pistonCylinder = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.016, 0.22, 10),
      gunmetalMat
    );
    pistonCylinder.rotation.x = Math.PI * 0.5;
    pistonCylinder.position.set(-side * 0.056, -0.022, -0.08);
    barrelGroup.add(pistonCylinder);

    const pistonMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.01, 0.01, 0.28, 10),
      chromePistonMat
    );
    pistonMesh.rotation.x = Math.PI * 0.5;
    pistonMesh.position.set(-side * 0.056, -0.022, -0.24);
    recoilSlide.add(pistonMesh);

    // Glowing heat vents (3 angled louvers that shift cyan -> violet -> magenta with heat)
    const ventGeo = new THREE.BoxGeometry(0.095, 0.012, 0.036);
    for (let i = 0; i < 3; i++) {
      const vent = new THREE.Mesh(ventGeo, heatVentMat);
      vent.position.set(0, 0.064, -0.08 - i * 0.075);
      vent.rotation.x = -0.35;
      recoilSlide.add(vent);
    }

    // Overclock energy arc ribbon along rail gap (visible at 2x+ Overclock tiers)
    const arcMat = new THREE.MeshBasicMaterial({
      color: 0x00f8ff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const overclockArcMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.026, 0.56, 6, 1, true),
      arcMat
    );
    overclockArcMesh.rotation.x = Math.PI * 0.5;
    overclockArcMesh.position.set(0, 0.005, -0.34);
    recoilSlide.add(overclockArcMesh);

    // Crisp tapered muzzle flash + spark spikes (no oversized blob!)
    const muzzlePoint = new THREE.Object3D();
    muzzlePoint.position.set(0, 0.005, -0.68);
    recoilSlide.add(muzzlePoint);

    const muzzleFlash = new THREE.Group();
    const spikeMat = new THREE.MeshBasicMaterial({
      color: 0xa6ffff,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const coreSpike = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.26, 6), spikeMat);
    coreSpike.rotation.x = -Math.PI * 0.5;
    coreSpike.position.z = -0.11;
    muzzleFlash.add(coreSpike);

    const crossA = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.024), spikeMat);
    const crossB = new THREE.Mesh(new THREE.PlaneGeometry(0.024, 0.18), spikeMat);
    muzzleFlash.add(crossA, crossB);
    muzzleFlash.position.copy(muzzlePoint.position);
    muzzleFlash.visible = false;
    recoilSlide.add(muzzleFlash);

    return {
      side,
      gimbalMount,
      barrelGroup,
      recoilSlide,
      pistonMesh,
      muzzlePoint,
      muzzleFlash,
      heatVentMats: [heatVentMat],
      cyanStripMats: [cyanStripMat],
      overclockArcMesh,
      recoilOffset: 0,
      muzzleTimer: 0,
    };
  }

  /**
   * Fires next alternating barrel (or twin-linked at high Overclock tiers) and returns muzzle world positions.
   * Zero per-shot heap allocations for lag-free rapid fire.
   */
  triggerFire(
    twinLinked: boolean,
    camera: THREE.Camera
  ): { muzzles: THREE.Vector3[]; firedSide: -1 | 1 } {
    camera.updateMatrixWorld();
    const primary = this.activeBarrel === 0 ? this.left : this.right;
    this.activeBarrel = this.activeBarrel === 0 ? 1 : 0;

    primary.recoilOffset = 0.145;
    primary.muzzleTimer = 0.048;
    primary.muzzleFlash.visible = true;
    primary.muzzleFlash.rotation.z = Math.random() * Math.PI;
    primary.muzzlePoint.getWorldPosition(this.muzzleScratchA);

    if (twinLinked) {
      const secondary = primary === this.left ? this.right : this.left;
      secondary.recoilOffset = 0.145;
      secondary.muzzleTimer = 0.048;
      secondary.muzzleFlash.visible = true;
      secondary.muzzleFlash.rotation.z = Math.random() * Math.PI;
      secondary.muzzlePoint.getWorldPosition(this.muzzleScratchB);
      this.fireResult.muzzles = this.muzzleOutTwin;
    } else {
      this.fireResult.muzzles = this.muzzleOutSingle;
    }

    this.heat = Math.min(1, this.heat + (twinLinked ? 0.095 : 0.068));
    this.muzzleLight.intensity = twinLinked ? 5.2 : 3.6;
    this.muzzleLight.position.set(primary.side * 0.55, -0.32, -1.25);

    this.fireResult.firedSide = primary.side;
    return this.fireResult;
  }

  update(
    dt: number,
    elapsed: number,
    aimNormX: number,
    aimNormY: number,
    wantsFire: boolean,
    overclockTier: number,
    beatPulse = 0
  ): void {
    // Smooth heat dissipation when not firing
    const coolRate = wantsFire ? 0.14 : 0.42;
    this.heat = Math.max(0, this.heat - dt * coolRate);

    // Compute heat-vent color (cyan -> violet -> hot magenta)
    if (this.heat < 0.5) {
      this.tmpColor.copy(this.coolColor).lerp(this.midColor, this.heat * 2.0);
    } else {
      this.tmpColor.copy(this.midColor).lerp(this.hotColor, (this.heat - 0.5) * 2.0);
    }

    // Converge both dual-gimbal mounts smoothly toward a virtual reticle point 18m downrange in camera space
    this.aimTargetCam.set(aimNormX * 8.5, aimNormY * 5.2, -18.0);
    const swivelLerp = 1 - Math.exp(-18 * dt);

    const guns = [this.left, this.right];
    for (const gun of guns) {
      // Smooth spring return on kickback recoil slide & physical piston
      gun.recoilOffset *= Math.exp(-22 * dt);
      if (gun.recoilOffset < 0.0005) gun.recoilOffset = 0;
      gun.recoilSlide.position.z = gun.recoilOffset;
      gun.pistonMesh.position.z = -0.24 - gun.recoilOffset * 0.55;

      // Subtle idle breathing + synchronized gimbal swivel tracking toward reticle
      gun.gimbalMount.position.x = gun.side * 0.62 + aimNormX * 0.06;
      gun.gimbalMount.position.y =
        -0.44 + aimNormY * 0.045 + Math.sin(elapsed * 2.6 + gun.side) * 0.006;

      this.lookMatrix.lookAt(gun.gimbalMount.position, this.aimTargetCam, this.upVec);
      this.targetQuat.setFromRotationMatrix(this.lookMatrix);
      gun.barrelGroup.quaternion.slerp(this.targetQuat, swivelLerp);

      // Muzzle flash timer
      if (gun.muzzleTimer > 0) {
        gun.muzzleTimer -= dt;
        if (gun.muzzleTimer <= 0) {
          gun.muzzleFlash.visible = false;
        }
      }

      // Update glowing heat vent color & intensity
      for (const hMat of gun.heatVentMats) {
        hMat.color.copy(this.tmpColor);
        hMat.emissive.copy(this.tmpColor);
        hMat.emissiveIntensity = 1.15 + this.heat * 2.1 + beatPulse * 0.35;
      }

      // Razor-sharp cyan strip intensity scales subtly with Overclock tier & beat
      const ocBoost = Math.min(1.6, (overclockTier - 1) * 0.22);
      for (const cMat of gun.cyanStripMats) {
        cMat.emissiveIntensity = 1.9 + ocBoost + beatPulse * 0.45;
      }

      // Overclock energy arc along the rail slot at 2x+ tiers
      const arcMat = gun.overclockArcMesh.material as THREE.MeshBasicMaterial;
      if (overclockTier >= 2) {
        const tierFrac = Math.min(1, (overclockTier - 1) / 7);
        arcMat.opacity = (0.28 + tierFrac * 0.52) * (0.75 + 0.25 * Math.sin(elapsed * 28 + gun.side));
        gun.overclockArcMesh.rotation.z = elapsed * (8 + overclockTier * 2);
      } else {
        arcMat.opacity = 0;
      }
    }

    if (this.muzzleLight.intensity > 0.02) {
      this.muzzleLight.intensity *= Math.exp(-26 * dt);
    } else {
      this.muzzleLight.intensity = 0;
    }
  }
}
