import * as THREE from 'three';
import {
  ENEMY_SPEED_MULTIPLIER,
  createStunRing,
  enableShadows,
  makeArmorMaterial,
  makeEmissiveMat,
  setEnemyOpacity,
} from './enemy_shared.js';

export const INTERCEPTOR_CONFIG = {
  kind: 'interceptor',
  poolSize: 6,
  radius: 1.65,
  basePoints: 280,
};

let cachedInterceptorGeos = null;

// Zero-allocation scratch vectors for telegraph sightline & muzzle transforms
const _muzzleWorldL = new THREE.Vector3();
const _muzzleWorldR = new THREE.Vector3();
const _targetWorld = new THREE.Vector3();
const _localStart = new THREE.Vector3();
const _localEnd = new THREE.Vector3();
const _dirVec = new THREE.Vector3();
const _upAxis = new THREE.Vector3(0, 1, 0);
const _zAxis = new THREE.Vector3(0, 0, 1);

function createMainWingGeo() {
  // Swept-back angular main wing in XZ plane (local +X out, +Z forward, -Z rear)
  const shape = new THREE.Shape();
  shape.moveTo(0.0, 0.36);
  shape.lineTo(0.68, 0.24);
  shape.lineTo(1.62, -0.58);
  shape.lineTo(1.48, -0.78);
  shape.lineTo(0.86, -0.22);
  shape.lineTo(0.42, -0.44);
  shape.lineTo(0.0, -0.56);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.022,
    bevelSegments: 1,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -0.04, 0);
  return geo;
}

function createForwardBladeGeo() {
  // Aggressive forward-swept nose/chin scythe blade in XZ plane
  const shape = new THREE.Shape();
  shape.moveTo(0.0, -0.18);
  shape.lineTo(0.24, -0.08);
  shape.lineTo(0.36, 0.62);
  shape.lineTo(0.14, 1.38);
  shape.lineTo(0.02, 1.48);
  shape.lineTo(0.06, 0.74);
  shape.lineTo(-0.08, 0.14);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.07,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.018,
    bevelSegments: 1,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -0.035, 0);
  return geo;
}

function createTailFinGeo() {
  // Swept-back canted vertical tail fin in YZ plane
  const shape = new THREE.Shape();
  shape.moveTo(0.0, 0.0);
  shape.lineTo(0.56, 0.0);
  shape.lineTo(0.18, 0.78);
  shape.lineTo(-0.16, 0.72);
  shape.lineTo(-0.22, 0.0);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.045,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.014,
    bevelSegments: 1,
  });
  geo.rotateY(Math.PI / 2);
  geo.translate(-0.0225, 0, 0);
  return geo;
}

function createRearWingletGeo() {
  const shape = new THREE.Shape();
  shape.moveTo(0.0, 0.14);
  shape.lineTo(0.56, -0.16);
  shape.lineTo(0.42, -0.32);
  shape.lineTo(0.0, -0.2);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.045,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 1,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -0.0225, 0);
  return geo;
}

function createNoseFuselageGeo() {
  // Tapered angular central spine / cockpit nose in YZ profile extruded along X
  const shape = new THREE.Shape();
  shape.moveTo(-0.92, -0.14);
  shape.lineTo(0.72, -0.16);
  shape.lineTo(1.18, -0.04);
  shape.lineTo(1.12, 0.08);
  shape.lineTo(0.58, 0.28);
  shape.lineTo(-0.54, 0.3);
  shape.lineTo(-0.96, 0.14);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.46,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 1,
  });
  // Rotate so shape X -> +Z (forward), shape Y -> +Y (up), extrusion depth -> X
  geo.rotateY(-Math.PI / 2);
  geo.translate(0.23, 0, 0);
  return geo;
}

