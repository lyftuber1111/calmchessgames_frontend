import * as THREE from 'three';
import {
  ENEMY_SPEED_MULTIPLIER,
  createStunRing,
  enableShadows,
  makeArmorMaterial,
  makeEmissiveMat,
  setEnemyOpacity,
} from './enemy_shared.js';

export const SPLITTER_SWARMS_CONFIG = {
  kind: 'splitter_swarms',
  level: 3,
  poolSize: 12,
  radius: 1.9,
  basePoints: 290,
};

let cachedSplitterGeos = null;

function getSplitterGeometries() {
  if (cachedSplitterGeos) return cachedSplitterGeos;

  const capPyramid = new THREE.ConeGeometry(0.68, 0.88, 4);
  capPyramid.rotateY(Math.PI / 4);

  cachedSplitterGeos = {
    capPyramid,
    innerOcta: new THREE.OctahedronGeometry(0.56, 0),
    coreGem: new THREE.IcosahedronGeometry(0.24, 0),
    equatorBand: new THREE.CylinderGeometry(0.66, 0.66, 0.1, 4),
    cyanAccent: new THREE.BoxGeometry(0.05, 0.22, 0.05),
  };
  return cachedSplitterGeos;
}

function buildOctaDrone(g, hullMat, darkMat, coreOuterMat, coreHotMat, cyanMat, scale) {
  const drone = new THREE.Group();

  // Inner glowing orange/amber core frame visible through the equatorial split
  const inner = new THREE.Mesh(g.innerOcta, coreOuterMat);
  drone.add(inner);

  // Upper & lower armored gunmetal pyramid shells slightly separated to reveal amber seam
  const upperCap = new THREE.Mesh(g.capPyramid, hullMat);
  upperCap.position.y = 0.5;
  drone.add(upperCap);

  const lowerCap = new THREE.Mesh(g.capPyramid, hullMat);
  lowerCap.rotation.x = Math.PI;
  lowerCap.position.y = -0.5;
  drone.add(lowerCap);

  // Dark equatorial collar framing the glowing seam
  const collar = new THREE.Mesh(g.equatorBand, darkMat);
  collar.rotation.y = Math.PI / 4;
  drone.add(collar);

  // Prominent faceted glowing orange/amber core gem on front (+Z) and back (-Z)
  for (const sz of [-1, 1]) {
    const gem = new THREE.Mesh(g.coreGem, coreHotMat);
    gem.position.set(0, 0, sz * 0.44);
    drone.add(gem);
  }

  // Subtle cyan panel-line accents on the 4 faces
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const acc = new THREE.Mesh(g.cyanAccent, cyanMat);
    acc.position.set(Math.sin(a) * 0.36, 0.26, Math.cos(a) * 0.36);
    acc.rotation.y = a;
    acc.rotation.x = -0.55;
    drone.add(acc);
  }

  drone.scale.setScalar(scale);
  return drone;
}

function updateEnergyArcLine(line, a, b, jitter) {
  const posAttr = line.geometry.getAttribute('position');
  const arr = posAttr.array;
  const segs = posAttr.count - 1;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    let x = a.x + (b.x - a.x) * t;
    let y = a.y + (b.y - a.y) * t;
    let z = a.z + (b.z - a.z) * t;
    if (i > 0 && i < segs) {
      const env = Math.sin(t * Math.PI);
      x += (Math.random() - 0.5) * jitter * env;
      y += (Math.random() - 0.5) * jitter * env;
      z += (Math.random() - 0.5) * jitter * env;
    }
    arr[i * 3] = x;
    arr[i * 3 + 1] = y;
    arr[i * 3 + 2] = z;
  }
  posAttr.needsUpdate = true;
}

/**
 * Procedural 3D Splitter Swarm rig modeled after splitter_swarms_enemy_card_3.png:
 * - Cluster of 3 faceted octahedral/diamond gunmetal drones (1 center + 2 flanking)
 * - Glowing orange/amber cores & equatorial seams + cyan panel accents
 * - Faint crackling amber energy arcs linking the 3 drones
 */
