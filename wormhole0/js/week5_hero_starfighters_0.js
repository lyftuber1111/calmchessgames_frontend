/**
 * Wormhole XR — Week 5 Prompt g (Sleek Machined Procedural Models from Approved GLBs):
 * 4 Unlockable Playable Hero Starfighters + Automated Combo-Earned Wingman Micro-Drones.
 *
 * 1. Four sculpted playable starfighters modeled directly on approved GLBs in week_5_wormhole_approved_0/:
 *    - VANGUARD-X1  (vanguard_x1_model_desktop_1.glb  — Cyan #00f0ff trim, stealth delta, twin ribbed engines)
 *    - AEGIS-HALO   (aegis_halo_model_desktop_1.glb   — Cobalt Blue #2888ff + Gold #d4a238 twin crescent halo arcs)
 *    - SPECTRE-V9   (spectre_v9_model_desktop_1.glb   — Violet-Magenta #d44cff stealth assassin + dorsal fin)
 *    - HELIOS-PRIME (helios_prime_model_desktop_1.glb — Solar Gold #ffb830 supersonic fuselage + twin gold turbine pods)
 *    Each has its own distinct silhouette, glowing side accent colorway, matching cockpit windshield
 *    frame strut trims, unique playstyle perk, and programmatic ON/OFF continuous-fire surface decals.
 *
 * 2. Tactical Wingman Micro-Drones:
 *    - Port Wingman deploys automatically at >= 6x combo; Starboard Wingman deploys at >= 12x combo
 *    - Mirrors player sideways banking tilt (+/-28 degrees) with frame-rate-independent damping
 *    - Intercepts incoming enemy torpedoes with point-defense pulse beams
 *    - Paints glowing weak-point lock-on brackets on tilted/exposed enemies and stage bosses
 *    - Sacrifices itself to block a lethal hit that would otherwise destroy the player's hull
 *
 * Calm Chess Games / Wormhole XR (C) 2026
 */

import * as THREE from 'three';
import { normalizeToSceneScale } from './scene_scale_helper_0.js';

const MAX_BANK_RAD = (28 * Math.PI) / 180; // +/- 28 degrees banking mirror

export const HERO_STARFIGHTERS = [
  {
    id: 'vanguard_x1',
    name: 'VANGUARD-X1',
    accentHex: 0x00f0ff,
    accentCss: '#00f0ff',
    strutHex: 0x00d4e8,
    perk: 'PERK: +25% RAPID-FIRE CADENCE & AGILE THRUST',
    unlockHint: 'DEFAULT STARFIGHTER',
    unlocked: true,
    fireRateMult: 1.25,
    shieldMaxBonus: 0,
    evadeCooldownMult: 1.0,
    damageBonus: 1.0
  },
  {
    id: 'aegis_halo',
    name: 'AEGIS-HALO',
    accentHex: 0x2888ff,
    accentCss: '#3b9eff',
    strutHex: 0xd4a238,
    perk: 'PERK: +40% AEGIS SHIELD REGEN & WIDER PARRY',
    unlockHint: 'UNLOCKED AT 4x COMBO OR STAGE 2',
    unlocked: true,
    fireRateMult: 1.0,
    shieldMaxBonus: 40,
    evadeCooldownMult: 1.0,
    damageBonus: 1.08
  },
  {
    id: 'spectre_v9',
    name: 'SPECTRE-V9',
    accentHex: 0xd44cff,
    accentCss: '#d44cff',
    strutHex: 0xb838ff,
    perk: 'PERK: +35% CRIT LANCE & FAST PHASE EVADE',
    unlockHint: 'UNLOCKED AT 8x COMBO OR STAGE 3',
    unlocked: true,
    fireRateMult: 1.12,
    shieldMaxBonus: 0,
    evadeCooldownMult: 0.72,
    damageBonus: 1.35
  },
  {
    id: 'helios_prime',
    name: 'HELIOS-PRIME',
    accentHex: 0xffb830,
    accentCss: '#ffb830',
    strutHex: 0xe6a622,
    perk: 'PERK: +30% SOLAR OVERDRIVE & BEAM PIERCE',
    unlockHint: 'UNLOCKED AT 12x COMBO OR STAGE 4',
    unlocked: true,
    fireRateMult: 1.15,
    shieldMaxBonus: 15,
    evadeCooldownMult: 0.88,
    damageBonus: 1.30
  }
];

/* ---------------------------------------------------------------- shared PBR & decal helpers */

