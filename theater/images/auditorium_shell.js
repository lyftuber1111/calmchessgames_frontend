/**
 * Procedural WebXR Theater Graphic Module: auditorium_shell.js
 * Stored in theater/images/ and loaded through TheaterObjectPool.
 *
 * Builds the low-draw-call architectural auditorium envelope:
 * - Stage deck apron & instanced footlight housings/bulbs
 * - Flat front carpet, crimson aisle runner, tiered stadium seating risers & instanced amber LED strips
 * - Acoustic damask walls, coffered ceiling beams (instanced), starlight ceiling dome
 * - VIP balcony deck & balustrade, rear projection booth window, illuminated EXIT signs
 *
 * Provides deterministic spatial elevation queries (`getFloorElevationAt`, `getSeatLayout`,
 * `getArchitecturalAnchors`) so all Meshy modular GLB props sit flush with zero floating or z-fighting.
 */

import * as THREE from 'three';

export const metadata = {
  id: 'auditorium_shell',
  name: 'Grand Cinema Auditorium Structural Shell',
  category: 'structural_shell',
  version: '2.0.0'
};

export const ROOM_DIMS = {
  width: 18.4,
  height: 9.6,
  depth: 22.0,
  stageDeckTopY: 1.05,
  stageDeckFrontZ: -6.45,
  balconyDeckTopY: 4.06,
  rowCount: 6,
  rowStartZ: -3.8,
  rowStepZ: 1.56,
  rowRiseY: 0.28
};

const SEAT_COLS = [-6.2, -5.0, -3.8, -2.6, -1.45, 1.45, 2.6, 3.8, 5.0, 6.2];
const BALCONY_COLS = [-5.4, -4.1, -2.8, -1.5, 1.5, 2.8, 4.1, 5.4];

/**
 * Exact floor / riser / stage / balcony elevation lookup for spatial grounding.
 */
export function getFloorElevationAt(x, z, level = 'main') {
  if (level === 'stage') return ROOM_DIMS.stageDeckTopY;
  if (level === 'balcony') {
    const br = z > 6.8 ? 1 : 0;
    return ROOM_DIMS.balconyDeckTopY + br * 0.34;
  }
  if (z <= -4.6) return 0.0;
  for (let r = 0; r < ROOM_DIMS.rowCount; r++) {
    const rowZ = ROOM_DIMS.rowStartZ + r * ROOM_DIMS.rowStepZ;
    if (z >= rowZ - ROOM_DIMS.rowStepZ * 0.5 && z <= rowZ + ROOM_DIMS.rowStepZ * 0.5 + 0.25) {
      return r * ROOM_DIMS.rowRiseY;
    }
  }
  return 0.0;
}

/**
 * Returns deterministic world-space seat anchors grounded on each riser & balcony step.
 */
export function getSeatLayout() {
  const seats = [];
  for (let r = 0; r < ROOM_DIMS.rowCount; r++) {
    const y = r * ROOM_DIMS.rowRiseY;
    const z = ROOM_DIMS.rowStartZ + r * ROOM_DIMS.rowStepZ;
    for (const x of SEAT_COLS) {
      const yawToScreen = Math.PI + Math.atan2(-x, 12.5) * 0.28;
      seats.push({ x, y, z, yaw: yawToScreen, tier: 'main', row: r });
    }
  }
  for (let br = 0; br < 2; br++) {
    const y = ROOM_DIMS.balconyDeckTopY + br * 0.34;
    const z = 5.95 + br * 1.55;
    for (const x of BALCONY_COLS) {
      const yawToScreen = Math.PI + Math.atan2(-x, 15.5) * 0.24;
      seats.push({ x, y, z, yaw: yawToScreen, tier: 'balcony', row: br });
    }
  }
  return seats;
}

/**
 * Returns exact grounded placement anchors for all modular Meshy GLB props.
 */
