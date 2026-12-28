import * as THREE from 'three';
import {
  ENEMY_SPEED_MULTIPLIER,
  createStunRing,
  enableShadows,
  makeArmorMaterial,
  makeEmissiveMat,
  setEnemyOpacity,
} from './enemy_shared.js';

export const AEGIS_WEAVERS_CONFIG = {
  kind: 'aegis_weavers',
  level: 2,
  poolSize: 10,
  radius: 2.05,
  basePoints: 300,
};

let cachedAegisGeos = null;
let cachedHexShieldTex = null;

function getHexShieldTexture() {
  if (cachedHexShieldTex) return cachedHexShieldTex;
  if (typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, 'rgba(255, 110, 235, 0.58)');
    grad.addColorStop(0.5, 'rgba(215, 48, 225, 0.36)');
    grad.addColorStop(1, 'rgba(255, 110, 235, 0.58)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 128);

    // Draw crisp glowing magenta hex-grid cells
    ctx.strokeStyle = 'rgba(255, 200, 255, 0.82)';
    ctx.lineWidth = 2;
    const r = 14;
    const dx = r * 1.5;
    const dy = r * Math.sqrt(3);
    for (let col = -1; col < 14; col++) {
      for (let row = -1; row < 8; row++) {
        const cx = col * dx;
        const cy = row * dy + (col % 2 !== 0 ? dy * 0.5 : 0);
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI) / 3;
          const px = cx + Math.cos(a) * r;
          const py = cy + Math.sin(a) * r;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }
    }

    // Glowing border trim
    ctx.strokeStyle = 'rgba(255, 225, 255, 0.95)';
    ctx.lineWidth = 5;
    ctx.strokeRect(3, 3, 250, 122);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedHexShieldTex = tex;
  return tex;
}

function getAegisGeometries() {
  if (cachedAegisGeos) return cachedAegisGeos;

  // Curved hexagonal energy shield panel arc (4 panels orbit the mech)
  const shieldArc = new THREE.CylinderGeometry(1.72, 1.72, 0.86, 10, 1, true, -0.52, 1.04);
  const shieldRing = new THREE.TorusGeometry(1.68, 0.036, 8, 44);
  shieldRing.rotateX(Math.PI / 2);

  const thrusterNozzle = new THREE.CylinderGeometry(0.18, 0.24, 0.42, 10);
  const thrusterPlume = new THREE.ConeGeometry(0.19, 0.58, 10);
  thrusterPlume.rotateX(Math.PI);

  cachedAegisGeos = {
    torso: new THREE.BoxGeometry(1.06, 1.08, 0.88),
    chestPlate: new THREE.BoxGeometry(0.84, 0.82, 0.3),
    headCowl: new THREE.BoxGeometry(0.46, 0.36, 0.48),
    visorSlit: new THREE.BoxGeometry(0.36, 0.075, 0.06),
    pauldron: new THREE.BoxGeometry(0.56, 0.56, 0.72),
    coreRing: new THREE.TorusGeometry(0.32, 0.07, 10, 18),
    coreSphere: new THREE.IcosahedronGeometry(0.28, 1),
    hipBlock: new THREE.BoxGeometry(0.86, 0.4, 0.74),
    legPod: new THREE.BoxGeometry(0.38, 0.68, 0.48),
    thrusterNozzle,
    thrusterPlume,
    armStrut: new THREE.BoxGeometry(0.14, 0.14, 0.76),
    projectorHead: new THREE.BoxGeometry(0.18, 0.42, 0.2),
    projectorTip: new THREE.SphereGeometry(0.065, 8, 8),
    shieldArc,
    shieldRing,
  };
  return cachedAegisGeos;
}

/**
 * Procedural 3D Aegis Weaver rig modeled after rail_aegis_weavers_card_2.png:
 * - Heavy armored hovering mech torso with broad shoulder pauldrons & cyan visor
 * - Recessed glowing molten-orange hexagonal chest reactor core
 * - Dual lower cyan-blue thruster legs
 * - Articulated projector pylons + 4 orbiting translucent magenta hexagonal energy shield panels
 *
 * Local axes: +Z faces the player, +Y is up.
 */