let heroBumpTex = null;
function getHeroBumpTex() {
  if (heroBumpTex || typeof document === 'undefined') return heroBumpTex;
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#383838';
  ctx.lineWidth = 2;
  for (let i = 32; i < 256; i += 64) {
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(256, i); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 256); ctx.stroke();
  }
  heroBumpTex = new THREE.CanvasTexture(c);
  heroBumpTex.wrapS = THREE.RepeatWrapping;
  heroBumpTex.wrapT = THREE.RepeatWrapping;
  heroBumpTex.repeat.set(2, 2);
  return heroBumpTex;
}

const fireDecalTexCache = new Map();
function getHeroFireDecalTexture(accentCss) {
  if (fireDecalTexCache.has(accentCss) || typeof document === 'undefined') {
    return fireDecalTexCache.get(accentCss) || null;
  }
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 128);
  const grad = ctx.createLinearGradient(0, 64, 256, 64);
  grad.addColorStop(0.0, 'rgba(255,255,255,0)');
  grad.addColorStop(0.18, accentCss);
  grad.addColorStop(0.55, '#ffffff');
  grad.addColorStop(0.88, accentCss);
  grad.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 50, 256, 28);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  for (let x = 28; x < 236; x += 36) {
    ctx.beginPath();
    ctx.moveTo(x - 12, 24);
    ctx.lineTo(x + 8, 64);
    ctx.lineTo(x - 12, 104);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  fireDecalTexCache.set(accentCss, tex);
  return tex;
}

function extrudeBevel(pts2D, depth, bevel = 0.04, rotX = -Math.PI * 0.5) {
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

function latheZ(rzPairs, segs = 18) {
  const pts = rzPairs.map(([r, z]) => new THREE.Vector2(Math.max(0.008, r), z));
  const g = new THREE.LatheGeometry(pts, segs);
  g.rotateX(Math.PI * 0.5);
  g.computeVertexNormals();
  return g;
}

function makeShipMaterials(def) {
  const bump = getHeroBumpTex();
  return {
    hull: new THREE.MeshStandardMaterial({ color: 0x222733, metalness: 0.88, roughness: 0.28, bumpMap: bump, bumpScale: 0.025 }),
    plate: new THREE.MeshStandardMaterial({ color: 0x343c4d, metalness: 0.84, roughness: 0.30, bumpMap: bump, bumpScale: 0.02 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x11151d, metalness: 0.92, roughness: 0.24 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xd4a238, metalness: 0.94, roughness: 0.22 }),
    canopy: new THREE.MeshStandardMaterial({ color: 0x0b1a2e, emissive: def.accentHex, emissiveIntensity: 0.35, metalness: 0.2, roughness: 0.12, transparent: true, opacity: 0.78 }),
    accent: new THREE.MeshStandardMaterial({ color: def.accentHex, emissive: def.accentHex, emissiveIntensity: 2.1, metalness: 0.2, roughness: 0.2 }),
    strut: new THREE.MeshStandardMaterial({ color: def.strutHex, emissive: def.strutHex, emissiveIntensity: 0.95, metalness: 0.85, roughness: 0.22 }),
    decal: new THREE.MeshBasicMaterial({
      map: getHeroFireDecalTexture(def.accentCss),
      color: def.accentHex,
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    })
  };
}

function addCockpitCanopyWithStruts(parent, M, zCenter = -0.35, yTop = 0.26, scaleZ = 1.0) {
  const cg = new THREE.Group();
  cg.position.set(0, yTop, zCenter);
  const glass = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 12), M.canopy);
  glass.scale.set(0.88, 0.56, 2.05 * scaleZ);
  cg.add(glass);

  // Matching colored cockpit windshield frame strut trims (left, right, center spine & arch)
  const arch = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.032, 8, 18, Math.PI), M.strut);
  arch.position.set(0, 0.02, 0.12);
  arch.scale.set(0.92, 0.65, 1.0);
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 1.38 * scaleZ), M.strut);
  spine.position.set(0, 0.18, 0);
  for (const s of [-1, 1]) {
    const sideStrut = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 1.32 * scaleZ), M.strut);
    sideStrut.position.set(s * 0.30, 0.02, 0.02);
    sideStrut.rotation.y = -s * 0.12;
    cg.add(sideStrut);
  }
  cg.add(arch, spine);
  parent.add(cg);
}

/* ---------------------------------------------------------------- 4 Sleek Hero Starfighter Builders */