export function createSplitterSwarmsRig(assets) {
  const g = getSplitterGeometries();
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  const clawPivot = new THREE.Group();
  root.add(bodyPivot);
  bodyPivot.add(clawPivot);

  const hullMat = makeArmorMaterial(assets, 0x5c6e8a, 0.48, 0.32, 0x1a263c, 0.58);
  const darkMat = makeArmorMaterial(assets, 0x2e394e, 0.44, 0.42, 0x101828, 0.45);
  const cyanMat = makeEmissiveMat(0x2ef2ff, 2.6, 0.14);
  const coreOuterMat = makeEmissiveMat(0xff7d1a, 3.2, 0.16);
  const coreHotMat = makeEmissiveMat(0xffd25a, 4.5, 0.12);
  const arcMat = new THREE.LineBasicMaterial({
    color: 0xffb347,
    transparent: true,
    opacity: 0.82,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const thrusterMats = [coreOuterMat];
  const reverseThrusterMats = [cyanMat];
  const allMaterials = [hullMat, darkMat, cyanMat, coreOuterMat, coreHotMat, arcMat];

  // Central large octahedral drone + 2 smaller flanking drones
  const centerDrone = buildOctaDrone(g, hullMat, darkMat, coreOuterMat, coreHotMat, cyanMat, 1.0);
  const leftDrone = buildOctaDrone(g, hullMat, darkMat, coreOuterMat, coreHotMat, cyanMat, 0.66);
  const rightDrone = buildOctaDrone(g, hullMat, darkMat, coreOuterMat, coreHotMat, cyanMat, 0.66);

  centerDrone.position.set(0, 0, 0.18);
  leftDrone.position.set(-1.12, 0.44, -0.22);
  rightDrone.position.set(1.12, -0.36, -0.18);

  bodyPivot.add(centerDrone);
  bodyPivot.add(leftDrone);
  bodyPivot.add(rightDrone);

  // Energy arc lines connecting center drone to left & right drones
  const arcLines = [];
  for (let i = 0; i < 2; i++) {
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(7 * 3), 3));
    const line = new THREE.Line(lineGeo, arcMat);
    line.frustumCulled = false;
    bodyPivot.add(line);
    arcLines.push(line);
  }
  updateEnergyArcLine(arcLines[0], centerDrone.position, leftDrone.position, 0.22);
  updateEnergyArcLine(arcLines[1], centerDrone.position, rightDrone.position, 0.22);

  const stunRing = createStunRing(SPLITTER_SWARMS_CONFIG.radius);
  bodyPivot.add(stunRing);
  enableShadows(root);

  return {
    root,
    bodyPivot,
    clawPivot,
    swarmDrones: [centerDrone, leftDrone, rightDrone],
    arcLines,
    arcTimer: 0,
    stunRing,
    thrusterMats,
    reverseThrusterMats,
    eyeCoreMat: coreHotMat,
    allMaterials,
  };
}

export function resetSplitterSwarmsState(enemy, id, wave, spawnX, spawnY, spawnDist) {
  const hp = 3 + Math.floor(Math.max(0, wave - 7) * 0.5);
  const speed = (17.5 + wave * 0.85) * ENEMY_SPEED_MULTIPLIER;

  enemy.id = id;
  enemy.kind = SPLITTER_SWARMS_CONFIG.kind;
  enemy.hp = hp;
  enemy.maxHp = hp;
  enemy.radius = SPLITTER_SWARMS_CONFIG.radius;
  enemy.speed = speed;
  enemy.localX = spawnX;
  enemy.localY = spawnY;
  enemy.dist = spawnDist;
  enemy.baseX = spawnX;
  enemy.baseY = spawnY;
  enemy.phase = Math.random() * Math.PI * 2;
  enemy.ampX = 2.0 + Math.random() * 1.2;
  enemy.ampY = 1.2 + Math.random() * 0.8;
  enemy.fireTimer = 1.4 + Math.random() * 0.9;
  enemy.chargeGlow = 0;
  enemy.stunTimer = 0;
  enemy.cloakTimer = 0;
  enemy.cloaked = false;
  enemy.hoverZ = -13.5 - Math.random() * 5.5;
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
  setEnemyOpacity(enemy, 1.0);
}

/**
 * Lightweight placeholder hover/approach update (detailed movement, weapons & physics
 * will be added in a subsequent pass).
 */
export function updateSplitterSwarms(enemy, dt, ctx) {
  const targetDist = Math.min(ctx.engagementDist - 3.0, Math.abs(enemy.hoverZ));
  if (enemy.dist > targetDist) {
    enemy.dist = Math.max(targetDist, enemy.dist - enemy.speed * 1.55 * dt);
  }
  if (enemy.dist <= ctx.engagementDist) {
    enemy.hasEnteredEngagement = true;
  }

  enemy.localX = THREE.MathUtils.clamp(
    enemy.baseX + Math.sin(ctx.elapsed * 1.45 + enemy.phase) * enemy.ampX,
    -ctx.trenchHalfW + 2.2,
    ctx.trenchHalfW - 2.2
  );
  enemy.localY = THREE.MathUtils.clamp(
    enemy.baseY + Math.cos(ctx.elapsed * 1.25 + enemy.phase) * enemy.ampY,
    -ctx.trenchHalfH + 1.8,
    ctx.trenchHalfH - 1.8
  );

  // Subtle independent hover & rotation of the 3 octahedral cluster drones + crackling arcs
  const drones = enemy.rig.swarmDrones;
  if (drones && drones.length === 3) {
    const t = ctx.elapsed + enemy.phase;
    drones[0].rotation.y = Math.sin(t * 1.2) * 0.25;
    drones[1].position.set(-1.12 + Math.sin(t * 2.1) * 0.14, 0.44 + Math.cos(t * 2.4) * 0.16, -0.22);
    drones[1].rotation.y = t * 0.85;
    drones[2].position.set(1.12 + Math.cos(t * 2.0) * 0.14, -0.36 + Math.sin(t * 2.3) * 0.16, -0.18);
    drones[2].rotation.y = -t * 0.9;

    enemy.rig.arcTimer = (enemy.rig.arcTimer || 0) - dt;
    if (enemy.rig.arcTimer <= 0 && enemy.rig.arcLines) {
      enemy.rig.arcTimer = 0.06;
      updateEnergyArcLine(enemy.rig.arcLines[0], drones[0].position, drones[1].position, 0.24);
      updateEnergyArcLine(enemy.rig.arcLines[1], drones[0].position, drones[2].position, 0.24);
    }
  }
  enemy.rig.eyeCoreMat.emissiveIntensity = 4.2 + Math.sin(ctx.elapsed * 8.0 + enemy.phase) * 0.7;

  ctx.syncCurveTransform(enemy);
  return 'alive';
}
