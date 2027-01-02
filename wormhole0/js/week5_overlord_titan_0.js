/**
 * Wormhole XR — Week 5 Prompt f (Sleek Machined Procedural Model from Approved GLB):
 * Stage 5 Final Boss Complete Rework — SINGULARITY OVERLORD TITAN (34m, 4-Phase Centerpiece).
 * Modeled directly on approved `singularity_overlord_titan_model_desktop_1.glb`:
 *  - Obsidian-titanium beveled dreadnought core with recessed circular crimson-gold singularity heart
 *  - Twin flank heavy plasma-coil cannon nacelles with glowing crimson energy conduits
 *  - Massive unfurling 34-meter razor-tipped twin lance wings with programmatic ON/OFF
 *    continuous-fire crimson lance surface decals (decal skill compliant)
 *  - Phase 1: 4 armored Gravity Anchor pylons with pulsing crimson gravity-tether beams
 *  - Phase 2: Wings unfurl to 34m + continuous-fire crimson lance decals + 2 Royal Guard escorts
 *  - Phase 3: Outer beveled armor plates shear away + -20 deg backward hull tilt exposing central heart
 *             + parryable gravitational torpedoes (reflectable with Q-key Aegis Shield Pulse)
 *  - Phase 4: Climactic overdrive finisher shattering the Titan into tumbling illuminated hull slabs
 *             pulled straight into the blood-red singularity
 *
 * Strictly honors gameplay rules:
 *  - Positioned within <= 10,000 km weapon range (22.6 units <= 23.81 units)
 *  - Locks wormhole approach until the Titan is destroyed (replaces Stage 5's 16 old Overlord clones)
 *
 * Calm Chess Games / Wormhole XR (C) 2026
 */

import * as THREE from 'three';
import { normalizeToSceneScale } from './scene_scale_helper_0.js';

const TITAN_DIST = 22.6; // <= 23.81 units (10,000 km)
const PHASE3_TILT_RAD = -(20 * Math.PI) / 180; // -20 degrees backward hull tilt

/* ---------------------------------------------------------------- shared PBR & geometry helpers */

let titanBumpTex = null;
function getTitanBumpTexture() {
  if (titanBumpTex || typeof document === 'undefined') return titanBumpTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#242424';
  ctx.lineWidth = 3;
  for (let i = 32; i < 256; i += 64) {
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(256, i); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 256); ctx.stroke();
  }
  ctx.strokeStyle = '#b4b4b4';
  ctx.lineWidth = 1;
  for (let i = 36; i < 256; i += 64) {
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(256, i); ctx.stroke();
  }
  titanBumpTex = new THREE.CanvasTexture(c);
  titanBumpTex.wrapS = THREE.RepeatWrapping;
  titanBumpTex.wrapT = THREE.RepeatWrapping;
  titanBumpTex.repeat.set(3, 3);
  return titanBumpTex;
}

let lanceDecalTex = null;
function getCrimsonLanceDecalTexture() {
  if (lanceDecalTex || typeof document === 'undefined') return lanceDecalTex;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 128);
  const grad = ctx.createLinearGradient(0, 64, 512, 64);
  grad.addColorStop(0.0, 'rgba(255, 24, 72, 0.0)');
  grad.addColorStop(0.12, 'rgba(255, 36, 86, 0.95)');
  grad.addColorStop(0.55, 'rgba(255, 140, 80, 1.0)');
  grad.addColorStop(0.92, 'rgba(255, 30, 80, 0.95)');
  grad.addColorStop(1.0, 'rgba(255, 24, 72, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 52, 512, 24);
  // Crisp glowing chevron energy ticks along wing surface
  ctx.strokeStyle = 'rgba(255, 225, 200, 0.95)';
  ctx.lineWidth = 5;
  for (let x = 36; x < 480; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x - 16, 26);
    ctx.lineTo(x + 8, 64);
    ctx.lineTo(x - 16, 102);
    ctx.stroke();
  }
  lanceDecalTex = new THREE.CanvasTexture(c);
  lanceDecalTex.wrapS = THREE.RepeatWrapping;
  lanceDecalTex.wrapT = THREE.ClampToEdgeWrapping;
  return lanceDecalTex;
}

function extrudeBevel(pts2D, depth, bevel = 0.20, rotX = 0) {
  const sh = new THREE.Shape();
  sh.moveTo(pts2D[0][0], pts2D[0][1]);
  for (let i = 1; i < pts2D.length; i++) sh.lineTo(pts2D[i][0], pts2D[i][1]);
  sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, {
    depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, steps: 1
  });
  g.translate(0, 0, -depth * 0.5);
  if (rotX) g.rotateX(rotX);
  g.computeVertexNormals();
  return g;
}

function latheZ(rzPairs, segs = 20) {
  const pts = rzPairs.map(([r, z]) => new THREE.Vector2(Math.max(0.01, r), z));
  const g = new THREE.LatheGeometry(pts, segs);
  g.rotateX(Math.PI * 0.5);
  g.computeVertexNormals();
  return g;
}

