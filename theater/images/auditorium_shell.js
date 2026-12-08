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
 * Tier-optimized for mobile, tablet, and desktop (Lambert materials + compact textures + frozen
 * static matrices on mobile; full PBR + shadow receiving on tablet/desktop).
 */

import * as THREE from 'three';

export const metadata = {
  id: 'auditorium_shell',
  name: 'Grand Cinema Auditorium Structural Shell',
  category: 'structural_shell',
  version: '2.1.0'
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

export function getArchitecturalAnchors() {
  const halfW = ROOM_DIMS.width * 0.5;
  const pilasters = [];
  const sconces = [];

  for (let z = -6.2; z <= 8.2; z += 3.6) {
    for (const side of [-1, 1]) {
      pilasters.push({
        x: side * (halfW - 0.24),
        y: 0.0,
        z,
        yaw: side === -1 ? Math.PI * 0.5 : -Math.PI * 0.5
      });
      sconces.push({
        x: side * (halfW - 0.52),
        y: 4.25,
        z,
        yaw: side === -1 ? Math.PI * 0.5 : -Math.PI * 0.5,
        side
      });
    }
  }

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

  const speakers = [
    { x: -7.15, y: ROOM_DIMS.stageDeckTopY, z: -7.35, yaw: 0.26 },
    { x: 7.15, y: ROOM_DIMS.stageDeckTopY, z: -7.35, yaw: -0.26 },
    { x: -8.25, y: 0.0, z: -4.95, yaw: 0.42 },
    { x: 8.25, y: 0.0, z: -4.95, yaw: -0.42 }
  ];

  const projector = {
    x: 0.0,
    y: ROOM_DIMS.balconyDeckTopY + 0.68,
    z: 9.45,
    yaw: Math.PI
  };

  return { pilasters, sconces, stanchions, speakers, projector };
}

function createCinemaCarpetTexture(size = 256, maxAnisotropy = 1) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const scale = size / 256;
  ctx.save();
  ctx.scale(scale, scale);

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
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(7, 9);
  tex.anisotropy = Math.max(1, maxAnisotropy);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createAcousticWallTexture(size = 256, maxAnisotropy = 1) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const scale = size / 256;
  ctx.save();
  ctx.scale(scale, scale);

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
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
  tex.anisotropy = Math.max(1, maxAnisotropy);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createExitSignTexture() {
  const c = document.createElement('canvas');
  c.width = 192;
  c.height = 84;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0c1b12';
  ctx.fillRect(0, 0, 192, 84);
  ctx.strokeStyle = '#1f5a38';
  ctx.lineWidth = 4;
  ctx.strokeRect(3, 3, 186, 78);
  ctx.fillStyle = '#34d399';
  ctx.font = '800 44px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EXIT', 96, 44);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function freezeStatic(obj) {
  obj.updateMatrix();
  obj.matrixAutoUpdate = false;
  return obj;
}

export function createAuditoriumShell(options = {}) {
  const qp = options.qualityProfile || {};
  const isMobile = qp.tier === 'mobile' || qp.materialMode === 'lambert';
  const enableShadows = qp.enableShadows !== undefined ? Boolean(qp.enableShadows) : !isMobile;
  const texSize = isMobile ? 128 : 256;
  const maxAniso = qp.maxAnisotropy || (isMobile ? 1 : 2);

  const rootGroup = new THREE.Group();
  rootGroup.name = 'AuditoriumShellBase';
  const disposables = [];
  const dummy = new THREE.Object3D();

  const { width: ROOM_W, height: ROOM_H, depth: ROOM_D, rowCount: ROW_COUNT, rowStartZ: ROW_START_Z, rowStepZ: ROW_STEP_Z, rowRiseY: ROW_RISE_Y } = ROOM_DIMS;

  const makeSurfaceMat = (params) => {
    if (isMobile) {
      const { roughness, metalness, ...rest } = params;
      return new THREE.MeshLambertMaterial(rest);
    }
    return new THREE.MeshStandardMaterial(params);
  };

  const carpetTex = createCinemaCarpetTexture(texSize, maxAniso);
  const wallTex = createAcousticWallTexture(texSize, maxAniso);
  const exitTex = createExitSignTexture();

  const darkWoodMat = makeSurfaceMat({ color: 0x3b1f1a, roughness: 0.48, metalness: 0.14 });
  const goldTrimMat = makeSurfaceMat({ color: 0xd9a83c, roughness: 0.28, metalness: 0.82 });
  const carpetMat = makeSurfaceMat({ map: carpetTex, roughness: 0.92, metalness: 0.02 });
  const runnerMat = makeSurfaceMat({ color: 0x620c1a, roughness: 0.90, metalness: 0.02 });
  const wallMat = makeSurfaceMat({ map: wallTex, roughness: 0.88, metalness: 0.05 });
  const ceilingMat = makeSurfaceMat({ color: 0x110a16, roughness: 0.90, metalness: 0.06 });
  const footlightMat = new THREE.MeshBasicMaterial({ color: 0xffd27d });
  const stepStripMat = new THREE.MeshBasicMaterial({ color: 0xffb84d });
  const exitMat = new THREE.MeshBasicMaterial({ map: exitTex });
  const boothGlassMat = new THREE.MeshBasicMaterial({ color: 0xffe9c2 });

  disposables.push(
    carpetTex, wallTex, exitTex,
    darkWoodMat, goldTrimMat, carpetMat, runnerMat, wallMat, ceilingMat,
    footlightMat, stepStripMat, exitMat, boothGlassMat
  );

  // Stage Deck Apron
  const stageDeckGeo = new THREE.BoxGeometry(15.6, ROOM_DIMS.stageDeckTopY, 3.8);
  const stageDeck = new THREE.Mesh(stageDeckGeo, darkWoodMat);
  stageDeck.position.set(0, ROOM_DIMS.stageDeckTopY * 0.5, -8.35);
  stageDeck.receiveShadow = enableShadows;
  stageDeck.castShadow = false;
  rootGroup.add(freezeStatic(stageDeck));

  const stageLipGeo = new THREE.BoxGeometry(15.66, 0.09, 0.12);
  const stageLipGold = new THREE.Mesh(stageLipGeo, goldTrimMat);
  stageLipGold.position.set(0, 1.02, -6.44);
  rootGroup.add(freezeStatic(stageLipGold));
  disposables.push(stageDeckGeo, stageLipGeo);

  // Instanced Stage Footlights (2 draw calls)
  const hoodGeo = new THREE.CylinderGeometry(0.1, 0.13, 0.18, isMobile ? 6 : 10, 1, false, 0, Math.PI);
  const bulbGeo = new THREE.SphereGeometry(0.055, isMobile ? 6 : 8, isMobile ? 4 : 8);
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
  footHoodInst.computeBoundingSphere();
  footBulbInst.computeBoundingSphere();
  rootGroup.add(freezeStatic(footHoodInst), freezeStatic(footBulbInst));
  disposables.push(hoodGeo, bulbGeo);

  // Front Floor & Center Crimson Runner
  const frontFloorEndZ = ROW_START_Z + 0.18 - (ROW_STEP_Z + 0.06) * 0.5;
  const frontFloorStartZ = -10.1;
  const frontFloorLen = frontFloorEndZ - frontFloorStartZ;
  const frontFloorMidZ = (frontFloorStartZ + frontFloorEndZ) * 0.5;

  const frontFloorGeo = new THREE.PlaneGeometry(ROOM_W, frontFloorLen);
  const frontFloor = new THREE.Mesh(frontFloorGeo, carpetMat);
  frontFloor.rotation.x = -Math.PI * 0.5;
  frontFloor.position.set(0, 0.0, frontFloorMidZ);
  frontFloor.receiveShadow = enableShadows;
  rootGroup.add(freezeStatic(frontFloor));

  const centerRunnerGeo = new THREE.PlaneGeometry(2.1, frontFloorLen);
  const centerRunner = new THREE.Mesh(centerRunnerGeo, runnerMat);
  centerRunner.rotation.x = -Math.PI * 0.5;
  centerRunner.position.set(0, 0.012, frontFloorMidZ);
  centerRunner.receiveShadow = enableShadows;
  rootGroup.add(freezeStatic(centerRunner));
  disposables.push(frontFloorGeo, centerRunnerGeo);

  // Instanced Stepped Stadium Risers + Instanced Aisle Runners & LED Edge Strips
  const unitRiserGeo = new THREE.BoxGeometry(ROOM_W - 0.2, 1.0, ROW_STEP_Z + 0.06);
  const riserInst = new THREE.InstancedMesh(unitRiserGeo, carpetMat, ROW_COUNT);
  riserInst.receiveShadow = enableShadows;
  riserInst.castShadow = false;

  const aisleSegGeo = new THREE.PlaneGeometry(1.9, ROW_STEP_Z);
  const aisleInst = new THREE.InstancedMesh(aisleSegGeo, runnerMat, ROW_COUNT);
  aisleInst.receiveShadow = enableShadows;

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
  riserInst.computeBoundingSphere();
  aisleInst.computeBoundingSphere();
  stripInst.computeBoundingSphere();
  rootGroup.add(freezeStatic(riserInst), freezeStatic(aisleInst), freezeStatic(stripInst));
  disposables.push(unitRiserGeo, aisleSegGeo, stripGeo);

  // VIP Balcony Deck, Upper Projection Platform & Balustrade
  const balconyDeckGeo = new THREE.BoxGeometry(ROOM_W - 0.2, 0.48, 6.4);
  const balconyDeck = new THREE.Mesh(balconyDeckGeo, darkWoodMat);
  balconyDeck.position.set(0, ROOM_DIMS.balconyDeckTopY - 0.24, 8.2);
  balconyDeck.receiveShadow = enableShadows;
  rootGroup.add(freezeStatic(balconyDeck));

  const balconyRearRiserGeo = new THREE.BoxGeometry(ROOM_W - 0.4, 0.34, 4.4);
  const balconyRearRiser = new THREE.Mesh(balconyRearRiserGeo, carpetMat);
  balconyRearRiser.position.set(0, ROOM_DIMS.balconyDeckTopY + 0.17, 9.0);
  balconyRearRiser.receiveShadow = enableShadows;
  rootGroup.add(freezeStatic(balconyRearRiser));

  const projectorPlinthGeo = new THREE.BoxGeometry(2.6, 0.34, 2.2);
  const projectorPlinth = new THREE.Mesh(projectorPlinthGeo, darkWoodMat);
  projectorPlinth.position.set(0, ROOM_DIMS.balconyDeckTopY + 0.51, 9.45);
  projectorPlinth.receiveShadow = enableShadows;
  rootGroup.add(freezeStatic(projectorPlinth));

  const balconyRailWoodGeo = new THREE.BoxGeometry(ROOM_W - 0.6, 0.72, 0.22);
  const balconyRailWood = new THREE.Mesh(balconyRailWoodGeo, darkWoodMat);
  balconyRailWood.position.set(0, 4.42, 5.08);
  rootGroup.add(freezeStatic(balconyRailWood));

  const balconyRailGoldGeo = new THREE.BoxGeometry(ROOM_W - 0.5, 0.09, 0.28);
  const balconyRailGold = new THREE.Mesh(balconyRailGoldGeo, goldTrimMat);
  balconyRailGold.position.set(0, 4.82, 5.08);
  rootGroup.add(freezeStatic(balconyRailGold));
  disposables.push(balconyDeckGeo, balconyRearRiserGeo, projectorPlinthGeo, balconyRailWoodGeo, balconyRailGoldGeo);

  // Auditorium Walls & Ceiling
  const sideWallGeo = new THREE.PlaneGeometry(ROOM_D, ROOM_H);
  const leftWall = new THREE.Mesh(sideWallGeo, wallMat);
  leftWall.rotation.y = Math.PI * 0.5;
  leftWall.position.set(-ROOM_W * 0.5, ROOM_H * 0.5, 0.6);
  rootGroup.add(freezeStatic(leftWall));

  const rightWall = new THREE.Mesh(sideWallGeo, wallMat);
  rightWall.rotation.y = -Math.PI * 0.5;
  rightWall.position.set(ROOM_W * 0.5, ROOM_H * 0.5, 0.6);
  rootGroup.add(freezeStatic(rightWall));

  const endWallGeo = new THREE.PlaneGeometry(ROOM_W, ROOM_H);
  const frontWall = new THREE.Mesh(endWallGeo, wallMat);
  frontWall.position.set(0, ROOM_H * 0.5, -10.35);
  rootGroup.add(freezeStatic(frontWall));

  const backWall = new THREE.Mesh(endWallGeo, wallMat);
  backWall.rotation.y = Math.PI;
  backWall.position.set(0, ROOM_H * 0.5, 11.4);
  rootGroup.add(freezeStatic(backWall));

  const ceilingGeo = new THREE.PlaneGeometry(ROOM_W, ROOM_D);
  const ceiling = new THREE.Mesh(ceilingGeo, ceilingMat);
  ceiling.rotation.x = Math.PI * 0.5;
  ceiling.position.set(0, ROOM_H, 0.6);
  rootGroup.add(freezeStatic(ceiling));
  disposables.push(sideWallGeo, endWallGeo, ceilingGeo);

  // Instanced Coffered Ceiling Beams & Gold Trim (2 draw calls)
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
  beamInst.computeBoundingSphere();
  beamGoldInst.computeBoundingSphere();
  rootGroup.add(freezeStatic(beamInst), freezeStatic(beamGoldInst));
  disposables.push(beamGeo, beamGoldGeo);

  // Starlight Ceiling Dome Twinkle Points (scaled by tier)
  const starCount = isMobile ? 64 : qp.tier === 'tablet' ? 110 : 160;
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
    size: isMobile ? 0.13 : 0.11,
    transparent: true,
    opacity: 0.55,
    depthWrite: false
  });
  const starCeiling = new THREE.Points(starGeo, starMat);
  rootGroup.add(freezeStatic(starCeiling));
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
  exitInst.computeBoundingSphere();
  rootGroup.add(freezeStatic(exitInst));
  disposables.push(exitGeo);

  // Rear Projection Booth Window
  const boothFrameGeo = new THREE.BoxGeometry(2.4, 0.95, 0.25);
  const boothWindowFrame = new THREE.Mesh(boothFrameGeo, goldTrimMat);
  boothWindowFrame.position.set(0, 7.15, 11.24);
  rootGroup.add(freezeStatic(boothWindowFrame));

  const boothGlassGeo = new THREE.PlaneGeometry(2.1, 0.68);
  const boothGlass = new THREE.Mesh(boothGlassGeo, boothGlassMat);
  boothGlass.rotation.y = Math.PI;
  boothGlass.position.set(0, 7.15, 11.1);
  rootGroup.add(freezeStatic(boothGlass));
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