export function getArchitecturalAnchors() {
  const halfW = ROOM_DIMS.width * 0.5;
  const pilasters = [];
  const sconces = [];

  for (let z = -6.2; z <= 8.2; z += 3.6) {
    for (const side of [-1, 1]) {
      // Flush against side walls (x = +/- 9.2m) sitting cleanly at floor y = 0
      pilasters.push({
        x: side * (halfW - 0.24),
        y: 0.0,
        z,
        yaw: side === -1 ? Math.PI * 0.5 : -Math.PI * 0.5
      });
      // Wall sconces mounted on the face of each pilaster at comfortable mid-wall height
      sconces.push({
        x: side * (halfW - 0.52),
        y: 4.25,
        z,
        yaw: side === -1 ? Math.PI * 0.5 : -Math.PI * 0.5,
        side
      });
    }
  }

  // Velvet barrier stanchions framing the front stage apron & aisle entrance (flush at y = 0)
  const stanchions = [
    { x: -6.8, y: 0.0, z: -5.85, yaw: 0 },
    { x: -4.2, y: 0.0, z: -5.85, yaw: 0 },
    { x: -1.35, y: 0.0, z: -5.85, yaw: 0 },
    { x: 1.35, y: 0.0, z: -5.85, yaw: 0 },
    { x: 4.2, y: 0.0, z: -5.85, yaw: 0 },
    { x: 6.8, y: 0.0, z: -5.85, yaw: 0 },
    { x: -1.18, y: 0.0, z: -4.65, yaw: Math.PI * 0.5 },
    { x: 1.18, y: 0.0, z: -4.65, yaw: -Math.PI * 0.5 }
  ];

  // Art-Deco auditorium floor speakers flanking the stage apron (flush on stage deck & front floor)
  const speakers = [
    { x: -7.15, y: ROOM_DIMS.stageDeckTopY, z: -7.35, yaw: 0.26 },
    { x: 7.15, y: ROOM_DIMS.stageDeckTopY, z: -7.35, yaw: -0.26 },
    { x: -8.25, y: 0.0, z: -4.95, yaw: 0.42 },
    { x: 8.25, y: 0.0, z: -4.95, yaw: -0.42 }
  ];

  // Hero Landmark: Vintage 35mm Cinema Projector on the VIP balcony projection platform
  const projector = {
    x: 0.0,
    y: ROOM_DIMS.balconyDeckTopY + 0.68,
    z: 9.45,
    yaw: Math.PI
  };

  return { pilasters, sconces, stanchions, speakers, projector };
}

function createCinemaCarpetTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#2d0710';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(218, 168, 56, 0.28)';
  ctx.lineWidth = 2;
  const step = 64;
  for (let y = 0; y <= 256; y += step) {
    for (let x = 0; x <= 256; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, y - 22);
      ctx.lineTo(x + 22, y);
      ctx.lineTo(x, y + 22);
      ctx.lineTo(x - 22, y);
      ctx.closePath();
      ctx.stroke();

      ctx.fillStyle = 'rgba(130, 16, 36, 0.45)';
      ctx.beginPath();
      ctx.arc(x, y, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(7, 9);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createAcousticWallTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#2d1220';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 8) {
    ctx.fillStyle = y % 16 === 0 ? 'rgba(255,205,150,0.05)' : 'rgba(0,0,0,0.18)';
    ctx.fillRect(0, y, 256, 4);
  }

  const grad = ctx.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0, 'rgba(0,0,0,0.22)');
  grad.addColorStop(0.5, 'rgba(155, 32, 54, 0.22)');
  grad.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createExitSignTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 112;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0c1b12';
  ctx.fillRect(0, 0, 256, 112);
  ctx.strokeStyle = '#1f5a38';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 248, 104);
  ctx.fillStyle = '#34d399';
  ctx.font = '800 58px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EXIT', 128, 59);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createAuditoriumShell() {
  const rootGroup = new THREE.Group();
  rootGroup.name = 'AuditoriumShellBase';
  const disposables = [];
  const dummy = new THREE.Object3D();

  const { width: ROOM_W, height: ROOM_H, depth: ROOM_D, rowCount: ROW_COUNT, rowStartZ: ROW_START_Z, rowStepZ: ROW_STEP_Z, rowRiseY: ROW_RISE_Y } = ROOM_DIMS;

  // PBR Materials (roughness clamped to [0.15, 0.95])
  const carpetTex = createCinemaCarpetTexture();
  const wallTex = createAcousticWallTexture();
  const exitTex = createExitSignTexture();

  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x3b1f1a, roughness: 0.48, metalness: 0.14 });
  const goldTrimMat = new THREE.MeshStandardMaterial({ color: 0xd9a83c, roughness: 0.28, metalness: 0.82 });
  const carpetMat = new THREE.MeshStandardMaterial({ map: carpetTex, roughness: 0.92, metalness: 0.02 });
  const runnerMat = new THREE.MeshStandardMaterial({ color: 0x620c1a, roughness: 0.90, metalness: 0.02 });
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.88, metalness: 0.05 });
  const ceilingMat = new THREE.MeshStandardMaterial({ color: 0x110a16, roughness: 0.90, metalness: 0.06 });
  const footlightMat = new THREE.MeshBasicMaterial({ color: 0xffd27d });
  const stepStripMat = new THREE.MeshBasicMaterial({ color: 0xffb84d });
  const exitMat = new THREE.MeshBasicMaterial({ map: exitTex });
  const boothGlassMat = new THREE.MeshBasicMaterial({ color: 0xffe9c2 });

  disposables.push(
    carpetTex, wallTex, exitTex,
    darkWoodMat, goldTrimMat, carpetMat, runnerMat, wallMat, ceilingMat,
    footlightMat, stepStripMat, exitMat, boothGlassMat
  );

  // Stage Deck Apron (receives shadow from hero props, never casts)
  const stageDeckGeo = new THREE.BoxGeometry(15.6, ROOM_DIMS.stageDeckTopY, 3.8);
  const stageDeck = new THREE.Mesh(stageDeckGeo, darkWoodMat);
  stageDeck.position.set(0, ROOM_DIMS.stageDeckTopY * 0.5, -8.35);
  stageDeck.receiveShadow = true;
  stageDeck.castShadow = false;
  rootGroup.add(stageDeck);

  const stageLipGeo = new THREE.BoxGeometry(15.66, 0.09, 0.12);
  const stageLipGold = new THREE.Mesh(stageLipGeo, goldTrimMat);
  stageLipGold.position.set(0, 1.02, -6.44);
  rootGroup.add(stageLipGold);
  disposables.push(stageDeckGeo, stageLipGeo);

  // Instanced Stage Footlights (2 draw calls instead of 14!)
  const hoodGeo = new THREE.CylinderGeometry(0.1, 0.13, 0.18, 10, 1, false, 0, Math.PI);
  const bulbGeo = new THREE.SphereGeometry(0.055, 8, 8);
  const footHoodInst = new THREE.InstancedMesh(hoodGeo, goldTrimMat, 7);
  const footBulbInst = new THREE.InstancedMesh(bulbGeo, footlightMat, 7);
  for (let idx = 0; idx < 7; idx++) {
    const i = idx - 3;
    dummy.position.set(i * 1.85, 1.09, -6.72);
    dummy.rotation.set(0, 0, Math.PI * 0.5);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    footHoodInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(i * 1.85, 1.1, -6.78);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    footBulbInst.setMatrixAt(idx, dummy.matrix);
  }
  footHoodInst.instanceMatrix.needsUpdate = true;
  footBulbInst.instanceMatrix.needsUpdate = true;
  rootGroup.add(footHoodInst, footBulbInst);
  disposables.push(hoodGeo, bulbGeo);

  // Front Floor & Center Crimson Runner (ends flush at Row 0 riser front edge z = -4.43 -> zero z-fighting)
  const frontFloorEndZ = ROW_START_Z + 0.18 - (ROW_STEP_Z + 0.06) * 0.5;
  const frontFloorStartZ = -10.1;
  const frontFloorLen = frontFloorEndZ - frontFloorStartZ;
  const frontFloorMidZ = (frontFloorStartZ + frontFloorEndZ) * 0.5;

  const frontFloorGeo = new THREE.PlaneGeometry(ROOM_W, frontFloorLen);
  const frontFloor = new THREE.Mesh(frontFloorGeo, carpetMat);
  frontFloor.rotation.x = -Math.PI * 0.5;
  frontFloor.position.set(0, 0.0, frontFloorMidZ);
  frontFloor.receiveShadow = true;
  rootGroup.add(frontFloor);

  const centerRunnerGeo = new THREE.PlaneGeometry(2.1, frontFloorLen);
  const centerRunner = new THREE.Mesh(centerRunnerGeo, runnerMat);
  centerRunner.rotation.x = -Math.PI * 0.5;
  centerRunner.position.set(0, 0.012, frontFloorMidZ);
  centerRunner.receiveShadow = true;
  rootGroup.add(centerRunner);
  disposables.push(frontFloorGeo, centerRunnerGeo);

  // Instanced Stepped Stadium Risers + Instanced Aisle Runners & LED Edge Strips (3 draw calls total!)
  const unitRiserGeo = new THREE.BoxGeometry(ROOM_W - 0.2, 1.0, ROW_STEP_Z + 0.06);
  const riserInst = new THREE.InstancedMesh(unitRiserGeo, carpetMat, ROW_COUNT);
  riserInst.receiveShadow = true;
  riserInst.castShadow = false;

  const aisleSegGeo = new THREE.PlaneGeometry(1.9, ROW_STEP_Z);
  const aisleInst = new THREE.InstancedMesh(aisleSegGeo, runnerMat, ROW_COUNT);
  aisleInst.receiveShadow = true;

  const stripGeo = new THREE.BoxGeometry(0.05, 0.025, 0.55);
  const stripInst = new THREE.InstancedMesh(stripGeo, stepStripMat, ROW_COUNT * 2);

  for (let r = 0; r < ROW_COUNT; r++) {
    const rowY = r * ROW_RISE_Y;
    const rowZ = ROW_START_Z + r * ROW_STEP_Z;
    const riserHeight = rowY + 0.26;

    dummy.position.set(0, rowY - riserHeight * 0.5, rowZ + 0.18);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, riserHeight, 1);
    dummy.updateMatrix();
    riserInst.setMatrixAt(r, dummy.matrix);

    dummy.position.set(0, rowY + 0.012, rowZ + 0.18);
    dummy.rotation.set(-Math.PI * 0.5, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    aisleInst.setMatrixAt(r, dummy.matrix);

    [-0.95, 0.95].forEach((ax, sIdx) => {
      dummy.position.set(ax, rowY + 0.016, rowZ - ROW_STEP_Z * 0.34);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      stripInst.setMatrixAt(r * 2 + sIdx, dummy.matrix);
    });
  }
  riserInst.instanceMatrix.needsUpdate = true;
  aisleInst.instanceMatrix.needsUpdate = true;
  stripInst.instanceMatrix.needsUpdate = true;
  rootGroup.add(riserInst, aisleInst, stripInst);
  disposables.push(unitRiserGeo, aisleSegGeo, stripGeo);

  // VIP Balcony Deck, Upper Projection Platform & Balustrade
  const balconyDeckGeo = new THREE.BoxGeometry(ROOM_W - 0.2, 0.48, 6.4);
  const balconyDeck = new THREE.Mesh(balconyDeckGeo, darkWoodMat);
  balconyDeck.position.set(0, ROOM_DIMS.balconyDeckTopY - 0.24, 8.2);
  balconyDeck.receiveShadow = true;
  rootGroup.add(balconyDeck);

  // Second balcony step (spans z in [6.80, 11.20], matching getFloorElevationAt z > 6.8 so Row 2 chairs sit fully grounded)
  const balconyRearRiserGeo = new THREE.BoxGeometry(ROOM_W - 0.4, 0.34, 4.4);
  const balconyRearRiser = new THREE.Mesh(balconyRearRiserGeo, carpetMat);
  balconyRearRiser.position.set(0, ROOM_DIMS.balconyDeckTopY + 0.17, 9.0);
  balconyRearRiser.receiveShadow = true;
  rootGroup.add(balconyRearRiser);

  const projectorPlinthGeo = new THREE.BoxGeometry(2.6, 0.34, 2.2);
  const projectorPlinth = new THREE.Mesh(projectorPlinthGeo, darkWoodMat);
  projectorPlinth.position.set(0, ROOM_DIMS.balconyDeckTopY + 0.51, 9.45);
  projectorPlinth.receiveShadow = true;
  rootGroup.add(projectorPlinth);

  const balconyRailWoodGeo = new THREE.BoxGeometry(ROOM_W - 0.6, 0.72, 0.22);
  const balconyRailWood = new THREE.Mesh(balconyRailWoodGeo, darkWoodMat);
  balconyRailWood.position.set(0, 4.42, 5.08);
  rootGroup.add(balconyRailWood);

  const balconyRailGoldGeo = new THREE.BoxGeometry(ROOM_W - 0.5, 0.09, 0.28);
  const balconyRailGold = new THREE.Mesh(balconyRailGoldGeo, goldTrimMat);
  balconyRailGold.position.set(0, 4.82, 5.08);
  rootGroup.add(balconyRailGold);
  disposables.push(balconyDeckGeo, balconyRearRiserGeo, projectorPlinthGeo, balconyRailWoodGeo, balconyRailGoldGeo);

  // Auditorium Walls & Ceiling
  const sideWallGeo = new THREE.PlaneGeometry(ROOM_D, ROOM_H);
  const leftWall = new THREE.Mesh(sideWallGeo, wallMat);
  leftWall.rotation.y = Math.PI * 0.5;
  leftWall.position.set(-ROOM_W * 0.5, ROOM_H * 0.5, 0.6);
  rootGroup.add(leftWall);

  const rightWall = new THREE.Mesh(sideWallGeo, wallMat);
  rightWall.rotation.y = -Math.PI * 0.5;
  rightWall.position.set(ROOM_W * 0.5, ROOM_H * 0.5, 0.6);
  rootGroup.add(rightWall);

  const endWallGeo = new THREE.PlaneGeometry(ROOM_W, ROOM_H);
  const frontWall = new THREE.Mesh(endWallGeo, wallMat);
  frontWall.position.set(0, ROOM_H * 0.5, -10.35);
  rootGroup.add(frontWall);

  const backWall = new THREE.Mesh(endWallGeo, wallMat);
  backWall.rotation.y = Math.PI;
  backWall.position.set(0, ROOM_H * 0.5, 11.4);
  rootGroup.add(backWall);

  const ceilingGeo = new THREE.PlaneGeometry(ROOM_W, ROOM_D);
  const ceiling = new THREE.Mesh(ceilingGeo, ceilingMat);
  ceiling.rotation.x = Math.PI * 0.5;
  ceiling.position.set(0, ROOM_H, 0.6);
  rootGroup.add(ceiling);
  disposables.push(sideWallGeo, endWallGeo, ceilingGeo);

  // Instanced Coffered Ceiling Beams & Gold Trim (2 draw calls instead of 12!)
  const beamZs = [-7.5, -4.2, -0.9, 2.4, 5.7, 9.0];
  const beamGeo = new THREE.BoxGeometry(ROOM_W, 0.32, 0.36);
  const beamGoldGeo = new THREE.BoxGeometry(ROOM_W - 0.4, 0.06, 0.4);
  const beamInst = new THREE.InstancedMesh(beamGeo, darkWoodMat, beamZs.length);
  const beamGoldInst = new THREE.InstancedMesh(beamGoldGeo, goldTrimMat, beamZs.length);
  beamZs.forEach((z, idx) => {
    dummy.position.set(0, ROOM_H - 0.16, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    beamInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(0, ROOM_H - 0.33, z);
    dummy.updateMatrix();
    beamGoldInst.setMatrixAt(idx, dummy.matrix);
  });
  beamInst.instanceMatrix.needsUpdate = true;
  beamGoldInst.instanceMatrix.needsUpdate = true;
  rootGroup.add(beamInst, beamGoldInst);
  disposables.push(beamGeo, beamGoldGeo);

  // Starlight Ceiling Dome Twinkle Points
  const starCount = 160;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    starPos[i * 3] = (Math.random() - 0.5) * (ROOM_W - 2.2);
    starPos[i * 3 + 1] = ROOM_H - 0.08;
    starPos[i * 3 + 2] = -8.2 + Math.random() * 17.5;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xffe9b0,
    size: 0.11,
    transparent: true,
    opacity: 0.55,
    depthWrite: false
  });
  const starCeiling = new THREE.Points(starGeo, starMat);
  rootGroup.add(starCeiling);
  disposables.push(starGeo, starMat);

  // Illuminated EXIT Signs (2 instanced planes -> 1 draw call)
  const exitGeo = new THREE.PlaneGeometry(0.76, 0.34);
  const exitInst = new THREE.InstancedMesh(exitGeo, exitMat, 2);
  [-1, 1].forEach((side, idx) => {
    dummy.position.set(side * (ROOM_W * 0.5 - 0.08), 3.15, -7.85);
    dummy.rotation.set(0, -side * Math.PI * 0.5, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    exitInst.setMatrixAt(idx, dummy.matrix);
  });
  exitInst.instanceMatrix.needsUpdate = true;
  rootGroup.add(exitInst);
  disposables.push(exitGeo);

  // Rear Projection Booth Window
  const boothFrameGeo = new THREE.BoxGeometry(2.4, 0.95, 0.25);
  const boothWindowFrame = new THREE.Mesh(boothFrameGeo, goldTrimMat);
  boothWindowFrame.position.set(0, 7.15, 11.24);
  rootGroup.add(boothWindowFrame);

  const boothGlassGeo = new THREE.PlaneGeometry(2.1, 0.68);
  const boothGlass = new THREE.Mesh(boothGlassGeo, boothGlassMat);
  boothGlass.rotation.y = Math.PI;
  boothGlass.position.set(0, 7.15, 11.1);
  rootGroup.add(boothGlass);
  disposables.push(boothFrameGeo, boothGlassGeo);

  function update(elapsed, houseLightsCurrent, prefersReducedMotion) {
    if (!prefersReducedMotion) {
      starMat.opacity = 0.35 + 0.25 * (1 - houseLightsCurrent) + Math.sin(elapsed * 1.4) * 0.08;
    }
  }

  function dispose() {
    for (const d of disposables) {
      try { if (d && typeof d.dispose === 'function') d.dispose(); } catch (_) {}
    }
  }

  rootGroup.userData.controller = {
    update,
    dispose,
    getFloorElevationAt,
    getSeatLayout,
    getArchitecturalAnchors
  };

  return rootGroup;
}