function getInterceptorGeometries() {
  if (cachedInterceptorGeos) return cachedInterceptorGeos;

  const nacelleCyl = new THREE.CylinderGeometry(0.16, 0.19, 0.92, 10);
  nacelleCyl.rotateX(Math.PI / 2);

  const nozzleRing = new THREE.TorusGeometry(0.165, 0.036, 8, 16);

  const thrusterGlowCore = new THREE.ConeGeometry(0.135, 0.44, 10);
  thrusterGlowCore.rotateX(-Math.PI / 2);

  // Unit-length crisp laser sightline cylinders extending from z = 0 to z = +1
  const telegraphCore = new THREE.CylinderGeometry(0.011, 0.011, 1.0, 6, 1, true);
  telegraphCore.rotateX(Math.PI / 2);
  telegraphCore.translate(0, 0, 0.5);

  const telegraphGlow = new THREE.CylinderGeometry(0.032, 0.032, 1.0, 8, 1, true);
  telegraphGlow.rotateX(Math.PI / 2);
  telegraphGlow.translate(0, 0, 0.5);

  cachedInterceptorGeos = {
    fuselage: createNoseFuselageGeo(),
    mainWing: createMainWingGeo(),
    forwardBlade: createForwardBladeGeo(),
    tailFin: createTailFinGeo(),
    rearWinglet: createRearWingletGeo(),
    shoulderDeck: new THREE.BoxGeometry(0.46, 0.22, 0.88),
    intakeCowl: new THREE.BoxGeometry(0.26, 0.2, 0.34),
    intakeVent: new THREE.BoxGeometry(0.19, 0.13, 0.05),
    reactorFrame: new THREE.BoxGeometry(0.36, 0.1, 0.52),
    reactorCore: new THREE.BoxGeometry(0.24, 0.08, 0.36),
    reactorHotCore: new THREE.BoxGeometry(0.14, 0.09, 0.22),
    reactorRib: new THREE.BoxGeometry(0.3, 0.03, 0.045),
    nacelleCyl,
    nozzleRing,
    thrusterGlowCore,
    conduitRib: new THREE.BoxGeometry(0.22, 0.06, 0.06),
    cannonBody: new THREE.BoxGeometry(0.2, 0.2, 0.92),
    cannonPylon: new THREE.BoxGeometry(0.1, 0.18, 0.44),
    cannonCoil: new THREE.BoxGeometry(0.032, 0.075, 0.38),
    cannonMuzzle: new THREE.BoxGeometry(0.12, 0.11, 0.08),
    cyanStripLong: new THREE.BoxGeometry(0.042, 0.036, 1.08),
    cyanStripWing: new THREE.BoxGeometry(1.16, 0.034, 0.042),
    cyanStripShort: new THREE.BoxGeometry(0.038, 0.032, 0.24),
    chinTip: new THREE.BoxGeometry(0.045, 0.045, 0.2),
    wingtipNav: new THREE.BoxGeometry(0.06, 0.04, 0.14),
    telegraphCore,
    telegraphGlow,
    muzzleFlare: new THREE.SphereGeometry(0.12, 10, 8),
  };

  return cachedInterceptorGeos;
}

/**
 * Builds the procedural 3D Interceptor Drone rig modeled after the uploaded interceptor card:
 * - Dark gunmetal / slate-blue angular fuselage
 * - Swept-back main wings with cyan neon trim
 * - Twin forward-swept nose/chin blades with cyan edge lines
 * - Glowing amber/orange dorsal reactor core
 * - Twin rear amber thrusters + angled twin tail fins
 * - Twin underwing magenta plasma cannons + crisp telegraph laser sightlines
 *
 * Local axes: +Z faces the player, +Y is dorsal up, +/-X is wingspan.
 */