export function createAegisWeaversRig(assets) {
  const g = getAegisGeometries();
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  const clawPivot = new THREE.Group();
  const shieldOrbitPivot = new THREE.Group();
  root.add(bodyPivot);
  bodyPivot.add(clawPivot);
  bodyPivot.add(shieldOrbitPivot);

  const hullMat = makeArmorMaterial(assets, 0x627796, 0.48, 0.34, 0x1a2942, 0.58);
  const darkMat = makeArmorMaterial(assets, 0x333f57, 0.44, 0.44, 0x10182a, 0.45);
  const trimMat = makeArmorMaterial(assets, 0x8ba2c4, 0.54, 0.25, 0x263b5e, 0.65);

  const cyanVisorMat = makeEmissiveMat(0x30f5ff, 3.0, 0.14);
  const coreOuterMat = makeEmissiveMat(0xff7d1a, 3.3, 0.15);
  const coreHotMat = makeEmissiveMat(0xffd966, 4.5, 0.12);
  const thrusterMat = makeEmissiveMat(0x38d8ff, 3.2, 0.14);
  const retroMat = makeEmissiveMat(0xd946ef, 0.55, 0.18);
  const shieldRingMat = makeEmissiveMat(0xff5cf4, 3.2, 0.14);

  const hexTex = getHexShieldTexture();
  const shieldPanelMat = new THREE.MeshBasicMaterial({
    color: 0xff6ef7,
    map: hexTex || undefined,
    transparent: true,
    opacity: 0.62,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const thrusterMats = [thrusterMat];
  const reverseThrusterMats = [retroMat];
  const allMaterials = [
    hullMat,
    darkMat,
    trimMat,
    cyanVisorMat,
    coreOuterMat,
    coreHotMat,
    thrusterMat,
    retroMat,
    shieldRingMat,
    shieldPanelMat,
  ];

  // 1. HEAVY ARMORED TORSO & HEAD WITH CYAN VISOR
  const torso = new THREE.Mesh(g.torso, hullMat);
  torso.position.set(0, 0.14, 0);
  bodyPivot.add(torso);

  const chestPlate = new THREE.Mesh(g.chestPlate, trimMat);
  chestPlate.position.set(0, 0.14, 0.36);
  bodyPivot.add(chestPlate);

  const head = new THREE.Mesh(g.headCowl, trimMat);
  head.position.set(0, 0.72, 0.16);
  bodyPivot.add(head);

  const visor = new THREE.Mesh(g.visorSlit, cyanVisorMat);
  visor.position.set(0, 0.7, 0.41);
  bodyPivot.add(visor);

  // 2. GLOWING ORANGE CHEST REACTOR CORE
  const coreRing = new THREE.Mesh(g.coreRing, darkMat);
  coreRing.position.set(0, 0.12, 0.5);
  bodyPivot.add(coreRing);

  const coreOuter = new THREE.Mesh(g.coreSphere, coreOuterMat);
  coreOuter.position.set(0, 0.12, 0.46);
  bodyPivot.add(coreOuter);

  const coreHot = new THREE.Mesh(g.coreSphere, coreHotMat);
  coreHot.scale.setScalar(0.62);
  coreHot.position.set(0, 0.12, 0.54);
  bodyPivot.add(coreHot);

  // 3. BROAD SHOULDER PAULDRONS & LOWER THRUSTER LEGS
  const hipBlock = new THREE.Mesh(g.hipBlock, darkMat);
  hipBlock.position.set(0, -0.52, 0);
  bodyPivot.add(hipBlock);

  for (const s of [-1, 1]) {
    const pauldron = new THREE.Mesh(g.pauldron, hullMat);
    pauldron.position.set(s * 0.78, 0.38, 0);
    pauldron.rotation.z = s * -0.22;
    bodyPivot.add(pauldron);

    // Lower armored hovering thruster pods
    const legPod = new THREE.Mesh(g.legPod, trimMat);
    legPod.position.set(s * 0.44, -0.82, 0.08);
    legPod.rotation.z = s * -0.1;
    bodyPivot.add(legPod);

    const nozzle = new THREE.Mesh(g.thrusterNozzle, darkMat);
    nozzle.position.set(s * 0.46, -1.16, 0.08);
    bodyPivot.add(nozzle);

    const plume = new THREE.Mesh(g.thrusterPlume, thrusterMat);
    plume.position.set(s * 0.46, -1.48, 0.08);
    bodyPivot.add(plume);
  }

  // 4. PROJECTOR PYLONS + 4 ORBITING TRANSLUCENT MAGENTA HEX SHIELD PANELS
  const shieldRingMesh = new THREE.Mesh(g.shieldRing, shieldRingMat);
  shieldRingMesh.position.set(0, 0.14, 0);
  shieldOrbitPivot.add(shieldRingMesh);

  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const panelHolder = new THREE.Group();
    panelHolder.rotation.y = angle;
    shieldOrbitPivot.add(panelHolder);

    const panel = new THREE.Mesh(g.shieldArc, shieldPanelMat);
    panel.position.set(0, 0.14, 0);
    panel.renderOrder = 14;
    panelHolder.add(panel);

    // Articulated projector strut on 3 upper/side angles
    const strut = new THREE.Mesh(g.armStrut, darkMat);
    strut.position.set(0, 0.62, 1.06);
    strut.rotation.x = -0.35;
    panelHolder.add(strut);

    const projHead = new THREE.Mesh(g.projectorHead, trimMat);
    projHead.position.set(0, 0.72, 1.44);
    panelHolder.add(projHead);

    const projTip = new THREE.Mesh(g.projectorTip, shieldRingMat);
    projTip.position.set(0, 0.56, 1.56);
    panelHolder.add(projTip);
  }

  bodyPivot.scale.setScalar(0.95);

  const stunRing = createStunRing(AEGIS_WEAVERS_CONFIG.radius);
  bodyPivot.add(stunRing);
  enableShadows(root);

  return {
    root,
    bodyPivot,
    clawPivot,
    shieldOrbitPivot,
    shieldPanelMat,
    stunRing,
    thrusterMats,
    reverseThrusterMats,
    eyeCoreMat: coreHotMat,
    allMaterials,
  };
}

export function resetAegisWeaversState(enemy, id, wave, spawnX, spawnY, spawnDist) {
  const hp = 4 + Math.floor(Math.max(0, wave - 4) * 0.5);
  const speed = (13.5 + wave * 0.75) * ENEMY_SPEED_MULTIPLIER;

  enemy.id = id;
  enemy.kind = AEGIS_WEAVERS_CONFIG.kind;
  enemy.hp = hp;
  enemy.maxHp = hp;
  enemy.radius = AEGIS_WEAVERS_CONFIG.radius;
  enemy.speed = speed;
  enemy.localX = spawnX;
  enemy.localY = spawnY;
  enemy.dist = spawnDist;
  enemy.baseX = spawnX;
  enemy.baseY = spawnY;
  enemy.phase = Math.random() * Math.PI * 2;
  enemy.ampX = 1.4 + Math.random() * 1.1;
  enemy.ampY = 1.0 + Math.random() * 0.6;
  enemy.fireTimer = 1.8 + Math.random() * 1.0;
  enemy.chargeGlow = 0;
  enemy.stunTimer = 0;
  enemy.cloakTimer = 0;
  enemy.cloaked = false;
  enemy.hoverZ = -15 - Math.random() * 5;
  enemy.maneuverPhase = 'vertical_pre_surge';
  enemy.maneuverTimer = 0;
  enemy.maneuverDuration = 0.5;
  enemy.pitchRad = 0;
  enemy.rollRad = 0;
  enemy.yawRad = 0;
  enemy.pullbackDist = 0;
  enemy.evadeShiftX = 0;
  enemy.evadeShiftY = 0;
  enemy.hasEnteredEngagement = false;
  enemy.torpedoPulledBack = false;

  enemy.stunRing.visible = false;
  enemy.rig.bodyPivot.rotation.set(0, 0, 0);
  enemy.rig.clawPivot.rotation.set(0, 0, 0);
  if (enemy.rig.shieldOrbitPivot) enemy.rig.shieldOrbitPivot.rotation.set(0, 0, 0);
  setEnemyOpacity(enemy, 1.0);
  if (enemy.rig.shieldPanelMat) {
    enemy.rig.shieldPanelMat.transparent = true;
    enemy.rig.shieldPanelMat.opacity = 0.62;
  }
}

/**
 * Lightweight placeholder hover/approach update (detailed movement, weapons & physics
 * will be added in a subsequent pass).
 */
export function updateAegisWeavers(enemy, dt, ctx) {
  const targetDist = Math.min(ctx.engagementDist - 4.0, Math.abs(enemy.hoverZ));
  if (enemy.dist > targetDist) {
    enemy.dist = Math.max(targetDist, enemy.dist - enemy.speed * 1.45 * dt);
  }
  if (enemy.dist <= ctx.engagementDist) {
    enemy.hasEnteredEngagement = true;
  }

  enemy.localX = THREE.MathUtils.clamp(
    enemy.baseX + Math.sin(ctx.elapsed * 0.95 + enemy.phase) * enemy.ampX,
    -ctx.trenchHalfW + 2.4,
    ctx.trenchHalfW - 2.4
  );
  enemy.localY = THREE.MathUtils.clamp(
    enemy.baseY + Math.cos(ctx.elapsed * 1.2 + enemy.phase) * enemy.ampY,
    -ctx.trenchHalfH + 2.0,
    ctx.trenchHalfH - 2.0
  );

  // Rotate the 4 orbiting magenta hexagonal shield panels around the weaver
  if (enemy.rig.shieldOrbitPivot) {
    enemy.rig.shieldOrbitPivot.rotation.y += dt * 1.25;
  }
  if (enemy.rig.shieldPanelMat) {
    enemy.rig.shieldPanelMat.opacity = 0.56 + Math.sin(ctx.elapsed * 5.0 + enemy.phase) * 0.1;
  }
  enemy.rig.eyeCoreMat.emissiveIntensity = 4.2 + Math.sin(ctx.elapsed * 6.5 + enemy.phase) * 0.6;

  ctx.syncCurveTransform(enemy);
  return 'alive';
}