function makeTitanMaterials() {
  const bump = getTitanBumpTexture();
  return {
    obsidian: new THREE.MeshStandardMaterial({ color: 0x1a1d26, metalness: 0.90, roughness: 0.28, bumpMap: bump, bumpScale: 0.045 }),
    armor: new THREE.MeshStandardMaterial({ color: 0x2b303f, metalness: 0.86, roughness: 0.30, bumpMap: bump, bumpScale: 0.035 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x0e1017, metalness: 0.94, roughness: 0.24 }),
    crimson: new THREE.MeshStandardMaterial({ color: 0xff1e4d, emissive: 0xff143c, emissiveIntensity: 2.3, metalness: 0.2, roughness: 0.2 }),
    goldHeart: new THREE.MeshStandardMaterial({ color: 0xffb326, emissive: 0xff6200, emissiveIntensity: 2.8, metalness: 0.15, roughness: 0.18 }),
    conduit: new THREE.MeshStandardMaterial({ color: 0xd91c48, emissive: 0xaa0c30, emissiveIntensity: 1.6, metalness: 0.45, roughness: 0.26 }),
    lanceDecal: new THREE.MeshBasicMaterial({
      map: getCrimsonLanceDecalTexture(),
      color: 0xff2b58,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    })
  };
}

/* ---------------------------------------------------------------- Titan 3D Mesh Builder */