export function createInterceptorRig(assets) {
  const g = getInterceptorGeometries();
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  const clawPivot = new THREE.Group(); // Kept for uniform pool_0.js reset compatibility
  root.add(bodyPivot);
  bodyPivot.add(clawPivot);

  const hullMat = makeArmorMaterial(assets, 0x627699, 0.48, 0.32, 0x1c2c4a, 0.65);
  const darkPlateMat = makeArmorMaterial(assets, 0x35425c, 0.44, 0.42, 0x121c33, 0.5);
  const trimArmorMat = makeArmorMaterial(assets, 0x869ec4, 0.54, 0.24, 0x263d66, 0.7);

  const cyanTrimMat = makeEmissiveMat(0x38f2ff, 2.5, 0.14);
  const reactorOuterMat = makeEmissiveMat(0xff8c1a, 3.2, 0.15);
  const reactorHotMat = makeEmissiveMat(0xffd666, 4.4, 0.12);
  const thrusterMat = makeEmissiveMat(0xff9421, 3.0, 0.14);
  const retroMat = makeEmissiveMat(0x38f2ff, 0.55, 0.18);
  const cannonCoilMat = makeEmissiveMat(0xff26d4, 2.8, 0.14);
  const cannonMuzzleMat = makeEmissiveMat(0xff80ff, 3.4, 0.12);

  const thrusterMats = [thrusterMat];
  const reverseThrusterMats = [retroMat];
  const allMaterials = [
    hullMat,
    darkPlateMat,
    trimArmorMat,
    cyanTrimMat,
    reactorOuterMat,
    reactorHotMat,
    thrusterMat,
    retroMat,
    cannonCoilMat,
    cannonMuzzleMat,
  ];

  // 1. CENTRAL ANGULAR FUSELAGE & COCKPIT NOSE
  const fuselage = new THREE.Mesh(g.fuselage, hullMat);
  bodyPivot.add(fuselage);

  // Dark faceted nose sensor chin & micro nose prongs
  for (const s of [-1, 1]) {
    const chinProng = new THREE.Mesh(g.chinTip, darkPlateMat);
    chinProng.position.set(s * 0.11, -0.14, 1.16);
    bodyPivot.add(chinProng);

    // Subtle cyan cockpit side lights
    const cockpitLight = new THREE.Mesh(g.cyanStripShort, cyanTrimMat);
    cockpitLight.position.set(s * 0.27, 0.08, 0.68);
    cockpitLight.rotation.y = s * -0.18;
    bodyPivot.add(cockpitLight);
  }

  // 2. GLOWING AMBER/ORANGE DORSAL REACTOR CORE
  const reactorFrame = new THREE.Mesh(g.reactorFrame, darkPlateMat);
  reactorFrame.position.set(0, 0.28, -0.06);
  bodyPivot.add(reactorFrame);

  const reactorCore = new THREE.Mesh(g.reactorCore, reactorOuterMat);
  reactorCore.position.set(0, 0.305, -0.06);
  bodyPivot.add(reactorCore);

  const reactorHot = new THREE.Mesh(g.reactorHotCore, reactorHotMat);
  reactorHot.position.set(0, 0.32, -0.06);
  bodyPivot.add(reactorHot);

  for (const rz of [-0.18, -0.06, 0.06]) {
    const rib = new THREE.Mesh(g.reactorRib, darkPlateMat);
    rib.position.set(0, 0.355, rz);
    bodyPivot.add(rib);
  }

  // 3. SIDE SHOULDER DECKS, INTAKE COWLS, TWIN REAR AMBER THRUSTERS & CANTED TAIL FINS
  for (const s of [-1, 1]) {
    const deck = new THREE.Mesh(g.shoulderDeck, hullMat);
    deck.position.set(s * 0.45, 0.06, -0.06);
    deck.rotation.z = s * -0.12;
    bodyPivot.add(deck);

    // Forward intake cowl flanking the reactor bay
    const intake = new THREE.Mesh(g.intakeCowl, trimArmorMat);
    intake.position.set(s * 0.46, 0.18, 0.26);
    intake.rotation.z = s * -0.14;
    bodyPivot.add(intake);

    const intakeVent = new THREE.Mesh(g.intakeVent, darkPlateMat);
    intakeVent.position.set(s * 0.46, 0.17, 0.43);
    bodyPivot.add(intakeVent);

    // Rear engine nacelle + mechanical ribs + amber thruster nozzle
    const nacelle = new THREE.Mesh(g.nacelleCyl, hullMat);
    nacelle.position.set(s * 0.47, 0.11, -0.68);
    bodyPivot.add(nacelle);

    for (const cz of [-0.36, -0.5, -0.64]) {
      const conduit = new THREE.Mesh(g.conduitRib, darkPlateMat);
      conduit.position.set(s * 0.47, 0.26, cz);
      bodyPivot.add(conduit);
    }

    const nozzle = new THREE.Mesh(g.nozzleRing, darkPlateMat);
    nozzle.position.set(s * 0.47, 0.11, -1.14);
    bodyPivot.add(nozzle);

    const thrusterGlow = new THREE.Mesh(g.thrusterGlowCore, thrusterMat);
    thrusterGlow.position.set(s * 0.47, 0.11, -1.3);
    bodyPivot.add(thrusterGlow);

    // Angled twin tail fins canted outward
    const tailFin = new THREE.Mesh(g.tailFin, trimArmorMat);
    tailFin.position.set(s * 0.56, 0.16, -0.78);
    tailFin.rotation.z = s * -0.36;
    tailFin.rotation.y = s * -0.08;
    bodyPivot.add(tailFin);

    // Small rear horizontal stabilizer winglet
    const winglet = new THREE.Mesh(g.rearWinglet, darkPlateMat);
    winglet.position.set(s * 0.58, 0.04, -0.84);
    winglet.scale.set(s, 1, 1);
    winglet.rotation.z = s * -0.08;
    bodyPivot.add(winglet);

    // 4. TWIN FORWARD-SWEPT NOSE / CHIN BLADES WITH CYAN EDGE LINES
    const blade = new THREE.Mesh(g.forwardBlade, trimArmorMat);
    blade.position.set(s * 0.48, -0.08, 0.24);
    blade.scale.set(s, 1, 1);
    blade.rotation.y = s * 0.11;
    blade.rotation.z = s * -0.14;
    blade.rotation.x = 0.05;
    bodyPivot.add(blade);

    const bladeCyan = new THREE.Mesh(g.cyanStripLong, cyanTrimMat);
    bladeCyan.position.set(s * 0.67, -0.05, 0.94);
    bladeCyan.rotation.y = s * -0.08;
    bladeCyan.rotation.z = s * -0.14;
    bladeCyan.rotation.x = 0.05;
    bodyPivot.add(bladeCyan);

    // 5. SWEPT-BACK MAIN WINGS WITH CYAN NEON TRIM
    const wing = new THREE.Mesh(g.mainWing, hullMat);
    wing.position.set(s * 0.58, 0.03, 0.04);
    wing.scale.set(s, 1, 1);
    wing.rotation.z = s * -0.09;
    bodyPivot.add(wing);

    const wingCyanLead = new THREE.Mesh(g.cyanStripWing, cyanTrimMat);
    wingCyanLead.position.set(s * 1.48, 0.01, -0.14);
    wingCyanLead.rotation.y = s * 0.66;
    wingCyanLead.rotation.z = s * -0.09;
    bodyPivot.add(wingCyanLead);

    const wingtipNav = new THREE.Mesh(g.wingtipNav, cannonCoilMat);
    wingtipNav.position.set(s * 2.12, -0.09, -0.58);
    wingtipNav.rotation.y = s * 0.55;
    bodyPivot.add(wingtipNav);

    // 6. TWIN UNDERWING MAGENTA PLASMA CANNONS
    const pylon = new THREE.Mesh(g.cannonPylon, darkPlateMat);
    pylon.position.set(s * 1.02, -0.1, 0.18);
    bodyPivot.add(pylon);

    const cannon = new THREE.Mesh(g.cannonBody, darkPlateMat);
    cannon.position.set(s * 1.02, -0.24, 0.34);
    bodyPivot.add(cannon);

    // Glowing magenta side plasma coils on outer & inner cannon flanks
    const coilOuter = new THREE.Mesh(g.cannonCoil, cannonCoilMat);
    coilOuter.position.set(s * 1.125, -0.24, 0.42);
    bodyPivot.add(coilOuter);

    const coilInner = new THREE.Mesh(g.cannonCoil, cannonCoilMat);
    coilInner.position.set(s * 0.915, -0.24, 0.42);
    bodyPivot.add(coilInner);

    // Glowing magenta muzzle emitter
    const muzzle = new THREE.Mesh(g.cannonMuzzle, cannonMuzzleMat);
    muzzle.position.set(s * 1.02, -0.24, 0.8);
    bodyPivot.add(muzzle);

    // Subtle forward braking vent
    const retro = new THREE.Mesh(g.cyanStripShort, retroMat);
    retro.position.set(s * 0.42, -0.14, 0.55);
    bodyPivot.add(retro);
  }

  bodyPivot.scale.setScalar(1.22);

  // 7. TELEGRAPH BURST FIRE LASER SIGHTLINES (attached to root so pool parking hides them cleanly)
  const telegraphGroup = new THREE.Group();
  telegraphGroup.visible = false;

  const telegraphCoreMat = new THREE.MeshBasicMaterial({
    color: 0xffe8ff,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const telegraphGlowMat = new THREE.MeshBasicMaterial({
    color: 0xff1eff,
    transparent: true,
    opacity: 0.36,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const telegraphFlareMat = new THREE.MeshBasicMaterial({
    color: 0xff88ff,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const telegraphBeams = [];
  for (let i = 0; i < 2; i++) {
    const beamPivot = new THREE.Group();
    const core = new THREE.Mesh(g.telegraphCore, telegraphCoreMat);
    const glow = new THREE.Mesh(g.telegraphGlow, telegraphGlowMat);
    const flare = new THREE.Mesh(g.muzzleFlare, telegraphFlareMat);
    core.renderOrder = 21;
    glow.renderOrder = 20;
    flare.renderOrder = 22;
    beamPivot.add(glow);
    beamPivot.add(core);
    beamPivot.add(flare);
    beamPivot.userData = { core, glow, flare };
    telegraphGroup.add(beamPivot);
    telegraphBeams.push(beamPivot);
  }
  root.add(telegraphGroup);

  const stunRing = createStunRing(INTERCEPTOR_CONFIG.radius);
  bodyPivot.add(stunRing);

  enableShadows(bodyPivot);

  return {
    root,
    bodyPivot,
    clawPivot,
    stunRing,
    thrusterMats,
    reverseThrusterMats,
    eyeCoreMat: reactorHotMat,
    cannonMuzzleMat,
    cannonCoilMat,
    telegraphGroup,
    telegraphBeams,
    telegraphCoreMat,
    telegraphGlowMat,
    telegraphFlareMat,
    leftMuzzleLocal: new THREE.Vector3(-1.02, -0.24, 0.84),
    rightMuzzleLocal: new THREE.Vector3(1.02, -0.24, 0.84),
    allMaterials,
  };
}

export function resetInterceptorState(enemy, id, wave, spawnX, spawnY, spawnDist) {
  const hp = wave >= 3 ? 3 : 2;
  const speed = (30 + wave * 1.6) * ENEMY_SPEED_MULTIPLIER;
  const flankSide = spawnX >= 0 ? 1 : -1;

  enemy.id = id;
  enemy.kind = INTERCEPTOR_CONFIG.kind;
  enemy.hp = hp;
  enemy.maxHp = hp;
  enemy.radius = INTERCEPTOR_CONFIG.radius;
  enemy.speed = speed;
  enemy.localX = flankSide * Math.min(6.2, Math.max(4.4, Math.abs(spawnX) + 2.2));
  enemy.localY = THREE.MathUtils.clamp(spawnY, -2.6, 3.0);
  enemy.dist = spawnDist;
  enemy.baseX = enemy.localX;
  enemy.baseY = enemy.localY;
  enemy.phase = Math.random() * Math.PI * 2;
  enemy.ampX = 1.1;
  enemy.ampY = 1.6 + Math.random() * 0.7;
  enemy.fireTimer = 0.75 + Math.random() * 0.55;
  enemy.chargeGlow = 0;
  enemy.stunTimer = 0;
  enemy.cloakTimer = 0;
  enemy.cloaked = false;
  enemy.hoverZ = -13.5 - Math.random() * 6.5;
  enemy.maneuverPhase = 'flank_approach';
  enemy.maneuverTimer = 0;
  enemy.maneuverDuration = 1.6;
  enemy.pitchRad = 0;
  enemy.rollRad = 0;
  enemy.yawRad = 0;
  enemy.pullbackDist = 0;
  enemy.evadeShiftX = 0;
  enemy.evadeShiftY = 0;
  enemy.hasEnteredEngagement = false;
  enemy.torpedoPulledBack = false;

  // Interceptor-specific flanking & burst-telegraph state
  enemy.flankSide = flankSide;
  enemy.flankTargetDist = 14.0 + Math.random() * 6.5;
  enemy.flankTargetY = THREE.MathUtils.clamp(spawnY, -2.2, 2.8);
  enemy.telegraphActive = false;
  enemy.telegraphTimer = 0;
  enemy.telegraphDuration = 0.8;
  enemy.lockTargetX = 0;
  enemy.lockTargetY = 0;
  enemy.burstRemaining = 0;
  enemy.burstCooldown = 0;
  enemy.burstShotIndex = 0;

  enemy.stunRing.visible = false;
  enemy.rig.bodyPivot.rotation.set(0, 0, 0);
  enemy.rig.clawPivot.rotation.set(0, 0, 0);
  if (enemy.rig.telegraphGroup) {
    enemy.rig.telegraphGroup.visible = false;
  }
  setEnemyOpacity(enemy, 1.0);
}

function updateTelegraphBeams(enemy, progress, pulse) {
  const rig = enemy.rig;
  if (!rig.telegraphGroup || !rig.telegraphBeams) return;

  enemy.mesh.updateMatrixWorld(true);

  _muzzleWorldL.copy(rig.leftMuzzleLocal);
  rig.bodyPivot.localToWorld(_muzzleWorldL);
  _muzzleWorldR.copy(rig.rightMuzzleLocal);
  rig.bodyPivot.localToWorld(_muzzleWorldR);

  // Terminate sightline cleanly at z = -2.2 in front of the cockpit so beams stay razor-crisp
  _targetWorld.set(enemy.lockTargetX, enemy.lockTargetY, -2.2);

  const muzzles = [_muzzleWorldL, _muzzleWorldR];
  const widthScale = THREE.MathUtils.lerp(1.25, 0.7, progress);
  const coreScale = THREE.MathUtils.lerp(0.85, 1.15, progress) * pulse;

  for (let i = 0; i < 2; i++) {
    const beamPivot = rig.telegraphBeams[i];
    _localStart.copy(muzzles[i]);
    enemy.mesh.worldToLocal(_localStart);
    _localEnd.copy(_targetWorld);
    enemy.mesh.worldToLocal(_localEnd);

    _dirVec.subVectors(_localEnd, _localStart);
    const len = Math.max(1.0, _dirVec.length());
    _dirVec.divideScalar(len);

    beamPivot.position.copy(_localStart);
    beamPivot.quaternion.setFromUnitVectors(_zAxis, _dirVec);

    const { core, glow, flare } = beamPivot.userData;
    core.scale.set(coreScale, coreScale, len);
    glow.scale.set(widthScale * pulse, widthScale * pulse, len);
    const flareScale = (0.7 + progress * 0.75) * pulse;
    flare.scale.setScalar(flareScale);
  }

  rig.telegraphCoreMat.opacity = THREE.MathUtils.clamp(0.42 + progress * 0.45, 0.42, 0.88);
  rig.telegraphGlowMat.opacity = THREE.MathUtils.clamp(0.18 + progress * 0.24, 0.18, 0.44);
  rig.telegraphFlareMat.opacity = THREE.MathUtils.clamp(0.55 + progress * 0.35, 0.55, 0.92);
  rig.telegraphGroup.visible = true;
}

export function updateInterceptor(enemy, dt, ctx) {
  const inRange = enemy.dist <= ctx.engagementDist;
  if (inRange) {
    enemy.hasEnteredEngagement = true;
  }

  const prevLocalX = enemy.localX;
  const prevLocalY = enemy.localY;
  const wallX = ctx.trenchHalfW - 2.15;
  const maxY = ctx.trenchHalfH - 1.5;

  // Query local horizontal tunnel curvature so the drone banks smoothly into curved trench bends
  const curvature = ctx.getCurvatureAtDist ? ctx.getCurvatureAtDist(enemy.dist) : 0;

  let targetX = enemy.flankSide * wallX;
  let targetY = enemy.flankTargetY + Math.sin(ctx.elapsed * 2.6 + enemy.phase) * 1.15;
  let targetPitchRad = 0;
  let mainThrustGlow = 2.6;
  let retroThrustGlow = 0.4;
  let lateralTrackRate = 4.8 * ENEMY_SPEED_MULTIPLIER;

  enemy.maneuverTimer += dt;

  if (enemy.maneuverPhase === 'flank_approach') {
    // High-speed flanking ingress hugging the left/right tunnel walls along curves
    mainThrustGlow = 4.2;
    targetPitchRad = THREE.MathUtils.degToRad(11);
    const approachSpeed = enemy.speed * 1.55;
    enemy.dist = Math.max(enemy.flankTargetDist, enemy.dist - approachSpeed * dt);

    // Subtle sinusoidal wall-hugging carve along the curve
    targetX = enemy.flankSide * (wallX - 0.65 - Math.sin(ctx.elapsed * 3.1 + enemy.phase) * 0.65);
    targetY = THREE.MathUtils.clamp(
      enemy.flankTargetY + Math.sin(ctx.elapsed * 2.4 + enemy.phase) * 1.45,
      -maxY,
      maxY
    );

    if (enemy.dist <= ctx.engagementDist - 2.0) {
      enemy.maneuverPhase = 'flank_sweep';
      enemy.maneuverTimer = 0;
      enemy.maneuverDuration = 1.05 + Math.random() * 0.55;
      enemy.fireTimer = 0.55 + Math.random() * 0.45;
    }
  } else if (enemy.maneuverPhase === 'flank_sweep') {
    // Fast banking sweep across/along the curved tunnel wall before locking on
    mainThrustGlow = 3.6;
    targetPitchRad = THREE.MathUtils.degToRad(6);
    lateralTrackRate = 5.4 * ENEMY_SPEED_MULTIPLIER;

    // Maintain agile close-range combat distance (11.5m - 22m)
    const desiredDist = THREE.MathUtils.clamp(
      enemy.flankTargetDist + Math.sin(ctx.elapsed * 2.2 + enemy.phase) * 3.2,
      11.5,
      ctx.engagementDist - 2.5
    );
    enemy.dist += (desiredDist - enemy.dist) * Math.min(1, dt * 3.2);

    targetX = enemy.flankSide * (wallX - 0.55 - Math.cos(ctx.elapsed * 2.9 + enemy.phase) * 0.9);
    targetY = THREE.MathUtils.clamp(
      enemy.flankTargetY + Math.sin(ctx.elapsed * 3.0 + enemy.phase) * 1.65,
      -maxY,
      maxY
    );

    if (inRange) {
      enemy.fireTimer -= dt;
      if (enemy.fireTimer <= 0) {
        // Lock onto a firing lane near the player's current position and project telegraph lines
        enemy.maneuverPhase = 'telegraph_lock';
        enemy.maneuverTimer = 0;
        enemy.telegraphDuration = 0.78;
        enemy.telegraphTimer = enemy.telegraphDuration;
        enemy.telegraphActive = true;
        enemy.lockTargetX = THREE.MathUtils.clamp(
          ctx.playerX + (Math.random() - 0.5) * 0.5,
          -ctx.trenchHalfW + 1.8,
          ctx.trenchHalfW - 1.8
        );
        enemy.lockTargetY = THREE.MathUtils.clamp(
          ctx.playerY + (Math.random() - 0.5) * 0.4,
          -ctx.trenchHalfH + 1.4,
          ctx.trenchHalfH - 1.4
        );
        enemy.burstRemaining = 3;
        enemy.burstCooldown = 0;
        enemy.burstShotIndex = 0;
      }
    }
  } else if (enemy.maneuverPhase === 'telegraph_lock') {
    // Stabilize into a crisp combat bank while projecting glowing magenta/white telegraph lines
    mainThrustGlow = 2.2;
    retroThrustGlow = 1.4;
    lateralTrackRate = 2.2;
    targetPitchRad = THREE.MathUtils.degToRad(-4);

    // Gentle drift along the flank wall so it still feels airborne while keeping the lane crisp
    targetX = enemy.localX;
    targetY = enemy.localY + Math.sin(ctx.elapsed * 4.5 + enemy.phase) * 0.18;

    enemy.telegraphTimer -= dt;
    const progress = THREE.MathUtils.clamp(
      1 - enemy.telegraphTimer / Math.max(0.05, enemy.telegraphDuration),
      0,
      1
    );
    enemy.chargeGlow = progress;

    // Rapid strobe in final 0.22s right before firing
    const strobe =
      enemy.telegraphTimer < 0.22
        ? 0.85 + 0.35 * Math.abs(Math.sin(ctx.elapsed * 48))
        : 0.95 + 0.08 * Math.sin(ctx.elapsed * 18);

    if (enemy.telegraphTimer <= 0) {
      enemy.maneuverPhase = 'burst_fire';
      enemy.maneuverTimer = 0;
      enemy.burstCooldown = 0;
      enemy.telegraphActive = false;
      if (enemy.rig.telegraphGroup) {
        enemy.rig.telegraphGroup.visible = false;
      }
    }

    // Store strobe for post-transform beam alignment below
    enemy._telegraphProgress = progress;
    enemy._telegraphPulse = strobe;
  } else if (enemy.maneuverPhase === 'burst_fire') {
    // Unleash rapid 3-round magenta plasma burst from twin underwing cannons along locked lane
    mainThrustGlow = 2.8;
    retroThrustGlow = 2.0;
    lateralTrackRate = 1.8;
    targetPitchRad = THREE.MathUtils.degToRad(-8);
    targetX = enemy.localX;
    targetY = enemy.localY;
    enemy.chargeGlow = 1.0;

    enemy.burstCooldown -= dt;
    if (enemy.burstCooldown <= 0 && enemy.burstRemaining > 0) {
      ctx.syncCurveTransform(enemy);
      enemy.mesh.updateMatrixWorld(true);

      // Alternate left / right / dual-converged underwing cannon muzzle along locked lane
      const useRight = enemy.burstShotIndex % 2 === 1;
      const localMuzzle = useRight ? enemy.rig.rightMuzzleLocal : enemy.rig.leftMuzzleLocal;
      _muzzleWorldL.copy(localMuzzle);
      enemy.rig.bodyPivot.localToWorld(_muzzleWorldL);
      _targetWorld.set(enemy.lockTargetX, enemy.lockTargetY, 0);

      // Make the 1st and 3rd rounds parryable plasma orbs so timed parry feels super rewarding
      const isParryable = enemy.burstShotIndex !== 1;
      if (ctx.fireInterceptorBurstRound) {
        ctx.fireInterceptorBurstRound(enemy, _muzzleWorldL, _targetWorld, isParryable);
      } else {
        ctx.fireEnemyLaser(enemy);
      }

      enemy.burstRemaining--;
      enemy.burstShotIndex++;
      enemy.burstCooldown = 0.115;
    }

    enemy._telegraphProgress = 1.0;
    enemy._telegraphPulse = 1.15;

    if (enemy.burstRemaining <= 0 && enemy.burstCooldown <= 0) {
      // Peel off to the opposite flank wall with an aggressive banked turn!
      enemy.telegraphActive = false;
      if (enemy.rig.telegraphGroup) {
        enemy.rig.telegraphGroup.visible = false;
      }
      enemy.chargeGlow = 0;
      enemy.flankSide = -enemy.flankSide;
      enemy.flankTargetY = (Math.random() - 0.5) * 4.4;
      enemy.flankTargetDist = 12.5 + Math.random() * 8.5;
      enemy.maneuverPhase = 'flank_sweep';
      enemy.maneuverTimer = 0;
      enemy.fireTimer = Math.max(1.35, 2.25 - ctx.wave * 0.08);
    }
  }

  // Apply fast lateral/vertical flanking tracking
  enemy.localX += (targetX - enemy.localX) * Math.min(1, dt * lateralTrackRate);
  enemy.localY += (targetY - enemy.localY) * Math.min(1, dt * lateralTrackRate);
  enemy.localX = THREE.MathUtils.clamp(enemy.localX, -ctx.trenchHalfW + 1.65, ctx.trenchHalfW - 1.65);
  enemy.localY = THREE.MathUtils.clamp(enemy.localY, -ctx.trenchHalfH + 1.35, ctx.trenchHalfH - 1.35);

  // Smooth aerodynamic banking into lateral velocity, wall proximity, AND trench curve bends
  const vx = dt > 1e-5 ? (enemy.localX - prevLocalX) / dt : 0;
  const vy = dt > 1e-5 ? (enemy.localY - prevLocalY) / dt : 0;

  const pitchLerp = 1 - Math.exp(-10 * dt);
  const bankLerp = 1 - Math.exp(-7.5 * dt);

  const climbPitch = THREE.MathUtils.clamp(-vy * 0.032, -0.22, 0.22);
  enemy.pitchRad += (targetPitchRad + climbPitch - enemy.pitchRad) * pitchLerp;

  const dxToPlayer =
    enemy.maneuverPhase === 'telegraph_lock' || enemy.maneuverPhase === 'burst_fire'
      ? enemy.lockTargetX - enemy.localX
      : ctx.playerX - enemy.localX;
  const dzToPlayer = Math.max(6, 4 + enemy.dist);
  const targetYaw = THREE.MathUtils.clamp(Math.atan2(dxToPlayer, dzToPlayer), -0.45, 0.45);
  enemy.yawRad += (targetYaw - enemy.yawRad) * bankLerp;

  // Wall-hug bank + lateral velocity bank + tunnel curve bank (smoothly banks along tunnel curves!)
  const wallBank = -enemy.flankSide * 0.22;
  const curveBank = THREE.MathUtils.clamp(-curvature * 32, -0.34, 0.34);
  const velBank = THREE.MathUtils.clamp(-vx * 0.055, -0.42, 0.42);
  const lockDamp =
    enemy.maneuverPhase === 'telegraph_lock' || enemy.maneuverPhase === 'burst_fire' ? 0.55 : 1.0;
  const targetRoll = THREE.MathUtils.clamp((wallBank + curveBank + velBank) * lockDamp, -0.72, 0.72);
  enemy.rollRad += (targetRoll - enemy.rollRad) * bankLerp;

  ctx.syncCurveTransform(enemy);
  enemy.rig.bodyPivot.rotation.x = enemy.pitchRad;
  enemy.rig.clawPivot.rotation.set(0, 0, 0);

  // Update emissive thruster, dorsal reactor, and underwing cannon charge feedback
  for (const tm of enemy.rig.thrusterMats) {
    tm.emissiveIntensity += (mainThrustGlow - tm.emissiveIntensity) * pitchLerp;
  }
  for (const rm of enemy.rig.reverseThrusterMats) {
    rm.emissiveIntensity += (retroThrustGlow - rm.emissiveIntensity) * pitchLerp;
  }
  enemy.rig.eyeCoreMat.emissiveIntensity =
    3.8 + Math.sin(ctx.elapsed * 9.0 + enemy.phase) * 0.55 + enemy.chargeGlow * 1.8;
  if (enemy.rig.cannonMuzzleMat) {
    enemy.rig.cannonMuzzleMat.emissiveIntensity = 2.8 + enemy.chargeGlow * 4.5;
  }
  if (enemy.rig.cannonCoilMat) {
    enemy.rig.cannonCoilMat.emissiveIntensity = 2.4 + enemy.chargeGlow * 2.8;
  }

  // Update crisp glowing magenta/white telegraph sightlines during telegraph_lock & burst_fire
  if (enemy.telegraphActive && inRange) {
    updateTelegraphBeams(
      enemy,
      enemy._telegraphProgress ?? 0,
      enemy._telegraphPulse ?? 1
    );
  } else if (enemy.rig.telegraphGroup && enemy.rig.telegraphGroup.visible) {
    enemy.rig.telegraphGroup.visible = false;
  }

  // Emit twin amber/cyan thruster trail if hook is provided
  if (ctx.emitInterceptorTrail) {
    ctx.emitInterceptorTrail(enemy);
  }

  return 'alive';
}