export function buildHeroStarfighterMesh(def) {
  const M = makeShipMaterials(def);
  const root = new THREE.Group();
  root.name = `Hero_${def.id}`;
  const decals = [];

  function addFireDecalStrip(x, y, z, w, l, rotZ = 0) {
    const d = new THREE.Mesh(new THREE.PlaneGeometry(w, l), M.decal);
    d.rotation.x = -Math.PI * 0.5;
    d.rotation.z = rotZ;
    d.position.set(x, y, z);
    d.visible = false;
    root.add(d);
    decals.push(d);
  }

  if (def.id === 'vanguard_x1') {
    // Sleek obsidian stealth-delta fuselage + glowing cyan edge strips + twin ribbed cylindrical engines
    const body = new THREE.Mesh(extrudeBevel([
      [0, 2.35], [0.62, 0.95], [2.45, -0.65], [2.25, -1.18], [0.78, -0.82],
      [0.42, -1.45], [-0.42, -1.45], [-0.78, -0.82], [-2.25, -1.18], [-2.45, -0.65], [-0.62, 0.95]
    ], 0.28, 0.06), M.hull);
    const spine = new THREE.Mesh(extrudeBevel([
      [0, 1.6], [0.42, 0.4], [0.55, -1.15], [-0.55, -1.15], [-0.42, 0.4]
    ], 0.22, 0.04), M.plate);
    spine.position.y = 0.16;
    root.add(body, spine);
    addCockpitCanopyWithStruts(root, M, -0.32, 0.26, 1.0);

    const engGeo = latheZ([[0.22, -0.58], [0.34, -0.35], [0.36, 0.32], [0.28, 0.55]], 16);
    for (const s of [-1, 1]) {
      const eng = new THREE.Mesh(engGeo, M.dark);
      eng.position.set(s * 0.96, 0.10, 0.85);
      const glow = new THREE.Mesh(new THREE.CircleGeometry(0.24, 16), M.accent);
      glow.position.set(s * 0.96, 0.10, 1.42);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 2.15), M.accent);
      strip.position.set(s * 1.48, 0.16, 0.12);
      strip.rotation.y = s * 0.64;
      root.add(eng, glow, strip);
      addFireDecalStrip(s * 1.45, 0.21, 0.15, 0.46, 1.95, -s * 0.62);
    }
  } else if (def.id === 'aegis_halo') {
    // Gunmetal & gold armored fighter encircled by twin sweeping semicircular cobalt-blue crescent halo arcs
    const hull = new THREE.Mesh(extrudeBevel([
      [0, 1.85], [0.46, 1.42], [0.72, 0.2], [1.65, -0.25], [1.55, -0.92],
      [0.65, -1.12], [-0.65, -1.12], [-1.55, -0.92], [-1.65, -0.25], [-0.72, 0.2], [-0.46, 1.42]
    ], 0.36, 0.07), M.hull);
    const goldTrim = new THREE.Mesh(extrudeBevel([
      [0, 1.55], [0.52, 0.3], [0.55, -0.95], [-0.55, -0.95], [-0.52, 0.3]
    ], 0.12, 0.02), M.gold);
    goldTrim.position.y = 0.22;
    root.add(hull, goldTrim);
    addCockpitCanopyWithStruts(root, M, -0.25, 0.30, 0.92);

    // Twin sweeping semicircular armored halo arcs (signature silhouette of aegis_halo_model_desktop_1.glb!)
    const arcGeo = new THREE.TorusGeometry(1.58, 0.14, 10, 28, Math.PI * 1.15);
    const arcGlowGeo = new THREE.TorusGeometry(1.58, 0.06, 8, 28, Math.PI * 1.05);
    for (const s of [-1, 1]) {
      const arcGroup = new THREE.Group();
      const arc = new THREE.Mesh(arcGeo, M.plate);
      const glow = new THREE.Mesh(arcGlowGeo, M.accent);
      glow.position.z = 0.10;
      arcGroup.add(arc, glow);
      arcGroup.rotation.z = s > 0 ? -Math.PI * 0.57 : Math.PI * 0.43;
      arcGroup.position.set(s * 0.22, 0.05, 0.18);
      root.add(arcGroup);
      addFireDecalStrip(s * 1.52, 0.24, 0.18, 0.42, 2.05, 0);
    }
  } else if (def.id === 'spectre_v9') {
    // Razor-pointed charcoal stealth assassin delta with glowing violet slits & swept dorsal fin
    const hull = new THREE.Mesh(extrudeBevel([
      [0, 2.55], [0.56, 1.1], [2.35, -0.35], [2.05, -1.15], [1.15, -0.82],
      [0.48, -1.32], [-0.48, -1.32], [-1.15, -0.82], [-2.05, -1.15], [-2.35, -0.35], [-0.56, 1.1]
    ], 0.22, 0.05), M.dark);
    const fin = new THREE.Mesh(extrudeBevel([
      [0.0, 0.9], [0.18, 0.1], [0.22, -0.85], [-0.08, -0.45]
    ], 0.08, 0.02, 0), M.hull);
    fin.rotation.y = Math.PI * 0.5;
    fin.position.set(0, 0.52, 0.65);
    root.add(hull, fin);
    addCockpitCanopyWithStruts(root, M, -0.45, 0.22, 1.08);

    for (const s of [-1, 1]) {
      const slit = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 1.65), M.accent);
      slit.position.set(s * 1.12, 0.14, 0.35);
      slit.rotation.y = s * 0.42;
      const aftGlow = new THREE.Mesh(new THREE.CircleGeometry(0.20, 14), M.accent);
      aftGlow.position.set(s * 0.32, 0.04, 1.38);
      root.add(slit, aftGlow);
      addFireDecalStrip(s * 1.35, 0.18, 0.32, 0.44, 1.9, -s * 0.42);
    }
  } else {
    // HELIOS-PRIME: Sleek dark-titanium supersonic swept fighter + gold wing pinstripes + twin under-wing gold turbine pods
    const hull = new THREE.Mesh(extrudeBevel([
      [0, 2.55], [0.46, 0.92], [2.52, -0.82], [2.36, -1.18], [0.68, -0.78],
      [0.88, -1.48], [0.35, -1.48], [0, -1.32], [-0.35, -1.48], [-0.88, -1.48],
      [-0.68, -0.78], [-2.36, -1.18], [-2.52, -0.82], [-0.46, 0.92]
    ], 0.26, 0.05), M.hull);
    const tailFin = new THREE.Mesh(extrudeBevel([
      [0.0, 0.96], [0.22, 0.15], [0.16, -0.78], [-0.14, -0.52]
    ], 0.07, 0.02, 0), M.plate);
    tailFin.rotation.y = Math.PI * 0.5;
    tailFin.position.set(0, 0.54, 0.88);
    root.add(hull, tailFin);
    addCockpitCanopyWithStruts(root, M, -0.42, 0.24, 1.02);

    // Twin cylindrical under-wing gold-bezel solar turbine engine pods (matching helios_prime_model_desktop_1.glb!)
    const podGeo = latheZ([[0.22, -0.62], [0.27, -0.48], [0.27, 0.46], [0.18, 0.64]], 18);
    const bezelGeo = new THREE.TorusGeometry(0.25, 0.04, 8, 18);
    for (const s of [-1, 1]) {
      const pod = new THREE.Mesh(podGeo, M.dark);
      pod.position.set(s * 0.92, -0.22, 0.42);
      const frontBezel = new THREE.Mesh(bezelGeo, M.gold);
      frontBezel.position.set(s * 0.92, -0.22, -0.18);
      const rearBezel = new THREE.Mesh(bezelGeo, M.gold);
      rearBezel.position.set(s * 0.92, -0.22, 0.92);
      const exhaust = new THREE.Mesh(new THREE.CircleGeometry(0.18, 14), M.accent);
      exhaust.position.set(s * 0.92, -0.22, 1.07);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, 1.92), M.accent);
      stripe.position.set(s * 1.44, 0.16, 0.34);
      stripe.rotation.y = s * 0.68;
      root.add(pod, frontBezel, rearBezel, exhaust, stripe);
      addFireDecalStrip(s * 1.44, 0.20, 0.34, 0.44, 1.95, -s * 0.68);
    }
  }

  // Cohesive Box3 scene & device scale normalization across desktop/mobile/vr/arcore (2.15m hero starfighter)
  const scaleInfo = normalizeToSceneScale(root, 2.15, {
    fineTune: 1.0,
    groundToZero: false,
    applyDeviceScale: true
  });
  root.userData.sceneScaleInfo = scaleInfo;

  // Subtle rim PointLight illuminating the hero starfighter cleanly from forward-top
  const rim = new THREE.PointLight(def.accentHex, 1.8, 12, 1.6);
  rim.position.set(0, 1.4, -1.8);
  root.add(rim);

  return { root, decals, decalMat: M.decal, accentMat: M.accent };
}