export function buildOverlordTitanMesh(M = makeTitanMaterials()) {
  const root = new THREE.Group();
  root.name = 'Boss_singularity_overlord_titan';

  const pivot = new THREE.Group();
  root.add(pivot);

  // 1. Central Heavy Beveled Obsidian Chassis (modeled on singularity_overlord_titan_model_desktop_1.glb)
  const coreChassis = new THREE.Mesh(
    extrudeBevel([
      [-7.2,  3.0], [-4.2,  3.8], [ 4.2,  3.8], [ 7.2,  3.0],
      [ 8.2,  0.4], [ 6.8, -2.8], [ 3.2, -3.4], [-3.2, -3.4], [-6.8, -2.8], [-8.2, 0.4]
    ], 5.6, 0.35, 0),
    M.obsidian
  );
  pivot.add(coreChassis);

  // Upper beveled reactor deck & glowing crimson power conduits
  const dorsalDeck = new THREE.Mesh(
    extrudeBevel([
      [-5.2, 1.4], [5.2, 1.4], [6.0, -1.6], [-6.0, -1.6]
    ], 4.4, 0.24, -Math.PI * 0.5),
    M.armor
  );
  dorsalDeck.position.set(0, 3.65, -0.4);
  pivot.add(dorsalDeck);

  // 2. Massive Recessed Circular Singularity Aperture & Exposed Glowing Central Heart
  const apertureRing = new THREE.Mesh(new THREE.TorusGeometry(3.15, 0.68, 12, 32), M.armor);
  apertureRing.position.set(0, 0.15, 3.05);
  const innerRim = new THREE.Mesh(new THREE.TorusGeometry(2.42, 0.24, 10, 32), M.crimson);
  innerRim.position.set(0, 0.15, 3.32);
  const heartMat = M.goldHeart.clone();
  const heartCore = new THREE.Mesh(new THREE.IcosahedronGeometry(1.78, 2), heartMat);
  heartCore.position.set(0, 0.15, 2.75);
  const heartHalo = new THREE.Mesh(
    new THREE.TorusGeometry(2.02, 0.14, 10, 32),
    new THREE.MeshBasicMaterial({ color: 0xff3355, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending })
  );
  heartHalo.position.set(0, 0.15, 3.10);
  pivot.add(apertureRing, innerRim, heartCore, heartHalo);

  // 3. Twin Heavy Flank Plasma-Coil Cannon Nacelles (left & right shoulder pods)
  const podGeo = latheZ([[1.25, -3.2], [1.62, -2.4], [1.62, 2.2], [1.18, 3.0]], 16);
  const coilGeo = new THREE.TorusGeometry(1.66, 0.15, 8, 20);
  const barrelGeo = latheZ([[0.32, -0.4], [0.24, 3.4], [0.16, 3.9]], 10);
  const pipeGeo = new THREE.CylinderGeometry(0.28, 0.28, 4.6, 10);
  for (const s of [-1, 1]) {
    const pod = new THREE.Mesh(podGeo, M.armor);
    pod.position.set(s * 9.2, -0.1, 1.4);
    pivot.add(pod);
    for (const cz of [-1.2, 0.0, 1.2]) {
      const coil = new THREE.Mesh(coilGeo, M.crimson);
      coil.position.set(s * 9.2, -0.1, 1.4 + cz);
      pivot.add(coil);
    }
    const b1 = new THREE.Mesh(barrelGeo, M.dark);
    b1.position.set(s * 9.6, 0.45, 4.2);
    const b2 = new THREE.Mesh(barrelGeo, M.dark);
    b2.position.set(s * 8.8, -0.55, 4.2);
    const pipe = new THREE.Mesh(pipeGeo, M.conduit);
    pipe.rotation.z = Math.PI * 0.5;
    pipe.position.set(s * 5.8, 1.45, 2.0);
    pivot.add(b1, b2, pipe);
  }

  // 4. Massive Twin Unfurling 34-Meter Lance Wings + Programmatic ON/OFF Continuous-Fire Crimson Lance Decals
  const wingShapePts = [
    [0.0,  2.2], [6.8,  2.6], [13.5, 4.2], [16.8, 5.4],
    [13.0, 1.4], [7.2, -1.2], [0.0, -1.8]
  ];
  const wingGeo = extrudeBevel(wingShapePts, 0.58, 0.14, 0);
  const upperFinPts = [
    [0.0, 1.4], [8.5, 5.8], [11.2, 6.8], [6.4, 2.2], [0.0, 0.0]
  ];
  const upperFinGeo = extrudeBevel(upperFinPts, 0.36, 0.08, 0);

  const wings = [];
  const fireDecals = [];
  for (const s of [-1, 1]) {
    const hinge = new THREE.Group();
    hinge.position.set(s * 5.4, 1.35, -1.2);
    // Start tucked inward during Phase 1; unfurl wide in Phase 2 to full 34m wingspan!
    hinge.rotation.y = s * 0.82;
    hinge.rotation.z = -s * 0.48;

    const mainWing = new THREE.Mesh(wingGeo, M.obsidian);
    const upperFin = new THREE.Mesh(upperFinGeo, M.armor);
    upperFin.position.set(0, 1.2, -0.65);

    // Crimson glowing wing edge blade accent
    const edgeStrip = new THREE.Mesh(
      new THREE.BoxGeometry(15.2, 0.22, 0.16),
      M.crimson
    );
    edgeStrip.position.set(8.4, 3.6, 0.38);
    edgeStrip.rotation.z = 0.20;

    // Continuous-Fire Crimson Lance Surface Decal (programmatic ON/OFF!)
    const decalMat = M.lanceDecal.clone();
    const decalPlane = new THREE.Mesh(new THREE.PlaneGeometry(14.8, 2.15), decalMat);
    decalPlane.position.set(8.0, 2.15, 0.52);
    decalPlane.rotation.z = 0.18;
    decalPlane.visible = false;

    const muzzleRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.12, 8, 24),
      decalMat
    );
    muzzleRing.position.set(14.6, 4.45, 0.55);
    muzzleRing.visible = false;

    const wingInner = new THREE.Group();
    wingInner.add(mainWing, upperFin, edgeStrip, decalPlane, muzzleRing);
    if (s < 0) wingInner.scale.x = -1;
    hinge.add(wingInner);
    pivot.add(hinge);
    wings.push({ side: s, hinge });
    fireDecals.push({ plane: decalPlane, ring: muzzleRing, mat: decalMat });
  }

  // 5. Phase 3 Shear-Away Outer Beveled Armor Plates (covering the central heart until Phase 3!)
  const armorPlates = [];
  const plateGeo = extrudeBevel([
    [-2.4, 1.7], [2.4, 1.7], [2.9, 0.0], [2.2, -1.7], [-2.2, -1.7], [-2.9, 0.0]
  ], 0.42, 0.10, 0);
  const plateSpecs = [
    { pos: [-2.1,  1.65, 3.85], vel: [-7.5,  5.2, 4.2], rot: [ 1.8, -2.4,  1.6] },
    { pos: [ 2.1,  1.65, 3.85], vel: [ 7.5,  5.2, 4.2], rot: [ 1.8,  2.4, -1.6] },
    { pos: [-2.1, -1.35, 3.85], vel: [-7.8, -4.8, 3.8], rot: [-1.9, -2.2, -1.5] },
    { pos: [ 2.1, -1.35, 3.85], vel: [ 7.8, -4.8, 3.8], rot: [-1.9,  2.2,  1.5] },
    { pos: [ 0.0,  3.55, 2.45], vel: [ 0.6,  8.2, 3.5], rot: [-2.6,  0.9,  1.4] },
    { pos: [ 0.0, -3.15, 2.45], vel: [-0.6, -7.8, 3.5], rot: [ 2.6, -0.9, -1.4] }
  ];
  for (const sp of plateSpecs) {
    const pm = new THREE.Mesh(plateGeo, M.armor);
    pm.position.set(sp.pos[0], sp.pos[1], sp.pos[2]);
    // Crimson trim bar on each shearable plate
    const trim = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.18, 0.12), M.crimson);
    trim.position.z = 0.28;
    pm.add(trim);
    pivot.add(pm);
    armorPlates.push({
      mesh: pm,
      basePos: pm.position.clone(),
      vel: new THREE.Vector3(...sp.vel),
      rotVel: new THREE.Vector3(...sp.rot),
      sheared: false
    });
  }

  // 6. Phase 1: 4 Armored Gravity Anchor Pylons tethered to the Titan with crackling crimson beams
  const pylons = [];
  const pylonGeo = latheZ([
    [0.08, -2.4], [0.92, -1.6], [1.18, 0.0], [0.92, 1.6], [0.08, 2.4]
  ], 8);
  const pylonCoords = [
    [-11.8,  5.6, 2.2, 'NW GRAVITY ANCHOR'],
    [ 11.8,  5.6, 2.2, 'NE GRAVITY ANCHOR'],
    [-11.8, -5.0, 2.2, 'SW GRAVITY ANCHOR'],
    [ 11.8, -5.0, 2.2, 'SE GRAVITY ANCHOR']
  ];
  for (const [px, py, pz, label] of pylonCoords) {
    const pg = new THREE.Group();
    pg.position.set(px, py, pz);
    const body = new THREE.Mesh(pylonGeo, M.armor);
    body.rotation.x = Math.PI * 0.5;
    const coreMat = M.goldHeart.clone();
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 1), coreMat);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.38, 0.14, 8, 20), M.crimson);
    pg.add(body, core, ring);
    root.add(pg);

    // Glowing crimson gravity-tether beam from pylon to Titan core
    const pVec = new THREE.Vector3(px, py, pz);
    const len = pVec.length();
    const tetherMat = new THREE.MeshBasicMaterial({
      color: 0xff1e4d, transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending
    });
    const tether = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, len, 8), tetherMat);
    tether.position.copy(pVec).multiplyScalar(0.5);
    tether.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), pVec.clone().normalize());
    root.add(tether);

    pylons.push({
      label, group: pg, core, coreMat, ring, tether, tetherMat,
      hp: 4, maxHp: 4, alive: true, flash: 0
    });
  }

  // 7. Dedicated Blood-Red Rim PointLights (lightweight, zero WebGL SpotLight overflow)
  const lights = [];
  for (const [lx, ly, lz, col, inten] of [
    [-16, 7, -8, 0xff1940, 4.2],
    [ 16, 7, -8, 0xff1940, 4.2],
    [  0, -9, -6, 0xff5500, 3.4],
    [  0, 5, 14, 0xffd2dc, 1.8]
  ]) {
    const L = new THREE.PointLight(col, inten, 64, 1.45);
    L.position.set(lx, ly, lz);
    root.add(L);
    lights.push(L);
  }

  // Cohesive Box3 scene & device scale normalization for all platforms (desktop, mobile, vr, arcore)
  const scaleInfo = normalizeToSceneScale(root, 21.5, {
    fineTune: 1.0,
    groundToZero: false,
    applyDeviceScale: true
  });
  root.userData.sceneScaleInfo = scaleInfo;

  return {
    root, pivot, coreChassis, heartCore, heartMat, heartHalo,
    wings, fireDecals, armorPlates, pylons, lights
  };
}

function buildRoyalGuardMesh(M) {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(
    extrudeBevel([[0, 2.2], [1.2, 0.2], [2.4, -1.6], [0.8, -1.2], [0, -1.8], [-0.8, -1.2], [-2.4, -1.6], [-1.2, 0.2]], 0.42, 0.10, -Math.PI * 0.5),
    M.obsidian
  );
  const trim = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.12, 0.24), M.crimson);
  trim.position.set(0, 0.22, -0.45);
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), M.crimson);
  visor.scale.set(0.9, 0.45, 1.6);
  visor.position.set(0, 0.34, 0.55);
  g.add(hull, trim, visor);
  normalizeToSceneScale(g, 2.25, { fineTune: 1.0, groundToZero: false, applyDeviceScale: true });
  return g;
}

/* ---------------------------------------------------------------- 4-Phase Overlord Titan Controller */

export function createWeek5OverlordTitan(options = {}) {
  const {
    scene,
    camera,
    state,
    getActiveEnemies = () => [],
    getPlayerPosition = () => (state ? state.position : new THREE.Vector3(0, 0, 220)),
    getCurrentStage = () => 1,
    destroyEnemy = null,
    fireEnemyBolt = null,
    onToast = () => {}
  } = options;

  const M = makeTitanMaterials();
  let active = null;
  let demoHpScale = 1.0;
  let spawnedToken = '';
  let hudEl = null;

  function ensureHud() {
    if (hudEl || typeof document === 'undefined') return hudEl;
    hudEl = document.createElement('div');
    hudEl.id = 'w5-overlord-titan-hud';
    hudEl.style.cssText =
      'position:fixed;top:92px;left:50%;transform:translateX(-50%);z-index:138;min-width:560px;max-width:84vw;' +
      'padding:10px 24px 12px;background:rgba(18,2,8,0.84);border:1.5px solid rgba(255,30,77,0.72);border-radius:10px;' +
      'pointer-events:none;display:none;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;' +
      'color:#ffe6ec;text-align:center;box-shadow:0 0 30px rgba(255,20,60,0.40);';
    hudEl.innerHTML =
      '<div id="w5-ot-name" style="font-weight:900;letter-spacing:3.5px;font-size:21px;color:#ff335c">STAGE 5 FINAL BOSS — SINGULARITY OVERLORD TITAN (34M)</div>' +
      '<div id="w5-ot-phase" style="font-size:13px;letter-spacing:2px;margin:3px 0 6px;color:#ffd2a6"></div>' +
      '<div style="height:10px;background:rgba(255,255,255,0.14);border-radius:5px;overflow:hidden">' +
      '<div id="w5-ot-bar" style="height:100%;width:100%;background:linear-gradient(90deg,#ff1e4d,#ff9e2c)"></div></div>' +
      '<div id="w5-ot-meta" style="margin-top:6px;font-size:12.5px;letter-spacing:2px;color:#ff9bb2"></div>';
    document.body.appendChild(hudEl);
    return hudEl;
  }

  function updateHud(t) {
    const h = ensureHud();
    if (!h) return;
    if (!t) { h.style.display = 'none'; return; }
    h.style.display = 'block';
    const phEl = document.getElementById('w5-ot-phase');
    const barEl = document.getElementById('w5-ot-bar');
    const metaEl = document.getElementById('w5-ot-meta');
    let pct = 100;
    let desc = '';
    let meta = '';
    if (t.phase === 1) {
      const aliveP = t.built.pylons.filter(p => p.alive).length;
      const curHp = t.built.pylons.reduce((a, p) => a + (p.alive ? p.hp : 0), 0);
      const maxHp = Math.max(1, t.built.pylons.reduce((a, p) => a + p.maxHp, 0));
      pct = (curHp / maxHp) * 100;
      desc = 'PHASE 1/4 — DESTROY 4 ARMORED GRAVITY ANCHOR PYLONS';
      meta = `ANCHORS REMAINING: ${aliveP}/4 | WINGS: TUCKED | CRIMSON LANCE DECALS: OFF`;
    } else if (t.phase === 2) {
      const aliveG = t.guards.filter(g => g && g.isActive !== false).length;
      pct = (t.phase2Hp / Math.max(1, t.phase2MaxHp)) * 100;
      desc = 'PHASE 2/4 — 34M LANCE WINGS UNFURLED + ROYAL GUARD ESCORTS';
      meta = `ROYAL GUARDS: ${aliveG}/2 | CRIMSON LANCE DECALS: ${t.lanceDecalsOn ? 'ON (FIRING)' : 'OFF (PAUSED)'}`;
    } else if (t.phase === 3) {
      pct = (t.heartHp / Math.max(1, t.heartMaxHp)) * 100;
      desc = 'PHASE 3/4 — ARMOR SHEARED • HULL TILTED -20° • EXPOSED CENTRAL HEART';
      meta = 'GRAVITATIONAL TORPEDOES ACTIVE — PRESS [Q] AEGIS PARRY TO REFLECT BACK!';
    } else {
      pct = Math.max(0, 100 - (t.phase4T / 4.2) * 100);
      desc = 'PHASE 4/4 — OVERDRIVE FINISHER! TITAN SHATTERING INTO BLOOD-RED SINGULARITY!';
      meta = `TUMBLING ILLUMINATED HULL SLABS PULLED INTO EVENT HORIZON (${t.shatterSlabs.length} SLABS)`;
    }
    if (phEl) phEl.textContent = desc;
    if (barEl) barEl.style.width = `${Math.max(0, Math.min(100, pct)).toFixed(1)}%`;
    if (metaEl) metaEl.textContent = meta;
  }

  function burstAt(pos, scale, colorHex) {
    if (typeof window !== 'undefined' && window.week5Explosions && typeof window.week5Explosions.burst === 'function') {
      window.week5Explosions.burst(pos, { scale, colorHex });
    }
  }

  function setCrimsonLanceDecals(t, isOn) {
    t.lanceDecalsOn = !!isOn;
    for (const d of t.built.fireDecals) {
      d.plane.visible = t.lanceDecalsOn;
      d.ring.visible = t.lanceDecalsOn;
    }
  }

  function spawnRoyalGuards(t) {
    const arr = getActiveEnemies();
    const pPos = getPlayerPosition();
    for (const side of [-1, 1]) {
      const mesh = buildRoyalGuardMesh(M);
      const pos = t.anchor.clone().add(new THREE.Vector3(side * 10.5, 2.2, 3.2));
      mesh.position.copy(pos);
      mesh.lookAt(pPos);
      scene.add(mesh);
      const gHp = Math.max(2, Math.round(4 * demoHpScale));
      const guard = {
        mesh, type: 'royal_guard', name: side < 0 ? 'Royal Guard Alpha' : 'Royal Guard Omega',
        isActive: true, currentHits: gHp, maxHits: gHp, currentShieldHits: 0, maxShieldHits: 0,
        hasShield: false, baseScale: 1.0, speed: 0, phase: 'GUARD', isLevel: true,
        weapons: [], weaponDmg: 4, weaponSpeed: 520, weaponColor: '#ff335c',
        combatDir: t.fwd.clone(), spawnPos: pos.clone(),
        _w5Kitbashed: true, _w5StageScaled: true, _w5RoyalGuard: true, _side: side, _angle: side > 0 ? 0 : Math.PI,
        nextShotTime: performance.now() + 1800
      };
      arr.push(guard);
      t.guards.push(guard);
    }
  }

  function triggerPhase4Shatter(t) {
    t.phase = 4;
    t.phase4T = 0;
    setCrimsonLanceDecals(t, false);
    // Clear surviving guards cleanly
    const arr = getActiveEnemies();
    for (const g of t.guards) {
      if (!g) continue;
      g.isActive = false;
      if (g.mesh && g.mesh.parent) g.mesh.parent.remove(g.mesh);
      const gi = arr.indexOf(g);
      if (gi >= 0) arr.splice(gi, 1);
    }
    t.guards.length = 0;

    // Hide intact Titan hull & spawn 26 tumbling illuminated obsidian-and-crimson hull slabs
    // that spiral and get pulled straight into the blood-red singularity behind the Titan!
    const origin = t.enemy.mesh.position.clone();
    const singTarget = origin.clone().addScaledVector(t.fwd, 42);
    t.singularityPos = singTarget;
    t.built.pivot.visible = false;

    const slabGeo = extrudeBevel([[-1.6, 0.9], [1.6, 0.9], [1.9, -0.9], [-1.9, -0.9]], 0.36, 0.08, 0);
    for (let i = 0; i < 26; i++) {
      const slabGroup = new THREE.Group();
      const plate = new THREE.Mesh(slabGeo, i % 3 === 0 ? M.armor : M.obsidian);
      const glow = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.22, 0.44), i % 2 === 0 ? M.crimson : M.goldHeart);
      slabGroup.add(plate, glow);
      const off = new THREE.Vector3(
        (Math.random() - 0.5) * 18,
        (Math.random() - 0.5) * 10,
        (Math.random() - 0.5) * 6
      );
      slabGroup.position.copy(origin).add(off);
      const s = 0.55 + Math.random() * 0.95;
      slabGroup.scale.setScalar(s);
      scene.add(slabGroup);
      t.shatterSlabs.push({
        mesh: slabGroup,
        vel: off.clone().normalize().multiplyScalar(4.5 + Math.random() * 5.0),
        rotVel: new THREE.Vector3((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6)
      });
    }

    // Glowing blood-red singularity vortex core pulling the slabs in
    const vortex = new THREE.Mesh(
      new THREE.TorusGeometry(4.8, 0.55, 14, 48),
      new THREE.MeshBasicMaterial({ color: 0xff143c, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending })
    );
    vortex.position.copy(singTarget);
    vortex.lookAt(getPlayerPosition());
    scene.add(vortex);
    t.vortexMesh = vortex;

    burstAt(origin, 4.2, 0xff1e4d);
    onToast('💥 OVERDRIVE FINISHER! SINGULARITY OVERLORD TITAN SHATTERING INTO THE BLOOD-RED SINGULARITY!', 3600);
  }

  function spawnTitan() {
    if (!scene || !state) return null;
    if (active) despawnTitan();

    // Clear Stage 5's old wave of 16 two-hit Overlord clones immediately
    const arr = getActiveEnemies();
    for (let i = arr.length - 1; i >= 0; i--) {
      const o = arr[i];
      if (!o || o._w5Titan) continue;
      if (o.mesh) o.mesh.position.y = -10000;
      o.isActive = false;
      arr.splice(i, 1);
    }

    const pPos = getPlayerPosition();
    const fwd = new THREE.Vector3(-pPos.x, 0, -pPos.z);
    if (fwd.lengthSq() < 1e-4) fwd.set(0, 0, -1);
    fwd.normalize();
    const anchor = pPos.clone().addScaledVector(fwd, TITAN_DIST);
    anchor.y = pPos.y + 0.6;

    const built = buildOverlordTitanMesh(M);
    built.root.position.copy(anchor);
    built.root.lookAt(pPos);
    scene.add(built.root);

    for (const p of built.pylons) {
      p.maxHp = Math.max(1, Math.round(4 * demoHpScale));
      p.hp = p.maxHp;
      p.alive = true;
    }

    const enemy = {
      mesh: built.root, type: 'singularity_overlord_titan', name: 'SINGULARITY OVERLORD TITAN',
      isActive: true, currentHits: 9999, maxHits: 9999, currentShieldHits: 0, maxShieldHits: 0,
      hasShield: false, baseScale: 1.0, speed: 0, phase: 'TITAN', isLevel: true,
      weapons: [], weaponDmg: 6, weaponSpeed: 480, weaponColor: '#ff1e4d',
      combatDir: fwd.clone(), spawnPos: anchor.clone(),
      _w5Kitbashed: true, _w5StageScaled: true, _w5Boss: true, _w5Titan: true,
      nextShotTime: performance.now() + 999999
    };
    arr.push(enemy);

    const p2Hp = Math.max(3, Math.round(12 * demoHpScale));
    const hHp = Math.max(3, Math.round(12 * demoHpScale));
    active = {
      enemy, built, anchor, fwd,
      phase: 1, t: 0, wingUnfurl: 0, pitch: 0.14,
      lanceDecalsOn: false, lanceTimer: 0,
      phase2Hp: p2Hp, phase2MaxHp: p2Hp,
      heartHp: hHp, heartMaxHp: hHp,
      guards: [], shatterSlabs: [], vortexMesh: null, singularityPos: null,
      phase4T: 0, nextTorpAt: 1.4, nextLanceAt: 1.0, finishBursts: 0
    };

    if (state) {
      state.stageRequiredKills = Math.max(1, (Number(state.stageKills) || 0) + 1);
    }
    onToast('⚠️ STAGE 5 FINAL BOSS: SINGULARITY OVERLORD TITAN (34M) — DESTROY 4 GRAVITY ANCHOR PYLONS!', 3600);
    updateHud(active);
    return enemy;
  }

  function advanceToPhase(t, nextPhase) {
    if (nextPhase === 2) {
      t.phase = 2;
      t.lanceTimer = 0;
      for (const p of t.built.pylons) {
        p.alive = false;
        p.group.visible = false;
        p.tether.visible = false;
      }
      spawnRoyalGuards(t);
      setCrimsonLanceDecals(t, true);
      burstAt(t.enemy.mesh.position.clone(), 2.6, 0xff1e4d);
      onToast('⚡ PHASE 2/4: 34M LANCE WINGS UNFURLED + 2 ROYAL GUARD ESCORTS DEPLOYED!', 3000);
    } else if (nextPhase === 3) {
      t.phase = 3;
      setCrimsonLanceDecals(t, false);
      // Shear away all outer beveled armor plates!
      for (const ap of t.built.armorPlates) ap.sheared = true;
      burstAt(t.enemy.mesh.position.clone(), 3.0, 0xff8c00);
      onToast('🔥 PHASE 3/4: ARMOR SHEARED • HULL TILTED -20° • STRIKE EXPOSED HEART & PARRY [Q] TORPEDOES!', 3400);
    } else if (nextPhase === 4) {
      triggerPhase4Shatter(t);
    }
  }

  function applyHits(t, count) {
    for (let i = 0; i < count; i++) {
      if (t.phase === 1) {
        const live = t.built.pylons.filter(p => p.alive);
        if (!live.length) { advanceToPhase(t, 2); return; }
        const p = live[0];
        p.hp -= 1;
        p.flash = 1.0;
        const wp = p.group.getWorldPosition(new THREE.Vector3());
        burstAt(wp, 0.7, 0xff4d6d);
        if (p.hp <= 0) {
          p.alive = false;
          p.group.visible = false;
          p.tether.visible = false;
          burstAt(wp, 1.9, 0xff1e4d);
          onToast(`🔥 ${p.label} SHATTERED!`, 1400);
          if (!t.built.pylons.some(x => x.alive)) {
            advanceToPhase(t, 2);
            return;
          }
        }
      } else if (t.phase === 2) {
        t.phase2Hp -= 1;
        burstAt(t.enemy.mesh.position.clone(), 0.65, 0xff2b58);
        if (t.phase2Hp <= 0) {
          advanceToPhase(t, 3);
          return;
        }
      } else if (t.phase === 3) {
        t.heartHp -= 1;
        t.built.heartMat.emissiveIntensity = 5.5;
        burstAt(t.built.heartCore.getWorldPosition(new THREE.Vector3()), 0.9, 0xffa31a);
        if (t.heartHp <= 0) {
          advanceToPhase(t, 4);
          return;
        }
      }
    }
  }

  function cleanup(t) {
    for (const s of t.shatterSlabs) {
      if (s.mesh && s.mesh.parent) s.mesh.parent.remove(s.mesh);
    }
    t.shatterSlabs.length = 0;
    if (t.vortexMesh && t.vortexMesh.parent) t.vortexMesh.parent.remove(t.vortexMesh);
    for (const L of t.built.lights) {
      if (L.parent) L.parent.remove(L);
      if (L.dispose) L.dispose();
    }
    active = null;
    updateHud(null);
  }

  function despawnTitan() {
    if (!active) return;
    const t = active;
    const arr = getActiveEnemies();
    for (const g of t.guards) {
      if (!g) continue;
      g.isActive = false;
      if (g.mesh && g.mesh.parent) g.mesh.parent.remove(g.mesh);
      const gi = arr.indexOf(g);
      if (gi >= 0) arr.splice(gi, 1);
    }
    const idx = arr.indexOf(t.enemy);
    if (idx >= 0) arr.splice(idx, 1);
    if (t.enemy.mesh && t.enemy.mesh.parent) t.enemy.mesh.parent.remove(t.enemy.mesh);
    t.enemy.isActive = false;
    cleanup(t);
  }

  function damp(cur, tgt, rate, dt) {
    return cur + (tgt - cur) * (1 - Math.exp(-rate * dt));
  }

  function update(delta, elapsedSec) {
    if (!state) return;
    const dt = Math.min(0.05, Math.max(0.001, delta || 0.016));
    const stage = Number(getCurrentStage());

    // Replace Stage 5's old 16 Overlord clones with the single 34m Overlord Titan
    if (stage === 5 && !active && state.hasStarted && !state.isPaused && !state.isGameOver && !state.isHyperWarping && !window.__W5_TITAN_AUTOSPAWN_OFF__) {
      const tok = `${stage}_${state.sessionStageToken || ''}`;
      if (spawnedToken !== tok) {
        spawnedToken = tok;
        spawnTitan();
      }
    }

    const t = active;
    if (!t) return;
    const e = t.enemy;
    const mesh = e.mesh;
    if (e.isActive === false || mesh.userData?.inPool) {
      cleanup(t);
      return;
    }

    // Keep Stage 5 arena free of old Overlord clone waves (allow only Titan + its 2 Royal Guards)
    const arr = getActiveEnemies();
    for (let i = arr.length - 1; i >= 0; i--) {
      const o = arr[i];
      if (!o || o === e || o._w5Titan || o._w5RoyalGuard || !o.mesh) continue;
      o.mesh.position.y = -10000;
      o.isActive = false;
      arr.splice(i, 1);
    }

    t.t += dt;
    const dropped = Math.max(0, 9999 - e.currentHits);
    e.currentHits = 9999;
    if (mesh.userData) mesh.userData.currentHits = 9999;
    if (dropped > 0 && t.phase < 4) applyHits(t, Math.min(4, Math.round(dropped)));
    e.currentShieldHits = 0;

    // Hover heroically framing the blood-red singularity
    const pPos = getPlayerPosition();
    const right = new THREE.Vector3(-t.fwd.z, 0, t.fwd.x);
    mesh.position.copy(t.anchor).addScaledVector(right, Math.sin(elapsedSec * 0.36) * 1.4);
    mesh.position.y = t.anchor.y + Math.sin(elapsedSec * 0.62) * 0.55;
    mesh.rotation.y = Math.atan2(pPos.x - mesh.position.x, pPos.z - mesh.position.z);

    // Wing unfurling (Phase 1 tucked -> Phase 2+ full 34m wingspan!)
    const tgtUnfurl = t.phase >= 2 ? 1.0 : 0.0;
    t.wingUnfurl = damp(t.wingUnfurl, tgtUnfurl, 2.4, dt);
    for (const w of t.built.wings) {
      w.hinge.rotation.y = w.side * (0.82 * (1 - t.wingUnfurl) - 0.10 * t.wingUnfurl);
      w.hinge.rotation.z = -w.side * (0.48 * (1 - t.wingUnfurl) - 0.06 * t.wingUnfurl);
    }

    // Physical hull pitch tilt (Phase 3 tilts backward -20 degrees exposing glowing central heart!)
    const tgtPitch = t.phase === 3 ? PHASE3_TILT_RAD : (t.phase === 2 ? 0.12 : 0.16);
    t.pitch = damp(t.pitch, tgtPitch, 2.8, dt);
    t.built.pivot.rotation.x = t.pitch;

    // Pulse central heart & rotating halo
    t.built.heartHalo.rotation.z += dt * (t.phase === 3 ? 2.4 : 0.8);
    t.built.heartCore.rotation.y += dt * 1.2;
    const baseHeartGlow = t.phase === 3 ? (3.0 + Math.sin(elapsedSec * 9) * 0.65) : 1.5;
    t.built.heartMat.emissiveIntensity = damp(t.built.heartMat.emissiveIntensity, baseHeartGlow, 6.0, dt);

    // Phase 1 pylon rotation & pulse
    for (const p of t.built.pylons) {
      if (!p.alive) continue;
      p.ring.rotation.z += dt * 2.2;
      p.ring.rotation.x += dt * 1.1;
      p.flash = Math.max(0, p.flash - dt * 5);
      p.coreMat.emissiveIntensity = 1.9 + Math.sin(elapsedSec * 7) * 0.5 + p.flash * 3.0;
      p.tetherMat.opacity = 0.52 + Math.sin(elapsedSec * 12) * 0.28;
    }

    // Phase 2 continuous-fire crimson lance surface decals (ON while firing, OFF when paused) + Royal Guard orbit
    if (t.phase === 2) {
      t.lanceTimer += dt;
      const firingCycle = (t.lanceTimer % 3.2) < 1.9;
      if (firingCycle !== t.lanceDecalsOn) setCrimsonLanceDecals(t, firingCycle);
      if (t.lanceDecalsOn) {
        for (const d of t.built.fireDecals) {
          if (d.mat.map) d.mat.map.offset.x -= dt * 2.4;
          d.ring.rotation.z += dt * 5.0;
        }
        if (t.t >= t.nextLanceAt && fireEnemyBolt) {
          t.nextLanceAt = t.t + 0.72;
          for (const sx of [-11.5, 11.5]) {
            try {
              fireEnemyBolt(e, {
                id: 'w5_titan_crimson_lance', name: 'Crimson Wing Lance', type: 'beam',
                mount: 'wing', fire_point_x: sx, fire_point_y: 3.4, fire_point_z: 1.5,
                damage: 5, speed: 560, color: '#ff1e4d', scale: 2.0
              });
            } catch (_) {}
          }
        }
      }
    }

    // Animate Royal Guard escorts orbiting the Titan
    for (const g of t.guards) {
      if (!g || g.isActive === false || !g.mesh) continue;
      g._angle += dt * 0.85 * g._side;
      g.mesh.position.set(
        mesh.position.x + Math.cos(g._angle) * 11.2,
        mesh.position.y + 1.8 + Math.sin(g._angle * 2) * 1.6,
        mesh.position.z + Math.sin(g._angle) * 4.5 + 3.2
      );
      g.mesh.lookAt(pPos);
    }

    // Phase 3: Shear away outer armor plates & launch parryable gravitational torpedoes
    for (const ap of t.built.armorPlates) {
      if (!ap.sheared) continue;
      ap.mesh.position.addScaledVector(ap.vel, dt);
      ap.mesh.rotation.x += ap.rotVel.x * dt;
      ap.mesh.rotation.y += ap.rotVel.y * dt;
      ap.mesh.rotation.z += ap.rotVel.z * dt;
      ap.mesh.scale.multiplyScalar(Math.max(0.01, 1 - dt * 0.35));
      if (ap.mesh.scale.x < 0.08) ap.mesh.visible = false;
    }
    if (t.phase === 3 && t.t >= t.nextTorpAt && fireEnemyBolt) {
      t.nextTorpAt = t.t + 1.55;
      try {
        fireEnemyBolt(e, {
          id: 'w5_titan_grav_torpedo', name: 'Gravitational Torpedo', type: 'missile',
          mount: 'heart', fire_point_x: 0, fire_point_y: 0.2, fire_point_z: 4.0,
          damage: 8, speed: 340, color: '#ff3366', scale: 2.1, parryable: true
        });
      } catch (_) {}
    }

    // Phase 4: Climactic overdrive finisher — tumbling illuminated hull slabs pulled straight into blood-red singularity!
    if (t.phase === 4) {
      t.phase4T += dt;
      if (t.vortexMesh) {
        t.vortexMesh.rotation.z += dt * 4.2;
        const vs = 1.0 + Math.sin(t.phase4T * 6) * 0.14;
        t.vortexMesh.scale.setScalar(vs);
      }
      if (t.finishBursts < Math.floor(t.phase4T / 0.22) && t.finishBursts < 14) {
        t.finishBursts++;
        burstAt(
          mesh.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 5)),
          1.8, 0xff1e4d
        );
      }
      for (const s of t.shatterSlabs) {
        const toSing = t.singularityPos.clone().sub(s.mesh.position);
        const dist = toSing.length();
        if (dist > 0.5) {
          // Strong gravitational inward pull + spiral torque into the blood-red singularity
          const dir = toSing.normalize();
          s.vel.addScaledVector(dir, (24.0 + t.phase4T * 18.0) * dt);
          s.vel.multiplyScalar(Math.pow(0.92, dt * 10));
        }
        s.mesh.position.addScaledVector(s.vel, dt);
        s.mesh.rotation.x += s.rotVel.x * dt;
        s.mesh.rotation.y += s.rotVel.y * dt;
        s.mesh.rotation.z += s.rotVel.z * dt;
        if (dist < 10) {
          const shrink = Math.max(0.05, dist / 10);
          s.mesh.scale.setScalar(shrink);
        }
      }
      if (t.phase4T >= 4.2) {
        burstAt(t.singularityPos, 4.6, 0xff1e4d);
        const idx = arr.indexOf(e);
        if (destroyEnemy) destroyEnemy(e, idx, true);
        else e.isActive = false;
        cleanup(t);
        return;
      }
    }

    updateHud(t);
  }

  return {
    buildOverlordTitanMesh,
    spawnTitan,
    despawnTitan,
    update,
    getTitan: () => active,
    isTitanActive: () => !!active,
    setCrimsonLanceDecals: (on) => { if (active) setCrimsonLanceDecals(active, on); },
    advanceToPhase: (ph) => { if (active) advanceToPhase(active, ph); },
    setDemoHpScale: (s) => { demoHpScale = Math.max(0.1, Number(s) || 1); },
    resetSpawnFlag: () => { spawnedToken = ''; }
  };
}