function buildWingmanDroneMesh(accentHex) {
  const g = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0x262e3d, metalness: 0.88, roughness: 0.28 });
  const glowMat = new THREE.MeshStandardMaterial({ color: accentHex, emissive: accentHex, emissiveIntensity: 2.3, metalness: 0.2, roughness: 0.2 });
  const body = new THREE.Mesh(extrudeBevel([
    [0, 0.72], [0.24, 0.15], [0.76, -0.28], [0.58, -0.48], [0.18, -0.34],
    [0, -0.56], [-0.18, -0.34], [-0.58, -0.48], [-0.76, -0.28], [-0.24, 0.15]
  ], 0.12, 0.03), hullMat);
  const eye = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 1), glowMat);
  eye.position.set(0, 0.08, -0.18);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.03, 6, 18), glowMat);
  ring.rotation.x = Math.PI * 0.5;
  ring.position.set(0, 0.02, 0.06);
  g.add(body, eye, ring);
  normalizeToSceneScale(g, 0.78, { fineTune: 1.0, groundToZero: false, applyDeviceScale: true });
  return { group: g, glowMat };
}

/* ---------------------------------------------------------------- Hero Starfighters + Wingman Controller */

export function createWeek5HeroStarfighters(options = {}) {
  const {
    scene,
    camera,
    state,
    getActiveEnemies = () => [],
    onToast = () => {}
  } = options;

  let currentShipIdx = 0;
  let shipRig = null;
  let shipHolder = null;
  let fireDecalActive = false;
  let fireDecalHold = 0;
  let currentBank = 0;
  let prevCrosshairX = 960;

  // Tactical Wingman Micro-Drones (Port at 6x combo, Starboard at 12x combo)
  const drones = {
    port: { active: false, sacrificed: false, side: -1, mesh: null, glowMat: null, interceptBeam: null, beamT: 0 },
    starboard: { active: false, sacrificed: false, side: 1, mesh: null, glowMat: null, interceptBeam: null, beamT: 0 }
  };
  let lastInterceptAt = 0;
  let invulnTimer = 0;
  let hangarHud = null;
  let bracketOverlay = null;
  let strutOverlay = null;

  function ensureOverlays() {
    if (typeof document === 'undefined') return;
    if (!hangarHud) {
      hangarHud = document.createElement('div');
      hangarHud.id = 'w5-hero-starfighter-hud';
      hangarHud.style.cssText =
        'position:fixed;bottom:74px;left:18px;z-index:132;padding:9px 14px;border-radius:10px;' +
        'background:rgba(3,10,20,0.82);border:1.5px solid rgba(0,240,255,0.5);color:#dff8ff;' +
        'font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;pointer-events:auto;' +
        'min-width:295px;box-shadow:0 0 20px rgba(0,240,255,0.22);';
      hangarHud.innerHTML =
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px">' +
        '<span id="w5-hs-name" style="font-weight:900;letter-spacing:2px;font-size:15px"></span>' +
        '<button id="w5-hs-cycle" type="button" style="background:rgba(255,255,255,0.1);border:1px solid rgba(255,255,255,0.35);color:#fff;font-size:11px;padding:3px 8px;border-radius:5px;cursor:pointer;letter-spacing:1px">SWITCH [H]</button>' +
        '</div>' +
        '<div id="w5-hs-perk" style="font-size:11px;opacity:0.9;margin-top:3px;letter-spacing:0.8px"></div>' +
        '<div id="w5-hs-drones" style="font-size:11px;margin-top:4px;letter-spacing:1px;color:#8ef9ff"></div>';
      document.body.appendChild(hangarHud);
      const btn = document.getElementById('w5-hs-cycle');
      if (btn) btn.addEventListener('click', () => cycleShip());
    }
    if (!strutOverlay) {
      // Matching cockpit windshield frame strut trim accents along left/right screen edges
      strutOverlay = document.createElement('div');
      strutOverlay.id = 'w5-cockpit-strut-trims';
      strutOverlay.style.cssText =
        'position:fixed;inset:0;pointer-events:none;z-index:20;box-sizing:border-box;' +
        'border-left:5px solid #00f0ff;border-right:5px solid #00f0ff;opacity:0.42;transition:border-color 0.25s ease;';
      document.body.appendChild(strutOverlay);
    }
    if (!bracketOverlay) {
      // Glowing weak-point lock-on bracket painted by deployed Wingman Micro-Drones
      bracketOverlay = document.createElement('div');
      bracketOverlay.id = 'w5-wingman-lock-bracket';
      bracketOverlay.style.cssText =
        'position:fixed;width:64px;height:64px;margin-left:-32px;margin-top:-32px;pointer-events:none;z-index:126;display:none;' +
        'border:2.5px solid #00f0ff;border-radius:6px;box-shadow:0 0 18px rgba(0,240,255,0.85), inset 0 0 10px rgba(0,240,255,0.45);';
      bracketOverlay.innerHTML =
        '<div style="position:absolute;top:-18px;left:50%;transform:translateX(-50%);white-space:nowrap;font:700 10px monospace;color:#8ef9ff;letter-spacing:1.2px;text-shadow:0 0 6px #000">WEAK-POINT LOCK</div>';
      document.body.appendChild(bracketOverlay);
    }
  }

  function ensureShipHolder() {
    if (shipHolder || !camera) return shipHolder;
    shipHolder = new THREE.Group();
    shipHolder.name = 'Week5HeroShipRigHolder';
    // Mounted in forward-lower chase view in camera-local space so full starfighter + wingmen stay cleanly framed
    shipHolder.position.set(0, -1.68, -4.85);
    camera.add(shipHolder);
    if (scene && !camera.parent) scene.add(camera);
    return shipHolder;
  }

  function applyShipColorsToDrones(def) {
    for (const k of ['port', 'starboard']) {
      const d = drones[k];
      if (d.glowMat) {
        d.glowMat.color.setHex(def.accentHex);
        d.glowMat.emissive.setHex(def.accentHex);
      }
    }
  }

  function selectShip(idOrIndex, silent = false) {
    let idx = currentShipIdx;
    if (typeof idOrIndex === 'number') {
      idx = ((idOrIndex % HERO_STARFIGHTERS.length) + HERO_STARFIGHTERS.length) % HERO_STARFIGHTERS.length;
    } else if (typeof idOrIndex === 'string') {
      const found = HERO_STARFIGHTERS.findIndex(s => s.id === idOrIndex || s.name === idOrIndex);
      if (found >= 0) idx = found;
    }
    currentShipIdx = idx;
    const def = HERO_STARFIGHTERS[currentShipIdx];
    const holder = ensureShipHolder();
    if (holder) {
      if (shipRig && shipRig.root.parent === holder) holder.remove(shipRig.root);
      shipRig = buildHeroStarfighterMesh(def);
      holder.add(shipRig.root);
    }
    applyShipColorsToDrones(def);
    ensureOverlays();
    if (strutOverlay) strutOverlay.style.borderColor = def.accentCss;
    if (hangarHud) {
      hangarHud.style.borderColor = def.accentCss;
      const nEl = document.getElementById('w5-hs-name');
      const pEl = document.getElementById('w5-hs-perk');
      if (nEl) { nEl.textContent = def.name; nEl.style.color = def.accentCss; }
      if (pEl) pEl.textContent = def.perk;
    }
    if (state) state.activeHeroStarfighter = def.id;
    if (!silent) onToast(`🚀 STARFIGHTER EQUIPPED: ${def.name} — ${def.perk}`, 2400);
    return def;
  }

  function cycleShip() {
    return selectShip(currentShipIdx + 1, false);
  }

  function setFireDecals(isOn) {
    fireDecalActive = !!isOn;
    if (shipRig) {
      for (const d of shipRig.decals) d.visible = fireDecalActive;
    }
  }

  function deployDrone(slotKey) {
    const d = drones[slotKey];
    if (d.active) return;
    const holder = ensureShipHolder();
    if (!holder) return;
    const def = HERO_STARFIGHTERS[currentShipIdx];
    if (!d.mesh) {
      const built = buildWingmanDroneMesh(def.accentHex);
      d.mesh = built.group;
      d.glowMat = built.glowMat;
      d.mesh.position.set(d.side * 3.15, 0.35, -0.35);
      // Point-defense intercept beam
      const bGeo = new THREE.CylinderGeometry(0.035, 0.035, 9.0, 6);
      bGeo.rotateX(Math.PI * 0.5);
      bGeo.translate(0, 0, -4.5);
      d.interceptBeam = new THREE.Mesh(
        bGeo,
        new THREE.MeshBasicMaterial({ color: 0x66ffff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending })
      );
      d.interceptBeam.visible = false;
      d.mesh.add(d.interceptBeam);
      holder.add(d.mesh);
    }
    d.mesh.visible = true;
    d.active = true;
    d.sacrificed = false;
    onToast(`🛸 ${slotKey.toUpperCase()} TACTICAL WINGMAN MICRO-DRONE DEPLOYED!`, 2400);
  }

  function sacrificeDrone(slotKey) {
    const d = drones[slotKey];
    if (!d || !d.active) return false;
    d.active = false;
    d.sacrificed = true;
    if (d.mesh) d.mesh.visible = false;
    if (state) {
      state.playerHealth = Math.max(35, state.playerHealth || 0);
      state.playerShield = Math.max(45, state.playerShield || 0);
    }
    invulnTimer = 2.0;
    if (typeof window !== 'undefined' && window.week5Explosions && camera) {
      const wp = new THREE.Vector3(d.side * 2.5, -0.8, -5.0).applyMatrix4(camera.matrixWorld);
      window.week5Explosions.burst(wp, { scale: 1.8, colorHex: HERO_STARFIGHTERS[currentShipIdx].accentHex });
    }
    onToast(`🛡️ ${slotKey.toUpperCase()} WINGMAN SACRIFICED ITSELF TO BLOCK A LETHAL HIT! HULL SAVED!`, 3200);
    return true;
  }

  function getComboMultiplier() {
    if (typeof window !== 'undefined' && window.week5Synergy && typeof window.week5Synergy.getState === 'function') {
      const s = window.week5Synergy.getState();
      if (s && Number.isFinite(s.combo)) return s.combo;
    }
    return Number(state && state.comboMultiplier) || 1;
  }

  function updateHudStatus(combo) {
    const dEl = document.getElementById('w5-hs-drones');
    if (!dEl) return;
    const pTxt = drones.port.active ? 'PORT: ONLINE' : (drones.port.sacrificed ? 'PORT: SACRIFICED' : 'PORT: 6x');
    const sTxt = drones.starboard.active ? 'STBD: ONLINE' : (drones.starboard.sacrificed ? 'STBD: SACRIFICED' : 'STBD: 12x');
    dEl.textContent = `WINGMEN (${combo}x) • ${pTxt} | ${sTxt} | DECAL: ${fireDecalActive ? 'ON' : 'OFF'}`;
  }

  function updateWeakPointBrackets() {
    if (!bracketOverlay || !camera) return;
    const anyDrone = drones.port.active || drones.starboard.active;
    if (!anyDrone) {
      bracketOverlay.style.display = 'none';
      return;
    }
    // Paint glowing weak-point lock-on bracket on tilted/exposed boss or closest enemy
    let targetWorld = null;
    if (typeof window !== 'undefined' && window.week5StageBosses && window.week5StageBosses.getBoss()) {
      const b = window.week5StageBosses.getBoss();
      const sub = b.built.subs.find(s => s.alive && s.phase === b.phase);
      if (sub) targetWorld = sub.group.getWorldPosition(new THREE.Vector3());
    }
    if (!targetWorld) {
      const enemies = getActiveEnemies();
      for (const e of enemies) {
        if (!e || !e.isActive || !e.mesh) continue;
        targetWorld = e.mesh.position.clone();
        break;
      }
    }
    if (!targetWorld) {
      bracketOverlay.style.display = 'none';
      return;
    }
    const v = targetWorld.clone().project(camera);
    if (v.z > 1 || v.z < -1) {
      bracketOverlay.style.display = 'none';
      return;
    }
    const W = (typeof window !== 'undefined' && window.innerWidth) || 1920;
    const H = (typeof window !== 'undefined' && window.innerHeight) || 1080;
    const sx = (v.x * 0.5 + 0.5) * W;
    const sy = (-v.y * 0.5 + 0.5) * H;
    const def = HERO_STARFIGHTERS[currentShipIdx];
    bracketOverlay.style.display = 'block';
    bracketOverlay.style.left = `${sx.toFixed(1)}px`;
    bracketOverlay.style.top = `${sy.toFixed(1)}px`;
    bracketOverlay.style.borderColor = def.accentCss;
  }

  function damp(cur, tgt, rate, dt) {
    return cur + (tgt - cur) * (1 - Math.exp(-rate * dt));
  }

  // Hotkey [H] cycles through the 4 unlocked hero starfighters cleanly
  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', (ev) => {
      if (!state || !state.hasStarted || state.isPaused) return;
      if (ev.code === 'KeyH') cycleShip();
    });
  }

  // Initialize default VANGUARD-X1 immediately
  selectShip(0, true);

  function update(delta, elapsedSec) {
    if (!state || !state.hasStarted) return;
    const dt = Math.min(0.05, Math.max(0.001, delta || 0.016));
    const def = HERO_STARFIGHTERS[currentShipIdx];
    ensureShipHolder();
    if (!shipRig) selectShip(currentShipIdx, true);

    // 1. Unique ship perks (e.g. Aegis-Halo shield regen)
    if (def.shieldMaxBonus > 0 && state.playerShield < 100) {
      state.playerShield = Math.min(100, state.playerShield + dt * 2.2);
    }
    if (invulnTimer > 0) {
      invulnTimer = Math.max(0, invulnTimer - dt);
      state.playerHealth = Math.max(35, state.playerHealth);
    }

    // 2. Lethal-hit interception: Wingman drone sacrifices itself to save the player!
    if ((state.playerHealth || 0) <= 4 && !state.isGameOver) {
      if (drones.starboard.active) sacrificeDrone('starboard');
      else if (drones.port.active) sacrificeDrone('port');
    }

    // 3. Combo-earned Wingman deployment (Port at 6x, Starboard at 12x)
    const combo = getComboMultiplier();
    if (combo >= 6 && !drones.port.active && !drones.port.sacrificed) deployDrone('port');
    if (combo >= 12 && !drones.starboard.active && !drones.starboard.sacrificed) deployDrone('starboard');

    // 4. Sideways banking mirror (+/-28 deg) driven by crosshair lateral velocity or strafe keys
    const cx = (state.crosshair && Number.isFinite(state.crosshair.x)) ? state.crosshair.x : 960;
    const dx = cx - prevCrosshairX;
    prevCrosshairX = cx;
    let targetBank = Math.max(-MAX_BANK_RAD, Math.min(MAX_BANK_RAD, -dx * 0.028));
    if (typeof window !== 'undefined' && window.keys) {
      if (window.keys['KeyA'] || window.keys['ArrowLeft']) targetBank = MAX_BANK_RAD;
      if (window.keys['KeyD'] || window.keys['ArrowRight']) targetBank = -MAX_BANK_RAD;
    }
    currentBank = damp(currentBank, targetBank, 7.5, dt);

    if (shipRig) {
      shipRig.root.rotation.z = currentBank;
      shipRig.root.position.y = Math.sin(elapsedSec * 2.6) * 0.06;
    }

    // 5. Continuous-fire signature weapon decals (ON while firing, OFF on release)
    const isFiringNow = Boolean(
      (state && (state.isFiring || state.isFiringPrimary)) ||
      (typeof window !== 'undefined' && window.keys && window.keys['Space'])
    );
    if (isFiringNow) fireDecalHold = 0.22;
    else fireDecalHold = Math.max(0, fireDecalHold - dt);
    const shouldShowDecal = fireDecalHold > 0;
    if (shouldShowDecal !== fireDecalActive) setFireDecals(shouldShowDecal);
    if (fireDecalActive && shipRig && shipRig.decalMat && shipRig.decalMat.map) {
      shipRig.decalMat.map.offset.x -= dt * 3.8;
    }

    // 6. Animate deployed Wingman Micro-Drones (mirror +/-28 deg bank + torpedo intercept)
    const now = performance.now();
    for (const key of ['port', 'starboard']) {
      const d = drones[key];
      if (!d.active || !d.mesh) continue;
      d.mesh.rotation.z = currentBank;
      d.mesh.position.x = d.side * 3.05 + Math.sin(elapsedSec * 2.2 + d.side) * 0.14;
      d.mesh.position.y = 0.42 + Math.cos(elapsedSec * 2.8 + d.side) * 0.12;
      if (d.beamT > 0) {
        d.beamT = Math.max(0, d.beamT - dt);
        if (d.interceptBeam) d.interceptBeam.visible = d.beamT > 0;
      }
    }

    // Auto-intercept incoming enemy torpedoes/bolts when wingmen are online
    if ((drones.port.active || drones.starboard.active) && now - lastInterceptAt > 1800) {
      const bolts = (typeof window !== 'undefined' && Array.isArray(window.activeEnemyProjectiles)) ? window.activeEnemyProjectiles : [];
      for (const b of bolts) {
        if (!b || !b.active || !b.mesh) continue;
        if (camera && b.mesh.position.distanceTo(camera.position) < 28) {
          b.active = false;
          b.mesh.visible = false;
          lastInterceptAt = now;
          const shooter = drones.port.active ? drones.port : drones.starboard;
          shooter.beamT = 0.26;
          if (shooter.interceptBeam) shooter.interceptBeam.visible = true;
          onToast('🛸 WINGMAN INTERCEPTED INCOMING ENEMY TORPEDO!', 1500);
          break;
        }
      }
    }

    updateWeakPointBrackets();
    updateHudStatus(combo);
  }

  return {
    HERO_STARFIGHTERS,
    buildHeroStarfighterMesh,
    selectShip,
    cycleShip,
    setFireDecals,
    triggerFirePulse: (sec = 0.35) => { fireDecalHold = Math.max(fireDecalHold, sec); setFireDecals(true); },
    forceDeployDrones: (comboVal) => {
      if (comboVal >= 6) deployDrone('port');
      if (comboVal >= 12) deployDrone('starboard');
    },
    triggerDemoIntercept: () => {
      const shooter = drones.port.active ? drones.port : (drones.starboard.active ? drones.starboard : null);
      if (shooter) {
        shooter.beamT = 0.45;
        if (shooter.interceptBeam) shooter.interceptBeam.visible = true;
        onToast('🛸 WINGMAN INTERCEPTED INCOMING ENEMY TORPEDO!', 1600);
      }
    },
    triggerDemoSacrifice: () => {
      if (drones.starboard.active) return sacrificeDrone('starboard');
      if (drones.port.active) return sacrificeDrone('port');
      return false;
    },
    setBankDemo: (rad) => { currentBank = Math.max(-MAX_BANK_RAD, Math.min(MAX_BANK_RAD, rad)); },
    getActiveShip: () => HERO_STARFIGHTERS[currentShipIdx],
    getDronesState: () => ({ port: drones.port.active, starboard: drones.starboard.active }),
    update
  };
}
