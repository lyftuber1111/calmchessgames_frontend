var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res, err) => function __init() {
  if (err) throw err[0];
  try {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  } catch (e) {
    throw err = [e], e;
  }
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// src/sectors.ts
function getSectorConfig(sectorNumber) {
  if (sectorNumber <= SECTORS.length) {
    return SECTORS[Math.max(0, sectorNumber - 1)];
  }
  const base = SECTORS[(sectorNumber - 1) % SECTORS.length];
  const overdriveTier = sectorNumber - SECTORS.length;
  return {
    ...base,
    index: sectorNumber,
    code: `OVERDRIVE ${String(overdriveTier).padStart(2, "0")}`,
    name: `${base.name} // OMEGA`,
    speedMult: 1.6 + overdriveTier * 0.08,
    bossName: `${base.bossName} OMEGA`
  };
}
function pickUpgradeChoices(owned, count = 3) {
  const unowned = OVERCLOCK_UPGRADES.filter((u) => !owned.has(u.id));
  const pool = unowned.length >= count ? [...unowned] : [...OVERCLOCK_UPGRADES];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}
var SECTORS, OVERCLOCK_UPGRADES;
var init_sectors = __esm({
  "src/sectors.ts"() {
    SECTORS = [
      {
        index: 1,
        code: "SECTOR 01",
        name: "OUTER CAUSEWAY",
        speedMult: 1,
        fogColor: 263956,
        fogDensity: 86e-4,
        bgColor: 263956,
        accentColor: 61695,
        secondaryColor: 16719758,
        bossName: "AEGIS DREADNOUGHT",
        curveAmp: 1
      },
      {
        index: 2,
        code: "SECTOR 02",
        name: "ORBITAL RAIL-YARD",
        speedMult: 1.15,
        fogColor: 330527,
        fogDensity: 88e-4,
        bgColor: 330527,
        accentColor: 16752128,
        secondaryColor: 58879,
        bossName: "HYPERION RAIL-CARRIER",
        curveAmp: 1.45
      },
      {
        index: 3,
        code: "SECTOR 03",
        name: "AEGIS SKY-BRIDGE",
        speedMult: 1.3,
        fogColor: 788256,
        fogDensity: 85e-4,
        bgColor: 722461,
        accentColor: 10378495,
        secondaryColor: 61695,
        bossName: "OBSIDIAN TWIN-VALKYRIES",
        curveAmp: 1.8
      },
      {
        index: 4,
        code: "SECTOR 04",
        name: "DREADNOUGHT DRYDOCK",
        speedMult: 1.45,
        fogColor: 1443088,
        fogDensity: 9e-3,
        bgColor: 1311758,
        accentColor: 16722541,
        secondaryColor: 16752128,
        bossName: "FORGE-TITAN LEVIATHAN",
        curveAmp: 2.1
      },
      {
        index: 5,
        code: "SECTOR 05",
        name: "SINGULARITY SPIRE",
        speedMult: 1.6,
        fogColor: 197900,
        fogDensity: 82e-4,
        bgColor: 197900,
        accentColor: 61695,
        secondaryColor: 16758528,
        bossName: "SINGULARITY SOVEREIGN",
        curveAmp: 2.35
      }
    ];
    OVERCLOCK_UPGRADES = [
      {
        id: "cryo_drift",
        name: "CRYO-DRIFT VENTS",
        tag: "THERMAL",
        description: "Dodging cools 75% Spread heat & boosts passive cooling by 35%."
      },
      {
        id: "tri_beam",
        name: "TRI-BEAM RAIL",
        tag: "ORDNANCE",
        description: "Widens piercing Rail Gun beam by 70% & increases Rail damage by 30%."
      },
      {
        id: "ricochet_buckler",
        name: "RICOCHET BUCKLER",
        tag: "DEFENSE",
        description: "Shield Deflect chains cyan lances to 2 nearby enemies & +1 max Shield."
      },
      {
        id: "twin_wingman",
        name: "TWIN WINGMAN PROTOCOL",
        tag: "DRONES",
        description: "Deploys dual autonomous cyan escort drones firing synced plasma bolts."
      }
    ];
  }
});

// src/sectorHologram.ts
import * as THREE from "three";
function ensureCcw(pts) {
  const vecs = pts.map((p) => new THREE.Vector2(p.x, p.y));
  return THREE.ShapeUtils.isClockWise(vecs) ? [...pts].reverse() : pts;
}
function ensureCw(pts) {
  const vecs = pts.map((p) => new THREE.Vector2(p.x, p.y));
  return THREE.ShapeUtils.isClockWise(vecs) ? pts : [...pts].reverse();
}
function shapeFromPts(pts, holes) {
  const ccw = ensureCcw(pts);
  const s = new THREE.Shape();
  s.moveTo(ccw[0].x, ccw[0].y);
  for (let i = 1; i < ccw.length; i++) {
    s.lineTo(ccw[i].x, ccw[i].y);
  }
  s.closePath();
  if (holes) {
    for (const hPts of holes) {
      const cw = ensureCw(hPts);
      const hole = new THREE.Path();
      hole.moveTo(cw[0].x, cw[0].y);
      for (let i = 1; i < cw.length; i++) {
        hole.lineTo(cw[i].x, cw[i].y);
      }
      hole.closePath();
      s.holes.push(hole);
    }
  }
  return s;
}
function rectShape(x, y, w, h) {
  return shapeFromPts([
    { x, y },
    { x: x + w, y },
    { x: x + w, y: y + h },
    { x, y: y + h }
  ]);
}
function sampleArc(cx, cy, rx, ry, a0, a1, segs) {
  const pts = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const a = a0 + (a1 - a0) * t;
    pts.push({ x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry });
  }
  return pts;
}
function ribbonShape(spine, halfW = HALF_S) {
  const n = spine.length;
  const left = [];
  const right = [];
  for (let i = 0; i < n; i++) {
    let tx = 0;
    let ty = 0;
    if (i > 0) {
      const dx = spine[i].x - spine[i - 1].x;
      const dy = spine[i].y - spine[i - 1].y;
      const len = Math.hypot(dx, dy) || 1;
      tx += dx / len;
      ty += dy / len;
    }
    if (i < n - 1) {
      const dx = spine[i + 1].x - spine[i].x;
      const dy = spine[i + 1].y - spine[i].y;
      const len = Math.hypot(dx, dy) || 1;
      tx += dx / len;
      ty += dy / len;
    }
    const tLen = Math.hypot(tx, ty) || 1;
    tx /= tLen;
    ty /= tLen;
    const nx = -ty;
    const ny = tx;
    let miterScale = 1;
    if (i > 0 && i < n - 1) {
      const dx = spine[i + 1].x - spine[i].x;
      const dy = spine[i + 1].y - spine[i].y;
      const len = Math.hypot(dx, dy) || 1;
      const segNx = -dy / len;
      const segNy = dx / len;
      const dot = nx * segNx + ny * segNy;
      if (dot > 0.45) {
        miterScale = Math.min(1.45, 1 / dot);
      }
    }
    const off = halfW * miterScale;
    left.push({ x: spine[i].x + nx * off, y: spine[i].y + ny * off });
    right.push({ x: spine[i].x - nx * off, y: spine[i].y - ny * off });
  }
  return shapeFromPts([...left, ...right.reverse()]);
}
function stadiumContour(x0, y0, x1, y1, rx, ry, segs = 10) {
  const pts = [];
  pts.push(...sampleArc(x1 - rx, y0 + ry, rx, ry, -Math.PI * 0.5, 0, segs));
  pts.push(...sampleArc(x1 - rx, y1 - ry, rx, ry, 0, Math.PI * 0.5, segs));
  pts.push(...sampleArc(x0 + rx, y1 - ry, rx, ry, Math.PI * 0.5, Math.PI, segs));
  pts.push(...sampleArc(x0 + rx, y0 + ry, rx, ry, Math.PI, Math.PI * 1.5, segs));
  return pts;
}
function buildDContour(w, h, s) {
  const r = Math.min(w * 0.52, h * 0.5);
  const outer = [
    { x: 0, y: 0 },
    ...sampleArc(w - r, r, r, r, -Math.PI * 0.5, 0, 10),
    ...sampleArc(w - r, h - r, r, r, 0, Math.PI * 0.5, 10),
    { x: 0, y: h }
  ];
  const ir = Math.max(0.05, r - s);
  const inner = [
    { x: s, y: s },
    ...sampleArc(w - s - ir, s + ir, ir, ir, -Math.PI * 0.5, 0, 10),
    ...sampleArc(w - s - ir, h - s - ir, ir, ir, 0, Math.PI * 0.5, 10),
    { x: s, y: h - s }
  ];
  return shapeFromPts(outer, [inner]);
}
function buildOvalRing(w, h, s) {
  const rx = w * 0.5;
  const ry = Math.min(h * 0.36, rx);
  const outer = stadiumContour(0, 0, w, h, rx, ry, 10);
  const irx = Math.max(0.05, rx - s);
  const iry = Math.max(0.05, ry - s);
  const inner = stadiumContour(s, s, w - s, h - s, irx, iry, 10);
  return shapeFromPts(outer, [inner]);
}
function buildLoopBowl(x0, y0, x1, y1, s) {
  const h = y1 - y0;
  const w = x1 - x0;
  const r = Math.min(h * 0.5, w * 0.55);
  const outer = [
    { x: x0, y: y0 },
    ...sampleArc(x1 - r, y0 + r, r, r, -Math.PI * 0.5, 0, 9),
    ...sampleArc(x1 - r, y1 - r, r, r, 0, Math.PI * 0.5, 9),
    { x: x0, y: y1 }
  ];
  const ir = Math.max(0.04, r - s);
  const inner = [
    { x: x0 + s, y: y0 + s },
    ...sampleArc(x1 - s - ir, y0 + s + ir, ir, ir, -Math.PI * 0.5, 0, 9),
    ...sampleArc(x1 - s - ir, y1 - s - ir, ir, ir, 0, Math.PI * 0.5, 9),
    { x: x0 + s, y: y1 - s }
  ];
  return shapeFromPts(outer, [inner]);
}
function buildS() {
  const w = 0.68;
  const rx = (w - STROKE) * 0.5;
  const ry = (0.5 - HALF_S) * 0.5;
  const cx = w * 0.5;
  const topCy = 0.5 + ry;
  const botCy = 0.5 - ry;
  const upper = sampleArc(cx, topCy, rx, ry, 0.34, Math.PI * 1.5, 16);
  const lower = sampleArc(cx, botCy, rx, ry, Math.PI * 0.5, -Math.PI * 0.88, 16);
  return [ribbonShape([...upper, ...lower.slice(1)])];
}
function buildC() {
  const w = 0.7;
  const cx = w * 0.52;
  const rx = w * 0.52 - HALF_S;
  const ry = 0.5 - HALF_S;
  const pts = sampleArc(cx, 0.5, rx, ry, 0.45, Math.PI * 2 - 0.45, 22);
  return [ribbonShape(pts)];
}
function buildG() {
  const w = 0.74;
  const cx = w * 0.5;
  const rx = w * 0.5 - HALF_S;
  const ry = 0.5 - HALF_S;
  const arcPts = sampleArc(cx, 0.5, rx, ry, 0.48, Math.PI * 1.94, 22);
  const rightX = cx + rx;
  const midY = 0.46;
  return [
    ribbonShape(arcPts),
    rectShape(cx - 0.02, midY - HALF_S, rightX + HALF_S - (cx - 0.02), STROKE),
    rectShape(rightX - HALF_S, 0.14, STROKE, midY - 0.14)
  ];
}
function buildU() {
  const w = 0.72;
  const rx = (w - STROKE) * 0.5;
  const cx = w * 0.5;
  const cy = rx + HALF_S;
  const pts = [
    { x: HALF_S, y: 1 },
    ...sampleArc(cx, cy, rx, rx, Math.PI, Math.PI * 2, 16),
    { x: w - HALF_S, y: 1 }
  ];
  return [ribbonShape(pts)];
}
function buildJ() {
  const w = 0.58;
  const rx = (w - STROKE) * 0.5;
  const cx = w * 0.5;
  const cy = rx + HALF_S;
  const pts = [
    { x: w - HALF_S, y: 1 },
    ...sampleArc(cx, cy, rx, rx, 0, -Math.PI * 0.92, 14)
  ];
  return [ribbonShape(pts)];
}
function build2() {
  const w = 0.68;
  const cx = w * 0.5;
  const rx = (w - STROKE) * 0.5;
  const ry = 0.22;
  const cy = 1 - HALF_S - ry;
  const arc = sampleArc(cx, cy, rx, ry, Math.PI * 0.96, -0.32, 16);
  const diag = [
    ...arc,
    { x: HALF_S + 0.02, y: HALF_S + 0.02 }
  ];
  return [
    ribbonShape(diag),
    rectShape(0, 0, w, STROKE)
  ];
}
function build3() {
  const w = 0.68;
  const cx = w * 0.48;
  const rxTop = w * 0.5 - HALF_S;
  const rxBot = w * 0.52 - HALF_S;
  const ryTop = 0.21;
  const ryBot = 0.23;
  const topCy = 1 - HALF_S - ryTop;
  const botCy = HALF_S + ryBot;
  const upper = sampleArc(cx, topCy, rxTop, ryTop, Math.PI * 0.88, -Math.PI * 0.5, 14);
  const lower = sampleArc(cx, botCy, rxBot, ryBot, Math.PI * 0.5, -Math.PI * 0.92, 14);
  return [ribbonShape(upper), ribbonShape(lower)];
}
function build5() {
  const w = 0.68;
  const cx = w * 0.48;
  const rx = w * 0.52 - HALF_S;
  const ry = 0.25;
  const cy = HALF_S + ry;
  const arc = sampleArc(cx, cy, rx, ry, Math.PI * 0.72, -Math.PI * 0.92, 16);
  return [
    rectShape(0.04, 1 - STROKE, w - 0.08, STROKE),
    rectShape(0.04, 0.52, STROKE, 0.48),
    ribbonShape([{ x: 0.04 + HALF_S, y: 0.56 }, ...arc])
  ];
}
function build6() {
  const w = 0.68;
  const bowlH = 0.58;
  const bowl = buildOvalRing(w, bowlH, STROKE * 0.92);
  const spine = [
    { x: HALF_S, y: bowlH * 0.5 },
    ...sampleArc(w * 0.52, 0.64, w * 0.52 - HALF_S, 0.36 - HALF_S, Math.PI, 0.28, 14)
  ];
  return [bowl, ribbonShape(spine)];
}
function build8() {
  const w = 0.68;
  const topBowl = buildOvalRing(w - 0.04, 0.53, STROKE * 0.9);
  const shiftShape = (shape, dx, dy) => {
    const outer = shape.getPoints(1).map((p) => ({ x: p.x + dx, y: p.y + dy }));
    const holes = shape.holes.map((h) => h.getPoints(1).map((p) => ({ x: p.x + dx, y: p.y + dy })));
    return shapeFromPts(outer, holes);
  };
  const botBowl = buildOvalRing(w, 0.56, STROKE * 0.92);
  return [botBowl, shiftShape(topBowl, 0.02, 0.47)];
}
function build9() {
  const w = 0.68;
  const bowlH = 0.58;
  const rawBowl = buildOvalRing(w, bowlH, STROKE * 0.92);
  const outer = rawBowl.getPoints(1).map((p) => ({ x: p.x, y: p.y + (1 - bowlH) }));
  const holes = rawBowl.holes.map((h) => h.getPoints(1).map((p) => ({ x: p.x, y: p.y + (1 - bowlH) })));
  const topBowl = shapeFromPts(outer, holes);
  const spine = [
    { x: w - HALF_S, y: 1 - bowlH * 0.5 },
    ...sampleArc(w * 0.48, 0.36, w * 0.52 - HALF_S, 0.36 - HALF_S, 0, -Math.PI + 0.28, 14)
  ];
  return [topBowl, ribbonShape(spine)];
}
function build3DSansSerifTextGeometry(label, letterHeight = 1.65, depth = 0.26, options) {
  const lh = options?.letterHeight ?? letterHeight;
  const d = options?.depth ?? depth;
  const bevelSegments = options?.bevelSegments ?? 2;
  const upper = label.toUpperCase();
  const tracking = 0.13;
  const shapes = [];
  let cursorX = 0;
  for (let i = 0; i < upper.length; i++) {
    const ch = upper[i];
    const def = GLYPHS[ch] ?? GLYPHS[" "];
    const glyphShapes = def.build();
    for (const s of glyphShapes) {
      const outer = s.getPoints(1).map((p) => ({
        x: (p.x + cursorX) * lh,
        y: p.y * lh
      }));
      const holes = s.holes.map(
        (h) => h.getPoints(1).map((p) => ({
          x: (p.x + cursorX) * lh,
          y: p.y * lh
        }))
      );
      shapes.push(shapeFromPts(outer, holes));
    }
    cursorX += def.width + (i < upper.length - 1 ? tracking : 0);
  }
  const geo = new THREE.ExtrudeGeometry(shapes, {
    depth: d,
    bevelEnabled: true,
    bevelThickness: 0.028,
    bevelSize: 0.022,
    bevelSegments,
    curveSegments: 1
  });
  geo.computeBoundingBox();
  if (geo.boundingBox) {
    const cx = (geo.boundingBox.min.x + geo.boundingBox.max.x) * 0.5;
    const cy = (geo.boundingBox.min.y + geo.boundingBox.max.y) * 0.5;
    const cz = (geo.boundingBox.min.z + geo.boundingBox.max.z) * 0.5;
    geo.translate(-cx, -cy, -cz);
  }
  geo.computeVertexNormals();
  return geo;
}
function createHologramMaterials(cyanHex = HOLOGRAM_CYAN_HEX) {
  const holoFaceMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(cyanHex) },
      uOpacity: { value: 0 },
      uTime: { value: 0 }
    },
    vertexShader: (
      /* glsl */
      `
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `
    ),
    fragmentShader: (
      /* glsl */
      `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uTime;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;
      void main() {
        float ndv = abs(dot(normalize(vNormalView), normalize(vViewDir)));
        float fresnel = pow(1.0 - clamp(ndv, 0.0, 1.0), 1.8);
        float scan = 0.84 + 0.16 * sin(vLocalPos.y * 26.0 - uTime * 9.0);
        vec3 col = mix(uColor * 0.92, vec3(0.55, 1.25, 1.38), fresnel * 0.72) * scan;
        float alpha = uOpacity * (0.72 + fresnel * 0.26) * scan;
        gl_FragColor = vec4(col, alpha);
      }
    `
    ),
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    fog: false
  });
  const holoEdgeMat = new THREE.LineBasicMaterial({
    color: new THREE.Color(0, 1.32, 1.48),
    transparent: true,
    depthWrite: false,
    opacity: 0,
    fog: false
  });
  const ringPrimaryMat = new THREE.MeshBasicMaterial({
    color: cyanHex,
    transparent: true,
    depthWrite: false,
    opacity: 0,
    fog: false
  });
  const ringSecondaryMat = new THREE.MeshBasicMaterial({
    color: 6486271,
    transparent: true,
    depthWrite: false,
    opacity: 0,
    fog: false
  });
  return { holoFaceMat, holoEdgeMat, ringPrimaryMat, ringSecondaryMat };
}
var HOLOGRAM_HOLD_SECONDS, HOLOGRAM_FADE_SECONDS, HOLOGRAM_TOTAL_SECONDS, HOLOGRAM_SPIN_RATE_SCALE, HOLOGRAM_CAMERA_Z_DIST, HOLOGRAM_CYAN_HEX, HOLOGRAM_PARK_Y, STROKE, HALF_S, GLYPHS;
var init_sectorHologram = __esm({
  "src/sectorHologram.ts"() {
    HOLOGRAM_HOLD_SECONDS = 2.5;
    HOLOGRAM_FADE_SECONDS = 0.5;
    HOLOGRAM_TOTAL_SECONDS = HOLOGRAM_HOLD_SECONDS + HOLOGRAM_FADE_SECONDS;
    HOLOGRAM_SPIN_RATE_SCALE = 0.97;
    HOLOGRAM_CAMERA_Z_DIST = 4;
    HOLOGRAM_CYAN_HEX = 61695;
    HOLOGRAM_PARK_Y = -1e4;
    STROKE = 0.175;
    HALF_S = STROKE * 0.5;
    GLYPHS = {
      " ": { width: 0.36, build: () => [] },
      "-": { width: 0.48, build: () => [rectShape(0.04, 0.5 - HALF_S, 0.4, STROKE)] },
      "/": {
        width: 0.52,
        build: () => [
          shapeFromPts([
            { x: 0, y: 0 },
            { x: 0.16, y: 0 },
            { x: 0.52, y: 1 },
            { x: 0.36, y: 1 }
          ])
        ]
      },
      A: {
        width: 0.76,
        build: () => [
          shapeFromPts(
            [
              { x: 0, y: 0 },
              { x: 0.18, y: 0 },
              { x: 0.25, y: 0.22 },
              { x: 0.51, y: 0.22 },
              { x: 0.58, y: 0 },
              { x: 0.76, y: 0 },
              { x: 0.47, y: 1 },
              { x: 0.29, y: 1 }
            ],
            [
              [
                { x: 0.3, y: 0.38 },
                { x: 0.46, y: 0.38 },
                { x: 0.38, y: 0.74 }
              ]
            ]
          )
        ]
      },
      B: {
        width: 0.7,
        build: () => [
          buildLoopBowl(0, 0, 0.7, 0.55, STROKE * 0.9),
          buildLoopBowl(0, 0.44, 0.66, 1, STROKE * 0.9)
        ]
      },
      C: { width: 0.7, build: buildC },
      D: { width: 0.72, build: () => [buildDContour(0.72, 1, STROKE)] },
      E: {
        width: 0.64,
        build: () => [
          rectShape(0, 0, STROKE, 1),
          rectShape(0, 1 - STROKE, 0.64, STROKE),
          rectShape(0, 0.5 - HALF_S, 0.54, STROKE),
          rectShape(0, 0, 0.64, STROKE)
        ]
      },
      F: {
        width: 0.62,
        build: () => [
          rectShape(0, 0, STROKE, 1),
          rectShape(0, 1 - STROKE, 0.62, STROKE),
          rectShape(0, 0.5 - HALF_S, 0.52, STROKE)
        ]
      },
      G: { width: 0.74, build: buildG },
      H: {
        width: 0.72,
        build: () => [
          rectShape(0, 0, STROKE, 1),
          rectShape(0.72 - STROKE, 0, STROKE, 1),
          rectShape(0, 0.5 - HALF_S, 0.72, STROKE)
        ]
      },
      I: { width: 0.24, build: () => [rectShape(0.03, 0, STROKE, 1)] },
      J: { width: 0.58, build: buildJ },
      K: {
        width: 0.7,
        build: () => [
          rectShape(0, 0, STROKE, 1),
          shapeFromPts([
            { x: STROKE * 0.75, y: 0.44 },
            { x: 0.5, y: 1 },
            { x: 0.7, y: 1 },
            { x: STROKE * 0.95, y: 0.36 }
          ]),
          shapeFromPts([
            { x: 0.22, y: 0.54 },
            { x: 0.36, y: 0.64 },
            { x: 0.7, y: 0 },
            { x: 0.5, y: 0 }
          ])
        ]
      },
      L: {
        width: 0.6,
        build: () => [
          rectShape(0, 0, STROKE, 1),
          rectShape(0, 0, 0.6, STROKE)
        ]
      },
      M: {
        width: 0.86,
        build: () => [
          rectShape(0, 0, STROKE, 1),
          rectShape(0.86 - STROKE, 0, STROKE, 1),
          shapeFromPts([
            { x: 0, y: 1 },
            { x: 0.18, y: 1 },
            { x: 0.43, y: 0.34 },
            { x: 0.68, y: 1 },
            { x: 0.86, y: 1 },
            { x: 0.51, y: 0.16 },
            { x: 0.35, y: 0.16 }
          ])
        ]
      },
      N: {
        width: 0.74,
        build: () => [
          rectShape(0, 0, STROKE, 1),
          rectShape(0.74 - STROKE, 0, STROKE, 1),
          shapeFromPts([
            { x: 0, y: 1 },
            { x: 0.19, y: 1 },
            { x: 0.74, y: 0 },
            { x: 0.55, y: 0 }
          ])
        ]
      },
      O: { width: 0.76, build: () => [buildOvalRing(0.76, 1, STROKE)] },
      P: {
        width: 0.68,
        build: () => [
          rectShape(0, 0, STROKE, 1),
          buildLoopBowl(0, 0.42, 0.68, 1, STROKE * 0.92)
        ]
      },
      Q: {
        width: 0.78,
        build: () => [
          buildOvalRing(0.76, 1, STROKE),
          shapeFromPts([
            { x: 0.46, y: 0.24 },
            { x: 0.58, y: 0.32 },
            { x: 0.8, y: -0.04 },
            { x: 0.66, y: -0.04 }
          ])
        ]
      },
      R: {
        width: 0.7,
        build: () => [
          rectShape(0, 0, STROKE, 1),
          buildLoopBowl(0, 0.43, 0.68, 1, STROKE * 0.92),
          shapeFromPts([
            { x: 0.34, y: 0.48 },
            { x: 0.51, y: 0.48 },
            { x: 0.72, y: 0 },
            { x: 0.53, y: 0 }
          ])
        ]
      },
      S: { width: 0.68, build: buildS },
      T: {
        width: 0.68,
        build: () => [
          rectShape(0, 1 - STROKE, 0.68, STROKE),
          rectShape(0.34 - HALF_S, 0, STROKE, 1)
        ]
      },
      U: { width: 0.72, build: buildU },
      V: {
        width: 0.74,
        build: () => [
          shapeFromPts([
            { x: 0, y: 1 },
            { x: 0.19, y: 1 },
            { x: 0.37, y: 0.26 },
            { x: 0.55, y: 1 },
            { x: 0.74, y: 1 },
            { x: 0.46, y: 0 },
            { x: 0.28, y: 0 }
          ])
        ]
      },
      W: {
        width: 0.96,
        build: () => [
          shapeFromPts([
            { x: 0, y: 1 },
            { x: 0.17, y: 1 },
            { x: 0.28, y: 0.3 },
            { x: 0.41, y: 1 },
            { x: 0.55, y: 1 },
            { x: 0.68, y: 0.3 },
            { x: 0.79, y: 1 },
            { x: 0.96, y: 1 },
            { x: 0.77, y: 0 },
            { x: 0.6, y: 0 },
            { x: 0.48, y: 0.64 },
            { x: 0.36, y: 0 },
            { x: 0.19, y: 0 }
          ])
        ]
      },
      X: {
        width: 0.72,
        build: () => [
          shapeFromPts([
            { x: 0, y: 1 },
            { x: 0.2, y: 1 },
            { x: 0.72, y: 0 },
            { x: 0.52, y: 0 }
          ]),
          shapeFromPts([
            { x: 0.52, y: 1 },
            { x: 0.72, y: 1 },
            { x: 0.2, y: 0 },
            { x: 0, y: 0 }
          ])
        ]
      },
      Y: {
        width: 0.72,
        build: () => [
          rectShape(0.36 - HALF_S, 0, STROKE, 0.52),
          shapeFromPts([
            { x: 0, y: 1 },
            { x: 0.2, y: 1 },
            { x: 0.36, y: 0.56 },
            { x: 0.52, y: 1 },
            { x: 0.72, y: 1 },
            { x: 0.44, y: 0.42 },
            { x: 0.28, y: 0.42 }
          ])
        ]
      },
      Z: {
        width: 0.66,
        build: () => [
          rectShape(0, 1 - STROKE, 0.66, STROKE),
          rectShape(0, 0, 0.66, STROKE),
          shapeFromPts([
            { x: 0.46, y: 1 - STROKE * 0.2 },
            { x: 0.66, y: 1 - STROKE * 0.2 },
            { x: 0.2, y: STROKE * 0.2 },
            { x: 0, y: STROKE * 0.2 }
          ])
        ]
      },
      "0": { width: 0.66, build: () => [buildOvalRing(0.66, 1, STROKE)] },
      "1": {
        width: 0.44,
        build: () => [
          rectShape(0.22, 0, STROKE, 1),
          shapeFromPts([
            { x: 0.04, y: 0.74 },
            { x: 0.24, y: 1 },
            { x: 0.34, y: 1 },
            { x: 0.14, y: 0.66 }
          ])
        ]
      },
      "2": { width: 0.68, build: build2 },
      "3": { width: 0.68, build: build3 },
      "4": {
        width: 0.72,
        build: () => [
          rectShape(0.44, 0, STROKE, 1),
          rectShape(0, 0.26, 0.72, STROKE),
          shapeFromPts([
            { x: 0, y: 0.26 },
            { x: 0.18, y: 0.26 },
            { x: 0.56, y: 1 },
            { x: 0.4, y: 1 }
          ])
        ]
      },
      "5": { width: 0.68, build: build5 },
      "6": { width: 0.68, build: build6 },
      "7": {
        width: 0.66,
        build: () => [
          rectShape(0, 1 - STROKE, 0.66, STROKE),
          shapeFromPts([
            { x: 0.46, y: 1 - STROKE * 0.2 },
            { x: 0.66, y: 1 - STROKE * 0.2 },
            { x: 0.3, y: 0 },
            { x: 0.11, y: 0 }
          ])
        ]
      },
      "8": { width: 0.68, build: build8 },
      "9": { width: 0.68, build: build9 }
    };
  }
});

// pools/hologramPool.ts
import * as THREE2 from "three";
function createHologramPoolConfig(deviceType, label) {
  const profile = DEVICE_HOLOGRAM_PROFILES[deviceType] ?? DEVICE_HOLOGRAM_PROFILES.desktop;
  return {
    poolFile: HOLOGRAM_POOL_FILE,
    label,
    prewarmSectors: DEFAULT_SECTOR_HOLOGRAM_LABELS,
    overdriveSlotCount: profile.overdriveSlotCount,
    bevelSegments: profile.bevelSegments,
    ringSegments: profile.ringSegments,
    cameraZDist: profile.cameraZDist,
    spinRateScale: profile.spinRateScale,
    holdSeconds: profile.holdSeconds,
    fadeSeconds: profile.fadeSeconds,
    cyanHex: profile.cyanHex
  };
}
function createHologramPoolForDevice(scene, deviceType, initialConfig) {
  return new HologramAnimationPool(scene, deviceType, initialConfig);
}
var HOLOGRAM_POOL_FILE, HOLOGRAM_POOL_PARK_Y, DEFAULT_SECTOR_HOLOGRAM_LABELS, DEVICE_HOLOGRAM_PROFILES, HologramAnimationPool;
var init_hologramPool = __esm({
  "pools/hologramPool.ts"() {
    init_sectorHologram();
    HOLOGRAM_POOL_FILE = "pools/hologramPool.ts";
    HOLOGRAM_POOL_PARK_Y = HOLOGRAM_PARK_Y;
    DEFAULT_SECTOR_HOLOGRAM_LABELS = [
      "SECTOR 01",
      "SECTOR 02",
      "SECTOR 03",
      "SECTOR 04",
      "SECTOR 05"
    ];
    DEVICE_HOLOGRAM_PROFILES = {
      desktop: {
        bevelSegments: 2,
        ringSegments: 48,
        cameraZDist: HOLOGRAM_CAMERA_Z_DIST,
        spinRateScale: HOLOGRAM_SPIN_RATE_SCALE,
        holdSeconds: HOLOGRAM_HOLD_SECONDS,
        fadeSeconds: HOLOGRAM_FADE_SECONDS,
        cyanHex: HOLOGRAM_CYAN_HEX,
        overdriveSlotCount: 1
      },
      mobile: {
        bevelSegments: 1,
        ringSegments: 32,
        cameraZDist: 4,
        spinRateScale: HOLOGRAM_SPIN_RATE_SCALE,
        holdSeconds: HOLOGRAM_HOLD_SECONDS,
        fadeSeconds: HOLOGRAM_FADE_SECONDS,
        cyanHex: HOLOGRAM_CYAN_HEX,
        overdriveSlotCount: 1
      },
      vr: {
        bevelSegments: 2,
        ringSegments: 48,
        cameraZDist: 4.2,
        spinRateScale: HOLOGRAM_SPIN_RATE_SCALE,
        holdSeconds: HOLOGRAM_HOLD_SECONDS,
        fadeSeconds: HOLOGRAM_FADE_SECONDS,
        cyanHex: HOLOGRAM_CYAN_HEX,
        overdriveSlotCount: 1
      },
      ar: {
        bevelSegments: 1,
        ringSegments: 32,
        cameraZDist: 4,
        spinRateScale: HOLOGRAM_SPIN_RATE_SCALE,
        holdSeconds: HOLOGRAM_HOLD_SECONDS,
        fadeSeconds: HOLOGRAM_FADE_SECONDS,
        cyanHex: HOLOGRAM_CYAN_HEX,
        overdriveSlotCount: 1
      }
    };
    HologramAnimationPool = class {
      poolFile = HOLOGRAM_POOL_FILE;
      deviceType;
      poolRoot = new THREE2.Group();
      materials;
      sharedBandGeo;
      sharedHaloGeo;
      slotsByLabel = /* @__PURE__ */ new Map();
      allSlots = [];
      bevelSegments;
      activeSlot = null;
      viewportAspect = 16 / 9;
      targetCamDist;
      holdSeconds;
      fadeSeconds;
      totalSeconds;
      spinRateScale;
      spinSpeed;
      elapsed = 0;
      // Zero-GC scratch math objects reused every frame
      scratchForward = new THREE2.Vector3();
      scratchWorldPos = new THREE2.Vector3();
      scratchToCam = new THREE2.Vector3();
      scratchCamForward = new THREE2.Vector3();
      scratchCamUp = new THREE2.Vector3();
      scratchWorldQuat = new THREE2.Quaternion();
      constructor(scene, deviceType, initialConfig) {
        this.deviceType = deviceType;
        this.bevelSegments = initialConfig.bevelSegments;
        this.targetCamDist = initialConfig.cameraZDist;
        this.holdSeconds = initialConfig.holdSeconds;
        this.fadeSeconds = initialConfig.fadeSeconds;
        this.totalSeconds = initialConfig.holdSeconds + initialConfig.fadeSeconds;
        this.spinRateScale = initialConfig.spinRateScale;
        this.spinSpeed = Math.PI * 2 / this.totalSeconds * this.spinRateScale;
        this.poolRoot.name = `HologramAnimationPool_${deviceType}`;
        scene.add(this.poolRoot);
        this.materials = createHologramMaterials(initialConfig.cyanHex);
        const ringSegs = initialConfig.ringSegments;
        this.sharedBandGeo = new THREE2.TorusGeometry(6.4, 0.045, 6, ringSegs);
        this.sharedHaloGeo = new THREE2.TorusGeometry(7.1, 0.028, 6, ringSegs);
        for (const label of initialConfig.prewarmSectors) {
          this.allocateSlot(label);
        }
      }
      allocateSlot(rawLabel) {
        const key = rawLabel.trim().toUpperCase();
        const existing = this.slotsByLabel.get(key);
        if (existing) return existing;
        const textGeo = build3DSansSerifTextGeometry(key, 1.65, 0.28, {
          bevelSegments: this.bevelSegments
        });
        const edgesGeo = new THREE2.EdgesGeometry(textGeo, 24);
        textGeo.computeBoundingBox();
        const width = textGeo.boundingBox ? textGeo.boundingBox.max.x - textGeo.boundingBox.min.x : 10;
        const posAttr = textGeo.getAttribute("position");
        const triCount = textGeo.index ? Math.floor(textGeo.index.count / 3) : posAttr ? Math.floor(posAttr.count / 3) : 0;
        const root = new THREE2.Group();
        root.name = `PooledHologram_${key.replace(/\s+/g, "_")}`;
        const spinGroup = new THREE2.Group();
        const frontGroup = new THREE2.Group();
        const backGroup = new THREE2.Group();
        const ringGroup = new THREE2.Group();
        const frontMesh = new THREE2.Mesh(textGeo, this.materials.holoFaceMat);
        const frontEdges = new THREE2.LineSegments(edgesGeo, this.materials.holoEdgeMat);
        frontMesh.frustumCulled = false;
        frontEdges.frustumCulled = false;
        frontGroup.add(frontMesh, frontEdges);
        const backMesh = new THREE2.Mesh(textGeo, this.materials.holoFaceMat);
        const backEdges = new THREE2.LineSegments(edgesGeo, this.materials.holoEdgeMat);
        backMesh.frustumCulled = false;
        backEdges.frustumCulled = false;
        backGroup.add(backMesh, backEdges);
        frontGroup.rotation.y = 0;
        backGroup.rotation.y = Math.PI;
        backGroup.visible = false;
        const topRing = new THREE2.Mesh(this.sharedBandGeo, this.materials.ringPrimaryMat);
        topRing.rotation.x = Math.PI * 0.5;
        topRing.position.y = 1.42;
        const bottomRing = new THREE2.Mesh(this.sharedBandGeo, this.materials.ringPrimaryMat);
        bottomRing.rotation.x = Math.PI * 0.5;
        bottomRing.position.y = -1.42;
        const outerHalo = new THREE2.Mesh(this.sharedHaloGeo, this.materials.ringSecondaryMat);
        outerHalo.rotation.x = Math.PI * 0.5;
        outerHalo.position.y = 0;
        const targetRadius = Math.max(4.8, width * 0.56);
        const ringScale = targetRadius / 6.4;
        const outerRingRadius = 7.1 * ringScale;
        topRing.scale.setScalar(ringScale);
        bottomRing.scale.setScalar(ringScale);
        outerHalo.scale.setScalar(ringScale);
        ringGroup.add(topRing, bottomRing, outerHalo);
        spinGroup.add(frontGroup, backGroup, ringGroup);
        root.add(spinGroup);
        const slot = {
          label: key,
          active: false,
          animationSuspended: true,
          root,
          spinGroup,
          frontGroup,
          backGroup,
          ringGroup,
          topRing,
          bottomRing,
          outerHalo,
          textGeo,
          edgesGeo,
          width,
          outerRingRadius,
          triangles: triCount
        };
        this.parkSlot(slot);
        this.poolRoot.add(root);
        this.slotsByLabel.set(key, slot);
        this.allSlots.push(slot);
        return slot;
      }
      parkSlot(slot) {
        slot.active = false;
        slot.animationSuspended = true;
        slot.root.visible = false;
        slot.root.position.set(0, HOLOGRAM_POOL_PARK_Y, 0);
        slot.root.rotation.set(0, 0, 0);
        slot.root.scale.setScalar(1);
        slot.spinGroup.position.set(0, 0, 0);
        slot.spinGroup.rotation.set(0, 0, 0);
        slot.frontGroup.visible = true;
        slot.backGroup.visible = false;
      }
      applyOpacity(alpha) {
        const a = THREE2.MathUtils.clamp(alpha, 0, 1);
        this.materials.holoFaceMat.uniforms.uOpacity.value = a;
        this.materials.holoEdgeMat.opacity = a * 0.92;
        this.materials.ringPrimaryMat.opacity = a * 0.42;
        this.materials.ringSecondaryMat.opacity = a * 0.24;
      }
      /**
       * One-time GPU shader & geometry upload warmup at startup so triggering a hologram
       * mid-gameplay causes zero shader compilation or VBO upload frame spikes.
       */
      prewarmGpu(renderer, camera) {
        if (this.allSlots.length === 0) return;
        const first = this.allSlots[0];
        const prevVis = first.root.visible;
        const prevPos = first.root.position.clone();
        first.root.visible = true;
        first.root.position.set(0, 0, -20);
        this.applyOpacity(1e-3);
        try {
          renderer.compile(this.poolRoot, camera);
        } catch {
        }
        first.root.position.copy(prevPos);
        first.root.visible = prevVis;
        this.applyOpacity(0);
      }
      setViewportFit(aspect, config) {
        this.viewportAspect = aspect > 0 ? aspect : 16 / 9;
        if (config) {
          this.applyConfig(config);
        }
      }
      applyConfig(config) {
        this.targetCamDist = config.cameraZDist;
        this.holdSeconds = config.holdSeconds;
        this.fadeSeconds = config.fadeSeconds;
        this.totalSeconds = config.holdSeconds + config.fadeSeconds;
        this.spinRateScale = config.spinRateScale;
        this.spinSpeed = Math.PI * 2 / this.totalSeconds * this.spinRateScale;
        this.materials.holoFaceMat.uniforms.uColor.value.setHex(config.cyanHex);
        this.materials.ringPrimaryMat.color.setHex(config.cyanHex);
      }
      /**
       * Pulls a pre-allocated holographic level animation from the separate HologramAnimationPool.
       * Parks any previous active slot back at y = -10000 with animation suspended.
       */
      acquire(label, config) {
        if (config) {
          this.applyConfig(config);
        }
        if (this.activeSlot) {
          this.parkSlot(this.activeSlot);
          this.activeSlot = null;
        }
        const key = label.trim().toUpperCase();
        const slot = this.slotsByLabel.get(key) ?? this.allocateSlot(key);
        this.activeSlot = slot;
        slot.active = true;
        slot.animationSuspended = false;
        slot.spinGroup.position.set(0, 0, 0);
        slot.spinGroup.rotation.set(0, 0, 0);
        slot.outerHalo.rotation.z = 0;
        slot.frontGroup.visible = true;
        slot.backGroup.visible = false;
        slot.root.visible = true;
        this.elapsed = 0;
        this.materials.holoFaceMat.uniforms.uTime.value = 0;
        this.applyOpacity(1);
      }
      releaseActive() {
        if (this.activeSlot) {
          this.parkSlot(this.activeSlot);
          this.activeSlot = null;
        }
        this.elapsed = this.totalSeconds;
        this.applyOpacity(0);
      }
      suspendVisual() {
        if (this.activeSlot) {
          this.activeSlot.root.visible = false;
        }
      }
      getRemainingSeconds() {
        if (!this.activeSlot || !this.activeSlot.active) return 0;
        return Math.max(0, this.totalSeconds - this.elapsed);
      }
      update(dt, camera, suppressed) {
        const slot = this.activeSlot;
        if (!slot || !slot.active || slot.animationSuspended) {
          return;
        }
        this.elapsed += dt;
        if (this.elapsed >= this.totalSeconds) {
          this.releaseActive();
          return;
        }
        if (suppressed) {
          slot.root.visible = false;
          return;
        }
        slot.root.visible = true;
        slot.spinGroup.rotation.y += this.spinSpeed * dt;
        slot.outerHalo.rotation.z -= dt * 0.9 * this.spinRateScale;
        this.materials.holoFaceMat.uniforms.uTime.value = this.elapsed;
        slot.spinGroup.position.y = Math.sin(this.elapsed * 2.8) * 0.14;
        const perspCam = camera;
        const fovDeg = typeof perspCam.fov === "number" ? perspCam.fov : 54;
        const aspect = typeof perspCam.aspect === "number" && perspCam.aspect > 0 ? perspCam.aspect : this.viewportAspect;
        const near = typeof perspCam.near === "number" ? perspCam.near : 0.4;
        const dist = this.targetCamDist;
        const tanHalfV = Math.tan(THREE2.MathUtils.degToRad(fovDeg * 0.5));
        const tanHalfH = tanHalfV * aspect;
        const kHoriz = 0.9 * tanHalfH;
        const rMaxHoriz = dist * (kHoriz / Math.sqrt(1 + kHoriz * kHoriz));
        const halfTextW = Math.max(0.5, slot.width * 0.5);
        const ringRatio = Math.max(1, slot.outerRingRadius / halfTextW);
        const rMaxNear = Math.max(0.4, (dist - (near + 0.45)) / ringRatio);
        const halfTextH = 0.825;
        const rMaxVert = halfTextW * (0.36 * dist * tanHalfV / halfTextH);
        const fittedHalfW = Math.min(rMaxHoriz, rMaxNear, rMaxVert);
        const baseScale = fittedHalfW / halfTextW;
        camera.getWorldDirection(this.scratchCamForward);
        this.scratchCamUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
        const verticalOffset = dist * tanHalfV * 0.12;
        slot.root.position.copy(camera.position).addScaledVector(this.scratchCamForward, dist).addScaledVector(this.scratchCamUp, verticalOffset);
        slot.root.rotation.set(0, 0, 0);
        slot.root.scale.setScalar(baseScale);
        slot.root.updateMatrixWorld(true);
        slot.spinGroup.getWorldQuaternion(this.scratchWorldQuat);
        this.scratchForward.set(0, 0, 1).applyQuaternion(this.scratchWorldQuat);
        slot.spinGroup.getWorldPosition(this.scratchWorldPos);
        this.scratchToCam.subVectors(camera.position, this.scratchWorldPos);
        const facingFront = this.scratchForward.dot(this.scratchToCam) >= 0;
        slot.frontGroup.visible = facingFront;
        slot.backGroup.visible = !facingFront;
        const alpha = this.elapsed <= this.holdSeconds ? 1 : Math.max(0, 1 - (this.elapsed - this.holdSeconds) / this.fadeSeconds);
        this.applyOpacity(alpha);
      }
      getStats() {
        let active = 0;
        let parked = 0;
        let parkedAtYMinus10000 = 0;
        let totalTriangles = 0;
        const prewarmedLabels = [];
        for (const slot of this.allSlots) {
          prewarmedLabels.push(slot.label);
          totalTriangles += slot.triangles;
          if (slot.active) {
            active++;
          } else {
            parked++;
            if (slot.animationSuspended && slot.root.position.y === HOLOGRAM_POOL_PARK_Y) {
              parkedAtYMinus10000++;
            }
          }
        }
        return {
          poolFile: this.poolFile,
          deviceType: this.deviceType,
          parkY: HOLOGRAM_POOL_PARK_Y,
          separateFromGraphicsPool: true,
          total: this.allSlots.length,
          active,
          parked,
          parkedAtYMinus10000,
          activeLabel: this.activeSlot?.active ? this.activeSlot.label : null,
          prewarmedLabels,
          totalTriangles
        };
      }
      dispose() {
        this.releaseActive();
        for (const slot of this.allSlots) {
          slot.textGeo.dispose();
          slot.edgesGeo.dispose();
        }
        this.allSlots.length = 0;
        this.slotsByLabel.clear();
        this.sharedBandGeo.dispose();
        this.sharedHaloGeo.dispose();
        this.materials.holoFaceMat.dispose();
        this.materials.holoEdgeMat.dispose();
        this.materials.ringPrimaryMat.dispose();
        this.materials.ringSecondaryMat.dispose();
        this.poolRoot.parent?.remove(this.poolRoot);
      }
    };
  }
});

// src/meshMerge.ts
import * as THREE3 from "three";
function concatAttribute(geometries, attrName, itemSize, totalVerts) {
  const out = new Float32Array(totalVerts * itemSize);
  let offset = 0;
  for (const g of geometries) {
    const attr = g.getAttribute(attrName);
    const vCount = g.getAttribute("position").count;
    if (attr) {
      if (attr.array instanceof Float32Array && !attr.isInterleavedBufferAttribute) {
        out.set(attr.array.subarray(0, vCount * itemSize), offset);
      } else {
        for (let i = 0; i < vCount; i++) {
          const base = offset + i * itemSize;
          out[base] = attr.getX(i);
          if (itemSize >= 2) out[base + 1] = attr.getY(i);
          if (itemSize >= 3) out[base + 2] = attr.getZ(i);
        }
      }
    }
    offset += vCount * itemSize;
  }
  return new THREE3.BufferAttribute(out, itemSize);
}
function mergeNonIndexedGeometries(geometries, includeNormalsAndUv) {
  let totalVerts = 0;
  let anyUv = false;
  for (const g of geometries) {
    const pos = g.getAttribute("position");
    if (!pos) continue;
    totalVerts += pos.count;
    if (g.getAttribute("uv")) anyUv = true;
  }
  const merged = new THREE3.BufferGeometry();
  merged.setAttribute("position", concatAttribute(geometries, "position", 3, totalVerts));
  if (includeNormalsAndUv) {
    merged.setAttribute("normal", concatAttribute(geometries, "normal", 3, totalVerts));
    if (anyUv) {
      merged.setAttribute("uv", concatAttribute(geometries, "uv", 2, totalVerts));
    }
  }
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}
function mergeStaticMeshesByMaterial(root, options = {}) {
  const keepNames = options.keepNames;
  const keepObjects = options.keepObjects;
  root.updateMatrixWorld(true);
  const rootInv = new THREE3.Matrix4().copy(root.matrixWorld).invert();
  const relMatrix = new THREE3.Matrix4();
  const meshBuckets = /* @__PURE__ */ new Map();
  const lineBuckets = /* @__PURE__ */ new Map();
  const toRemove = [];
  const isKeptSubtree = (obj) => {
    let cur = obj;
    while (cur && cur !== root) {
      if (keepObjects?.has(cur)) return true;
      if (keepNames && cur.name && keepNames.has(cur.name)) return true;
      cur = cur.parent;
    }
    return false;
  };
  const allCandidates = [];
  root.traverse((obj) => {
    if (obj === root) return;
    if (isKeptSubtree(obj)) return;
    allCandidates.push(obj);
  });
  const protectedAncestors = /* @__PURE__ */ new Set();
  root.traverse((obj) => {
    if (obj === root) return;
    if (isKeptSubtree(obj)) {
      let p = obj.parent;
      while (p && p !== root) {
        protectedAncestors.add(p);
        p = p.parent;
      }
    }
  });
  for (const obj of allCandidates) {
    if (protectedAncestors.has(obj)) continue;
    if (obj.isLineSegments) {
      const line = obj;
      if (Array.isArray(line.material) || !line.geometry) continue;
      const baseGeo = line.geometry.index ? line.geometry.toNonIndexed() : line.geometry.clone();
      relMatrix.multiplyMatrices(rootInv, line.matrixWorld);
      baseGeo.applyMatrix4(relMatrix);
      let bucket = lineBuckets.get(line.material);
      if (!bucket) {
        bucket = { geos: [], renderOrder: line.renderOrder };
        lineBuckets.set(line.material, bucket);
      }
      bucket.geos.push(baseGeo);
      toRemove.push(line);
      continue;
    }
    if (obj.isMesh) {
      const mesh = obj;
      if (Array.isArray(mesh.material) || !mesh.geometry) continue;
      const baseGeo = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      if (!baseGeo.getAttribute("normal")) {
        baseGeo.computeVertexNormals();
      }
      relMatrix.multiplyMatrices(rootInv, mesh.matrixWorld);
      baseGeo.applyMatrix4(relMatrix);
      let bucket = meshBuckets.get(mesh.material);
      if (!bucket) {
        bucket = { geos: [], castShadow: false, receiveShadow: false };
        meshBuckets.set(mesh.material, bucket);
      }
      bucket.geos.push(baseGeo);
      if (mesh.castShadow) bucket.castShadow = true;
      if (mesh.receiveShadow) bucket.receiveShadow = true;
      toRemove.push(mesh);
    }
  }
  for (const obj of toRemove) {
    obj.parent?.remove(obj);
  }
  for (const [mat, bucket] of meshBuckets.entries()) {
    if (bucket.geos.length === 0) continue;
    const mergedGeo = mergeNonIndexedGeometries(bucket.geos, true);
    for (const g of bucket.geos) g.dispose();
    const mergedMesh = new THREE3.Mesh(mergedGeo, mat);
    mergedMesh.castShadow = bucket.castShadow;
    mergedMesh.receiveShadow = bucket.receiveShadow;
    root.add(mergedMesh);
  }
  for (const [mat, bucket] of lineBuckets.entries()) {
    if (bucket.geos.length === 0) continue;
    const mergedGeo = mergeNonIndexedGeometries(bucket.geos, false);
    for (const g of bucket.geos) g.dispose();
    const mergedLines = new THREE3.LineSegments(mergedGeo, mat);
    mergedLines.renderOrder = bucket.renderOrder;
    root.add(mergedLines);
  }
}
var init_meshMerge = __esm({
  "src/meshMerge.ts"() {
  }
});

// src/gunship.ts
import * as THREE4 from "three";
function createCarbonTextures() {
  const size = 256;
  const albedoCanvas = document.createElement("canvas");
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const actx = albedoCanvas.getContext("2d");
  actx.fillStyle = "#313a4a";
  actx.fillRect(0, 0, size, size);
  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rctx = roughCanvas.getContext("2d");
  rctx.fillStyle = "#525252";
  rctx.fillRect(0, 0, size, size);
  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext("2d");
  bctx.fillStyle = "#808080";
  bctx.fillRect(0, 0, size, size);
  const cell = 8;
  for (let y = 0; y < size; y += cell) {
    for (let x = 0; x < size; x += cell) {
      const diag = (x / cell + y / cell) % 2 === 0;
      actx.fillStyle = diag ? "#3d485c" : "#262e3d";
      actx.fillRect(x, y, cell - 1, cell - 1);
      actx.fillStyle = diag ? "#4c5970" : "#2e3748";
      actx.fillRect(x + 1, y + 1, cell - 3, 2);
      rctx.fillStyle = diag ? "#3a3a3a" : "#686868";
      rctx.fillRect(x, y, cell, cell);
      bctx.fillStyle = diag ? "#a4a4a4" : "#5e5e5e";
      bctx.fillRect(x, y, cell - 1, cell - 1);
    }
  }
  actx.strokeStyle = "#1b2230";
  actx.lineWidth = 2;
  actx.strokeRect(2, 2, size - 4, size - 4);
  actx.beginPath();
  actx.moveTo(0, size * 0.5);
  actx.lineTo(size, size * 0.5);
  actx.stroke();
  bctx.strokeStyle = "#242424";
  bctx.lineWidth = 3;
  bctx.strokeRect(2, 2, size - 4, size - 4);
  const setup = (canvas, isSRGB) => {
    const tex = new THREE4.CanvasTexture(canvas);
    tex.wrapS = THREE4.RepeatWrapping;
    tex.wrapT = THREE4.RepeatWrapping;
    tex.repeat.set(3, 3);
    if (isSRGB) tex.colorSpace = THREE4.SRGBColorSpace;
    return tex;
  };
  return {
    albedo: setup(albedoCanvas, true),
    roughness: setup(roughCanvas, false),
    bump: setup(bumpCanvas, false)
  };
}
function setGunshipEnvMap(envMap) {
  const res = getSharedResources();
  res.armorMat.envMap = envMap;
  res.armorMat.needsUpdate = true;
  res.armorDarkMat.envMap = envMap;
  res.armorDarkMat.needsUpdate = true;
  res.frameMetalMat.envMap = envMap;
  res.frameMetalMat.needsUpdate = true;
  res.gunMetalMat.envMap = envMap;
  res.gunMetalMat.needsUpdate = true;
  res.lensCyanMat.envMap = envMap;
  res.lensCyanMat.needsUpdate = true;
  res.lensDeepMat.envMap = envMap;
  res.lensDeepMat.needsUpdate = true;
}
function getSharedResources() {
  if (cachedResources) return cachedResources;
  const { albedo, roughness, bump } = createCarbonTextures();
  const armorMat = new THREE4.MeshPhysicalMaterial({
    color: 7307164,
    map: albedo,
    roughnessMap: roughness,
    bumpMap: bump,
    bumpScale: 0.02,
    metalness: 0.84,
    roughness: 0.24,
    clearcoat: 0.65,
    clearcoatRoughness: 0.16,
    envMapIntensity: 2.35
  });
  const armorDarkMat = new THREE4.MeshPhysicalMaterial({
    color: 4937840,
    map: albedo,
    roughnessMap: roughness,
    bumpMap: bump,
    bumpScale: 0.016,
    metalness: 0.8,
    roughness: 0.3,
    clearcoat: 0.45,
    clearcoatRoughness: 0.22,
    envMapIntensity: 2
  });
  const frameMetalMat = new THREE4.MeshStandardMaterial({
    color: 8820920,
    metalness: 0.88,
    roughness: 0.22,
    envMapIntensity: 2.2
  });
  const gunMetalMat = new THREE4.MeshStandardMaterial({
    color: 6583439,
    metalness: 0.86,
    roughness: 0.24,
    envMapIntensity: 2.1
  });
  const intakeVentMat = new THREE4.MeshStandardMaterial({
    color: 1383206,
    metalness: 0.55,
    roughness: 0.55
  });
  const cyanNeonMat = new THREE4.MeshBasicMaterial({ color: 2552575 });
  const violetNeonMat = new THREE4.MeshBasicMaterial({ color: 12741631 });
  const redTipMat = new THREE4.MeshBasicMaterial({ color: 16726876 });
  const lensCyanMat = new THREE4.MeshPhysicalMaterial({
    color: 5107967,
    emissive: 54527,
    emissiveIntensity: 1.65,
    metalness: 0.2,
    roughness: 0.06,
    clearcoat: 1,
    clearcoatRoughness: 0.05
  });
  const lensDeepMat = new THREE4.MeshPhysicalMaterial({
    color: 7044351,
    emissive: 3689727,
    emissiveIntensity: 1.1,
    metalness: 0.3,
    roughness: 0.1,
    clearcoat: 1
  });
  const lensRimMat = new THREE4.MeshBasicMaterial({ color: 9239295 });
  const flameOuterMat = new THREE4.MeshBasicMaterial({
    color: 1894655,
    transparent: true,
    opacity: 0.78,
    blending: THREE4.AdditiveBlending,
    depthWrite: false,
    side: THREE4.DoubleSide
  });
  const flameInnerMat = new THREE4.MeshBasicMaterial({
    color: 15138815,
    transparent: true,
    opacity: 0.95,
    blending: THREE4.AdditiveBlending,
    depthWrite: false
  });
  const edgeHighlightMat = new THREE4.LineBasicMaterial({
    color: 10148095,
    transparent: true,
    opacity: 0.32
  });
  cachedResources = {
    carbonAlbedo: albedo,
    carbonRoughness: roughness,
    carbonBump: bump,
    armorMat,
    armorDarkMat,
    frameMetalMat,
    gunMetalMat,
    intakeVentMat,
    cyanNeonMat,
    violetNeonMat,
    redTipMat,
    lensCyanMat,
    lensDeepMat,
    lensRimMat,
    flameOuterMat,
    flameInnerMat,
    edgeHighlightMat
  };
  return cachedResources;
}
function makeBeveledHull(points, depth, bevelThickness = 0.05, bevelSize = 0.04) {
  const shape = new THREE4.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();
  const geo = new THREE4.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness,
    bevelSize,
    bevelSegments: 2,
    steps: 1
  });
  geo.translate(0, 0, -depth * 0.5);
  geo.computeVertexNormals();
  return geo;
}
function addCrispBevelEdges(mesh, edgeMat, threshold = 34) {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  const edges = new THREE4.EdgesGeometry(mesh.geometry, threshold);
  const lines = new THREE4.LineSegments(edges, edgeMat);
  mesh.add(lines);
}
function createGunshipModel() {
  const res = getSharedResources();
  const root = new THREE4.Group();
  root.name = "procedural_gunship";
  const body = new THREE4.Group();
  body.position.set(0, 0.72, 0);
  root.add(body);
  const mainHullGeo = makeBeveledHull(
    [
      [-0.56, 0.36],
      [0.56, 0.36],
      [0.82, 0.06],
      [0.64, -0.32],
      [-0.64, -0.32],
      [-0.82, 0.06]
    ],
    2.25,
    0.09,
    0.07
  );
  const mainHull = new THREE4.Mesh(mainHullGeo, res.armorMat);
  addCrispBevelEdges(mainHull, res.edgeHighlightMat, 38);
  body.add(mainHull);
  const dorsalGeo = makeBeveledHull(
    [
      [-0.42, 0.12],
      [0.42, 0.12],
      [0.56, -0.06],
      [-0.56, -0.06]
    ],
    1.72,
    0.06,
    0.05
  );
  const dorsalPlate = new THREE4.Mesh(dorsalGeo, res.armorMat);
  dorsalPlate.position.set(0, 0.44, -0.08);
  dorsalPlate.rotation.x = 0.09;
  addCrispBevelEdges(dorsalPlate, res.edgeHighlightMat, 36);
  body.add(dorsalPlate);
  const noseBrowGeo = makeBeveledHull(
    [
      [-0.4, 0.14],
      [0.4, 0.14],
      [0.52, -0.14],
      [-0.52, -0.14]
    ],
    0.72,
    0.05,
    0.04
  );
  const noseBrow = new THREE4.Mesh(noseBrowGeo, res.armorMat);
  noseBrow.position.set(0, 0.24, 1.06);
  noseBrow.rotation.x = 0.36;
  addCrispBevelEdges(noseBrow, res.edgeHighlightMat, 36);
  body.add(noseBrow);
  const rearDeck = new THREE4.Mesh(new THREE4.BoxGeometry(0.92, 0.22, 0.78), res.armorDarkMat);
  rearDeck.position.set(0, 0.34, -1.12);
  rearDeck.rotation.x = -0.14;
  addCrispBevelEdges(rearDeck, res.edgeHighlightMat, 36);
  body.add(rearDeck);
  for (let i = 0; i < 4; i++) {
    const louver = new THREE4.Mesh(new THREE4.BoxGeometry(0.54, 0.04, 0.08), res.intakeVentMat);
    louver.position.set(0, 0.46 - i * 0.015, -0.92 - i * 0.15);
    body.add(louver);
  }
  const keel = new THREE4.Mesh(new THREE4.BoxGeometry(0.76, 0.22, 1.75), res.armorDarkMat);
  keel.position.set(0, -0.34, -0.05);
  body.add(keel);
  for (const side of [-1, 1]) {
    const scoop = new THREE4.Mesh(new THREE4.BoxGeometry(0.28, 0.22, 0.56), res.armorDarkMat);
    scoop.position.set(side * 0.56, 0.34, -0.22);
    scoop.rotation.z = -side * 0.22;
    addCrispBevelEdges(scoop, res.edgeHighlightMat, 36);
    body.add(scoop);
    const scoopVent = new THREE4.Mesh(new THREE4.BoxGeometry(0.2, 0.14, 0.06), res.intakeVentMat);
    scoopVent.position.set(side * 0.56, 0.34, 0.06);
    body.add(scoopVent);
    const tubeCurve = new THREE4.CatmullRomCurve3([
      new THREE4.Vector3(side * 0.48, 0.32, 0.75),
      new THREE4.Vector3(side * 0.6, 0.37, 0.35),
      new THREE4.Vector3(side * 0.58, 0.36, -0.08)
    ]);
    const tube = new THREE4.Mesh(new THREE4.TubeGeometry(tubeCurve, 10, 0.038, 6, false), res.frameMetalMat);
    body.add(tube);
    const cheek = new THREE4.Mesh(new THREE4.BoxGeometry(0.38, 0.34, 0.44), res.armorMat);
    cheek.position.set(side * 0.58, -0.02, 1.06);
    cheek.rotation.y = side * 0.24;
    addCrispBevelEdges(cheek, res.edgeHighlightMat, 36);
    body.add(cheek);
    const cheekGrille = new THREE4.Mesh(new THREE4.BoxGeometry(0.26, 0.22, 0.06), res.intakeVentMat);
    cheekGrille.position.set(side * 0.61, -0.02, 1.27);
    cheekGrille.rotation.y = side * 0.24;
    body.add(cheekGrille);
    const cheekCyan = new THREE4.Mesh(new THREE4.BoxGeometry(0.32, 0.032, 0.04), res.cyanNeonMat);
    cheekCyan.position.set(side * 0.6, 0.14, 1.27);
    cheekCyan.rotation.y = side * 0.24;
    body.add(cheekCyan);
    const cheekViolet = new THREE4.Mesh(new THREE4.BoxGeometry(0.032, 0.28, 0.04), res.violetNeonMat);
    cheekViolet.position.set(side * 0.76, -0.01, 1.23);
    cheekViolet.rotation.y = side * 0.24;
    body.add(cheekViolet);
    const seamCyan = new THREE4.Mesh(new THREE4.BoxGeometry(0.036, 0.032, 0.72), res.cyanNeonMat);
    seamCyan.position.set(side * 0.48, 0.43, 0.52);
    seamCyan.rotation.x = 0.16;
    body.add(seamCyan);
    const seamViolet = new THREE4.Mesh(new THREE4.BoxGeometry(0.034, 0.03, 0.62), res.violetNeonMat);
    seamViolet.position.set(side * 0.65, 0.26, -0.62);
    seamViolet.rotation.z = -side * 0.3;
    body.add(seamViolet);
  }
  const browTrim = new THREE4.Mesh(new THREE4.BoxGeometry(0.76, 0.034, 0.045), res.cyanNeonMat);
  browTrim.position.set(0, 0.46, 0.74);
  body.add(browTrim);
  const sensorBay = new THREE4.Group();
  sensorBay.position.set(0, -0.02, 1.26);
  body.add(sensorBay);
  const bayHousing = new THREE4.Mesh(new THREE4.BoxGeometry(0.68, 0.48, 0.22), res.intakeVentMat);
  sensorBay.add(bayHousing);
  const mainBezel = new THREE4.Mesh(new THREE4.CylinderGeometry(0.16, 0.175, 0.14, 16), res.frameMetalMat);
  mainBezel.rotation.x = Math.PI / 2;
  mainBezel.position.set(-0.06, 0.06, 0.08);
  sensorBay.add(mainBezel);
  const mainLensGlass = new THREE4.Mesh(new THREE4.SphereGeometry(0.125, 14, 10), res.lensCyanMat);
  mainLensGlass.scale.set(1, 1, 0.45);
  mainLensGlass.position.set(-0.06, 0.06, 0.14);
  sensorBay.add(mainLensGlass);
  const mainLensRing = new THREE4.Mesh(new THREE4.TorusGeometry(0.132, 0.016, 8, 20), res.lensRimMat);
  mainLensRing.position.set(-0.06, 0.06, 0.155);
  sensorBay.add(mainLensRing);
  const secBezel = new THREE4.Mesh(new THREE4.CylinderGeometry(0.065, 0.072, 0.12, 12), res.frameMetalMat);
  secBezel.rotation.x = Math.PI / 2;
  secBezel.position.set(0.16, 0.09, 0.07);
  sensorBay.add(secBezel);
  const secLens = new THREE4.Mesh(new THREE4.SphereGeometry(0.048, 10, 8), res.cyanNeonMat);
  secLens.position.set(0.16, 0.09, 0.13);
  sensorBay.add(secLens);
  const lowBezel = new THREE4.Mesh(new THREE4.CylinderGeometry(0.105, 0.115, 0.12, 14), res.frameMetalMat);
  lowBezel.rotation.x = Math.PI / 2;
  lowBezel.position.set(-0.02, -0.15, 0.07);
  sensorBay.add(lowBezel);
  const lowLens = new THREE4.Mesh(new THREE4.SphereGeometry(0.082, 12, 8), res.lensDeepMat);
  lowLens.scale.set(1, 1, 0.45);
  lowLens.position.set(-0.02, -0.15, 0.125);
  sensorBay.add(lowLens);
  const microOptic = new THREE4.Mesh(new THREE4.SphereGeometry(0.036, 8, 8), res.violetNeonMat);
  microOptic.position.set(0.14, -0.07, 0.12);
  sensorBay.add(microOptic);
  const gunGroup = new THREE4.Group();
  gunGroup.position.set(0, -0.46, 0.72);
  body.add(gunGroup);
  const yoke = new THREE4.Mesh(new THREE4.BoxGeometry(0.28, 0.24, 0.36), res.frameMetalMat);
  yoke.position.set(0, 0.12, -0.12);
  gunGroup.add(yoke);
  const receiver = new THREE4.Mesh(new THREE4.BoxGeometry(0.22, 0.2, 0.92), res.gunMetalMat);
  receiver.position.set(0, -0.04, 0.24);
  addCrispBevelEdges(receiver, res.edgeHighlightMat, 36);
  gunGroup.add(receiver);
  const topRail = new THREE4.Mesh(new THREE4.BoxGeometry(0.12, 0.055, 0.72), res.armorDarkMat);
  topRail.position.set(0, 0.08, 0.32);
  gunGroup.add(topRail);
  for (const side of [-1, 1]) {
    const gunGlow = new THREE4.Mesh(new THREE4.BoxGeometry(0.022, 0.026, 0.48), res.cyanNeonMat);
    gunGlow.position.set(side * 0.115, -0.02, 0.44);
    gunGroup.add(gunGlow);
  }
  const barrel = new THREE4.Mesh(new THREE4.CylinderGeometry(0.052, 0.06, 0.72, 12), res.frameMetalMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, -0.01, 0.96);
  gunGroup.add(barrel);
  const gasTube = new THREE4.Mesh(new THREE4.CylinderGeometry(0.032, 0.036, 0.56, 10), res.armorDarkMat);
  gasTube.rotation.x = Math.PI / 2;
  gasTube.position.set(0, -0.1, 0.76);
  gunGroup.add(gasTube);
  const muzzleBrake = new THREE4.Mesh(new THREE4.CylinderGeometry(0.068, 0.064, 0.2, 12), res.gunMetalMat);
  muzzleBrake.rotation.x = Math.PI / 2;
  muzzleBrake.position.set(0, -0.01, 1.34);
  gunGroup.add(muzzleBrake);
  const muzzleFlash = new THREE4.Mesh(
    new THREE4.OctahedronGeometry(0.24, 0),
    new THREE4.MeshBasicMaterial({
      color: 8255999,
      transparent: true,
      opacity: 0.95,
      blending: THREE4.AdditiveBlending,
      depthWrite: false
    })
  );
  muzzleFlash.name = "muzzle_flash";
  muzzleFlash.position.set(0, -0.01, 1.5);
  muzzleFlash.scale.set(0.8, 0.8, 1.8);
  muzzleFlash.visible = false;
  gunGroup.add(muzzleFlash);
  const createThrusterNozzle = (scale = 1) => {
    const nozzleGroup = new THREE4.Group();
    const bell = new THREE4.Mesh(
      new THREE4.CylinderGeometry(0.18 * scale, 0.23 * scale, 0.24 * scale, 14),
      res.frameMetalMat
    );
    nozzleGroup.add(bell);
    const ledRing = new THREE4.Mesh(
      new THREE4.TorusGeometry(0.215 * scale, 0.024 * scale, 8, 18),
      res.cyanNeonMat
    );
    ledRing.rotation.x = Math.PI / 2;
    ledRing.position.y = -0.06 * scale;
    nozzleGroup.add(ledRing);
    const flameOuter = new THREE4.Mesh(
      new THREE4.ConeGeometry(0.19 * scale, 0.92 * scale, 10, 1, true),
      res.flameOuterMat
    );
    flameOuter.name = "thruster_flame";
    flameOuter.rotation.x = Math.PI;
    flameOuter.position.y = -0.56 * scale;
    nozzleGroup.add(flameOuter);
    const flameInner = new THREE4.Mesh(
      new THREE4.ConeGeometry(0.1 * scale, 0.56 * scale, 8),
      res.flameInnerMat
    );
    flameInner.rotation.x = Math.PI;
    flameInner.position.y = -0.38 * scale;
    flameOuter.add(flameInner);
    return nozzleGroup;
  };
  for (const side of [-1, 1]) {
    const frontPodGroup = new THREE4.Group();
    frontPodGroup.position.set(side * 1.18, 0.02, 0.16);
    body.add(frontPodGroup);
    const wingRoot = new THREE4.Mesh(new THREE4.BoxGeometry(0.68, 0.2, 0.72), res.armorMat);
    wingRoot.position.set(-side * 0.34, 0.04, -0.06);
    wingRoot.rotation.z = -side * 0.12;
    addCrispBevelEdges(wingRoot, res.edgeHighlightMat, 36);
    frontPodGroup.add(wingRoot);
    const rootGlow = new THREE4.Mesh(new THREE4.BoxGeometry(0.42, 0.028, 0.04), res.cyanNeonMat);
    rootGlow.position.set(-side * 0.32, 0.15, 0.24);
    frontPodGroup.add(rootGlow);
    const frontNacelleGeo = makeBeveledHull(
      [
        [-0.22, 0.18],
        [0.22, 0.18],
        [0.26, -0.14],
        [-0.26, -0.14]
      ],
      0.86,
      0.05,
      0.04
    );
    const frontNacelle = new THREE4.Mesh(frontNacelleGeo, res.armorMat);
    addCrispBevelEdges(frontNacelle, res.edgeHighlightMat, 36);
    frontPodGroup.add(frontNacelle);
    const frontIntake = new THREE4.Mesh(new THREE4.BoxGeometry(0.32, 0.2, 0.06), res.intakeVentMat);
    frontIntake.position.set(0, 0, 0.46);
    frontPodGroup.add(frontIntake);
    const podCyan = new THREE4.Mesh(new THREE4.BoxGeometry(0.32, 0.028, 0.04), res.cyanNeonMat);
    podCyan.position.set(0, 0.22, -0.32);
    frontPodGroup.add(podCyan);
    const podViolet = new THREE4.Mesh(new THREE4.BoxGeometry(0.028, 0.18, 0.04), res.violetNeonMat);
    podViolet.position.set(side * 0.24, -0.02, 0.4);
    frontPodGroup.add(podViolet);
    const wingShape = new THREE4.Shape();
    wingShape.moveTo(0, 0.26);
    wingShape.lineTo(side * 0.88, -0.16);
    wingShape.lineTo(side * 0.78, -0.36);
    wingShape.lineTo(0, -0.24);
    wingShape.closePath();
    const wingGeo = new THREE4.ExtrudeGeometry(wingShape, {
      depth: 0.07,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 1
    });
    wingGeo.rotateX(Math.PI / 2);
    const winglet = new THREE4.Mesh(wingGeo, res.armorMat);
    winglet.position.set(side * 0.22, 0.06, -0.04);
    winglet.rotation.z = -side * 0.14;
    addCrispBevelEdges(winglet, res.edgeHighlightMat, 36);
    frontPodGroup.add(winglet);
    const wingTrim = new THREE4.Mesh(new THREE4.BoxGeometry(0.76, 0.028, 0.036), res.cyanNeonMat);
    wingTrim.position.set(side * 0.6, 0.02, 0.02);
    wingTrim.rotation.y = side * 0.44;
    wingTrim.rotation.z = -side * 0.14;
    frontPodGroup.add(wingTrim);
    const wingTip = new THREE4.Mesh(new THREE4.BoxGeometry(0.08, 0.035, 0.12), res.redTipMat);
    wingTip.position.set(side * 1.03, -0.05, -0.24);
    frontPodGroup.add(wingTip);
    const frontNozzle = createThrusterNozzle(1);
    frontNozzle.position.set(0, -0.26, -0.04);
    frontNozzle.rotation.x = 0.24;
    frontPodGroup.add(frontNozzle);
    const rearPodGroup = new THREE4.Group();
    rearPodGroup.position.set(side * 1.04, 0.22, -1.06);
    rearPodGroup.rotation.z = -side * 0.26;
    rearPodGroup.rotation.y = -side * 0.14;
    body.add(rearPodGroup);
    const strut = new THREE4.Mesh(new THREE4.CylinderGeometry(0.08, 0.09, 0.56, 8), res.frameMetalMat);
    strut.rotation.z = Math.PI / 2;
    strut.position.set(-side * 0.34, -0.04, 0.12);
    rearPodGroup.add(strut);
    const rearCowlingGeo = makeBeveledHull(
      [
        [-0.21, 0.2],
        [0.21, 0.2],
        [0.25, -0.15],
        [-0.25, -0.15]
      ],
      0.96,
      0.05,
      0.04
    );
    const rearCowling = new THREE4.Mesh(rearCowlingGeo, res.armorMat);
    addCrispBevelEdges(rearCowling, res.edgeHighlightMat, 36);
    rearPodGroup.add(rearCowling);
    const rearCyan = new THREE4.Mesh(new THREE4.BoxGeometry(0.36, 0.03, 0.04), res.cyanNeonMat);
    rearCyan.position.set(0, 0.22, -0.44);
    rearPodGroup.add(rearCyan);
    const rearViolet = new THREE4.Mesh(new THREE4.BoxGeometry(0.03, 0.03, 0.62), res.violetNeonMat);
    rearViolet.position.set(side * 0.24, 0.06, -0.14);
    rearPodGroup.add(rearViolet);
    const rearNozzle = createThrusterNozzle(0.95);
    rearNozzle.position.set(0, -0.16, -0.34);
    rearNozzle.rotation.x = 0.68;
    rearPodGroup.add(rearNozzle);
  }
  mergeStaticMeshesByMaterial(body, {
    keepNames: /* @__PURE__ */ new Set(["thruster_flame", "muzzle_flash", "ventral_core", "charge_indicator"])
  });
  root.scale.setScalar(0.68);
  return root;
}
function patchHullMaterialWithRipple(baseMat, uniforms, cacheKey) {
  const mat = baseMat.clone();
  mat.customProgramCacheKey = () => cacheKey;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uRippleOrigin = uniforms.uRippleOrigin;
    shader.uniforms.uRippleScale = uniforms.uRippleScale;
    shader.uniforms.uRippleDir = uniforms.uRippleDir;
    shader.uniforms.uRippleCenter = uniforms.uRippleCenter;
    shader.uniforms.uRippleMode = uniforms.uRippleMode;
    shader.uniforms.uRippleProgress = uniforms.uRippleProgress;
    shader.uniforms.uRippleIntensity = uniforms.uRippleIntensity;
    shader.uniforms.uRippleTime = uniforms.uRippleTime;
    shader.vertexShader = shader.vertexShader.replace(
      "#include <common>",
      `#include <common>
        varying vec3 vRippleWorldPos;
        varying vec3 vRippleWorldNormal;`
    ).replace(
      "#include <project_vertex>",
      `#include <project_vertex>
        vec4 rippleWorldPos = modelMatrix * vec4( transformed, 1.0 );
        vRippleWorldPos = rippleWorldPos.xyz;
        vRippleWorldNormal = normalize( mat3( modelMatrix ) * objectNormal );`
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <common>",
      `#include <common>
        uniform vec3 uRippleOrigin;
        uniform float uRippleScale;
        uniform vec3 uRippleDir;
        uniform vec3 uRippleCenter;
        uniform float uRippleMode;
        uniform float uRippleProgress;
        uniform float uRippleIntensity;
        uniform float uRippleTime;
        varying vec3 vRippleWorldPos;
        varying vec3 vRippleWorldNormal;`
    ).replace(
      "#include <emissivemap_fragment>",
      `#include <emissivemap_fragment>
        vec3 baseN = normalize( vRippleWorldNormal );
        vec3 baseV = normalize( cameraPosition - vRippleWorldPos );
        float baseFresnel = pow( clamp( 1.0 - abs( dot( baseN, baseV ) ), 0.0, 1.0 ), 3.5 ) * 0.35;
        totalEmissiveRadiance += vec3( 0.42, 0.85, 1.0 ) * baseFresnel;
        if ( uRippleIntensity > 0.001 ) {
          vec3 hullPos = ( vRippleWorldPos - uRippleOrigin ) / max( uRippleScale, 0.001 ) - vec3( 0.0, 0.78, 0.0 );
          float sPlanar = dot( hullPos, normalize( uRippleDir ) ) * 0.23 + 0.5;
          float sRadial = length( hullPos - uRippleCenter ) * 0.28;
          float s = mix( sPlanar, sRadial, uRippleMode );

          float wavePos = mix( -0.22, 1.28, uRippleProgress );
          float dPrimary = s - wavePos;
          float dEcho = s - ( wavePos - 0.16 );

          float primaryWave = exp( -pow( dPrimary / 0.034, 2.0 ) );
          float echoWave = exp( -pow( dEcho / 0.022, 2.0 ) ) * 0.48;
          float shimmer = 0.88 + 0.12 * sin( s * 52.0 - uRippleTime * 24.0 );

          float fresnel = pow( 1.0 - abs( dot( baseN, baseV ) ), 2.5 );

          float env = uRippleIntensity * smoothstep( 0.0, 0.08, uRippleProgress ) * ( 1.0 - smoothstep( 0.88, 1.0, uRippleProgress ) );
          float waveSum = ( primaryWave + echoWave ) * shimmer;
          float rimBoost = fresnel * ( 0.22 + 0.72 * waveSum );

          vec3 neonWhite = vec3( 1.38, 1.46, 1.58 );
          vec3 rimTint = vec3( 1.15, 1.32, 1.55 );
          totalEmissiveRadiance += ( neonWhite * waveSum + rimTint * rimBoost * 0.28 ) * env;
        }`
    );
  };
  return mat;
}
function attachGunshipHullRipple(group) {
  const res = getSharedResources();
  const uniforms = {
    uRippleOrigin: { value: group.position.clone() },
    uRippleScale: { value: Math.max(group.scale.x, 1e-3) },
    uRippleDir: { value: new THREE4.Vector3(0, 0, 1) },
    uRippleCenter: { value: new THREE4.Vector3(0, 0, 0) },
    uRippleMode: { value: 0 },
    uRippleProgress: { value: 0 },
    uRippleIntensity: { value: 0 },
    uRippleTime: { value: 0 }
  };
  const clonedArmorMat = patchHullMaterialWithRipple(res.armorMat, uniforms, "gunship-hull-ripple-armor-v2");
  const clonedArmorDarkMat = patchHullMaterialWithRipple(res.armorDarkMat, uniforms, "gunship-hull-ripple-dark-v2");
  group.traverse((child) => {
    if (child.isMesh) {
      const mesh = child;
      if (mesh.material === res.armorMat) {
        mesh.material = clonedArmorMat;
      } else if (mesh.material === res.armorDarkMat) {
        mesh.material = clonedArmorDarkMat;
      }
    }
  });
  const randomizeWave = () => {
    if (Math.random() < 0.38) {
      uniforms.uRippleMode.value = 1;
      uniforms.uRippleCenter.value.set(
        (Math.random() - 0.5) * 2.2,
        (Math.random() - 0.5) * 0.6,
        (Math.random() - 0.5) * 1.6
      );
    } else {
      uniforms.uRippleMode.value = 0;
      const angle = Math.random() * Math.PI * 2;
      const pitch = (Math.random() - 0.5) * 0.7;
      uniforms.uRippleDir.value.set(Math.cos(angle), pitch, Math.sin(angle)).normalize();
    }
  };
  let active = Math.random() < 0.68;
  let duration = 0.76 + Math.random() * 0.36;
  let progress = active ? Math.random() * 0.65 : 0;
  let waitTimer = active ? 0 : 0.14 + Math.random() * 0.58;
  randomizeWave();
  if (active) {
    uniforms.uRippleProgress.value = progress;
    uniforms.uRippleIntensity.value = 1;
  }
  return {
    update(dt, elapsed, targetGroup) {
      uniforms.uRippleOrigin.value.copy(targetGroup.position);
      uniforms.uRippleScale.value = Math.max(targetGroup.scale.x, 1e-3);
      uniforms.uRippleTime.value = elapsed;
      if (active) {
        progress += dt / duration;
        if (progress >= 1) {
          active = false;
          progress = 0;
          uniforms.uRippleProgress.value = 0;
          uniforms.uRippleIntensity.value = 0;
          waitTimer = 0.24 + Math.random() * 0.54;
        } else {
          uniforms.uRippleProgress.value = progress;
          uniforms.uRippleIntensity.value = 1;
        }
      } else {
        waitTimer -= dt;
        if (waitTimer <= 0) {
          active = true;
          progress = 0;
          duration = 0.76 + Math.random() * 0.38;
          randomizeWave();
          uniforms.uRippleProgress.value = 0;
          uniforms.uRippleIntensity.value = 1;
        } else {
          uniforms.uRippleIntensity.value = 0;
        }
      }
    },
    dispose() {
      clonedArmorMat.dispose();
      clonedArmorDarkMat.dispose();
    }
  };
}
function extractGunshipParts(group) {
  const thrusterFlames = [];
  const chargeIndicators = [];
  let muzzleFlash = null;
  let ventralCore = null;
  group.traverse((child) => {
    if (child.isMesh) {
      const m = child;
      if (m.name === "thruster_flame") {
        thrusterFlames.push(m);
      } else if (m.name === "muzzle_flash") {
        muzzleFlash = m;
      } else if (m.name === "ventral_core") {
        m.material = m.material.clone();
        ventralCore = m;
      } else if (m.name === "charge_indicator") {
        m.material = m.material.clone();
        chargeIndicators.push(m);
      }
    }
  });
  const hullRipple = attachGunshipHullRipple(group);
  return { thrusterFlames, muzzleFlash, ventralCore, chargeIndicators, hullRipple };
}
var cachedResources;
var init_gunship = __esm({
  "src/gunship.ts"() {
    init_meshMerge();
    cachedResources = null;
  }
});

// src/textures.ts
import * as THREE5 from "three";
function makeCanvas(size) {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  return [c, ctx];
}
function configureTex(canvas, repeatX, repeatY, isSRGB) {
  const tex = new THREE5.CanvasTexture(canvas);
  tex.wrapS = THREE5.RepeatWrapping;
  tex.wrapT = THREE5.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isSRGB) tex.colorSpace = THREE5.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
function createProceduralPbrPack() {
  const S = 512;
  const [albC, actx] = makeCanvas(S);
  actx.fillStyle = "#161c28";
  actx.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 2) {
    const shade = 20 + y * 17 % 14;
    actx.fillStyle = `rgba(${shade + 10}, ${shade + 18}, ${shade + 32}, 0.28)`;
    actx.fillRect(0, y, S, 1);
  }
  const plateCols = 4;
  const plateRows = 4;
  const pw = S / plateCols;
  const ph = S / plateRows;
  for (let r = 0; r < plateRows; r++) {
    for (let c = 0; c < plateCols; c++) {
      const x = c * pw;
      const y = r * ph;
      const v = (r * 7 + c * 13) % 5 * 3;
      actx.fillStyle = `rgb(${22 + v}, ${29 + v}, ${42 + v})`;
      actx.fillRect(x + 3, y + 3, pw - 6, ph - 6);
      actx.strokeStyle = "rgba(130, 175, 220, 0.16)";
      actx.lineWidth = 2;
      actx.strokeRect(x + 4, y + 4, pw - 8, ph - 8);
      actx.strokeStyle = "#090d16";
      actx.lineWidth = 3;
      actx.strokeRect(x + 1, y + 1, pw - 2, ph - 2);
      actx.fillStyle = "rgba(120, 160, 210, 0.25)";
      for (const rx of [x + 10, x + pw - 10]) {
        for (const ry of [y + 10, y + ph - 10]) {
          actx.beginPath();
          actx.arc(rx, ry, 2.2, 0, Math.PI * 2);
          actx.fill();
        }
      }
    }
  }
  const [nrmC, nctx] = makeCanvas(S);
  nctx.fillStyle = "rgb(128, 128, 255)";
  nctx.fillRect(0, 0, S, S);
  for (let r = 0; r < plateRows; r++) {
    for (let c = 0; c < plateCols; c++) {
      const x = c * pw;
      const y = r * ph;
      nctx.fillStyle = "rgb(128, 185, 245)";
      nctx.fillRect(x + 2, y + 2, pw - 4, 4);
      nctx.fillStyle = "rgb(128, 72, 245)";
      nctx.fillRect(x + 2, y + ph - 6, pw - 4, 4);
      nctx.fillStyle = "rgb(76, 128, 245)";
      nctx.fillRect(x + 2, y + 2, 4, ph - 4);
      nctx.fillStyle = "rgb(180, 128, 245)";
      nctx.fillRect(x + pw - 6, y + 2, 4, ph - 4);
    }
  }
  const [rghC, rctx] = makeCanvas(S);
  rctx.fillStyle = "rgb(96, 96, 96)";
  rctx.fillRect(0, 0, S, S);
  for (let r = 0; r < plateRows; r++) {
    for (let c = 0; c < plateCols; c++) {
      const x = c * pw;
      const y = r * ph;
      const tone = 68 + (r * 11 + c * 5) % 4 * 18;
      rctx.fillStyle = `rgb(${tone}, ${tone}, ${tone})`;
      rctx.fillRect(x + 4, y + 4, pw - 8, ph - 8);
      rctx.strokeStyle = "rgb(210, 210, 210)";
      rctx.lineWidth = 4;
      rctx.strokeRect(x + 1, y + 1, pw - 2, ph - 2);
    }
  }
  const [hexC, hctx] = makeCanvas(S);
  hctx.fillStyle = "#000000";
  hctx.fillRect(0, 0, S, S);
  hctx.strokeStyle = "#00d8ff";
  hctx.lineWidth = 1.5;
  const hexR = 24;
  const dx = hexR * 1.5;
  const dy = hexR * Math.sqrt(3);
  for (let row = -1; row < S / dy + 2; row++) {
    for (let col = -1; col < S / dx + 2; col++) {
      const cx = col * dx;
      const cy = row * dy + (col % 2 === 0 ? 0 : dy * 0.5);
      const hash = row * 31 + col * 17 & 7;
      if (hash > 4) continue;
      hctx.globalAlpha = hash === 0 ? 0.55 : 0.22;
      hctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = Math.PI / 3 * k;
        const px = cx + Math.cos(a) * (hexR - 2);
        const py = cy + Math.sin(a) * (hexR - 2);
        if (k === 0) hctx.moveTo(px, py);
        else hctx.lineTo(px, py);
      }
      hctx.closePath();
      hctx.stroke();
    }
  }
  hctx.globalAlpha = 1;
  const [chvC, cctx] = makeCanvas(512);
  cctx.fillStyle = "#141824";
  cctx.fillRect(0, 0, 512, 512);
  cctx.fillStyle = "#ff9e00";
  const stripeW = 48;
  for (let x = -512; x < 1024; x += stripeW * 2) {
    cctx.beginPath();
    cctx.moveTo(x, 0);
    cctx.lineTo(x + stripeW, 0);
    cctx.lineTo(x + stripeW - 220, 512);
    cctx.lineTo(x - 220, 512);
    cctx.closePath();
    cctx.fill();
  }
  cctx.fillStyle = "#0d111a";
  cctx.fillRect(0, 260, 512, 252);
  cctx.fillStyle = "#ffb82e";
  for (let x = 32; x < 512; x += 64) {
    cctx.beginPath();
    cctx.moveTo(x - 18, 300);
    cctx.lineTo(x + 18, 300);
    cctx.lineTo(x, 355);
    cctx.closePath();
    cctx.fill();
    cctx.beginPath();
    cctx.moveTo(x - 18, 385);
    cctx.lineTo(x + 18, 385);
    cctx.lineTo(x, 440);
    cctx.closePath();
    cctx.fill();
  }
  const [winC, wctx] = makeCanvas(512);
  wctx.fillStyle = "#080c18";
  wctx.fillRect(0, 0, 512, 512);
  wctx.fillStyle = "#0f1628";
  for (let x = 0; x < 512; x += 64) {
    wctx.fillRect(x, 0, 8, 512);
  }
  let seed = 1337;
  const rand = () => {
    seed = seed * 16807 % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let y = 12; y < 504; y += 16) {
    const bandLit = rand() < 0.72;
    for (let x = 14; x < 500; x += 16) {
      if (x % 64 < 10) continue;
      if (!bandLit || rand() > 0.42) continue;
      const pick = rand();
      wctx.fillStyle = pick < 0.62 ? "#2eeeff" : pick < 0.85 ? "#ffaa28" : "#b86bff";
      wctx.globalAlpha = 0.45 + rand() * 0.5;
      wctx.fillRect(x, y, 10, 6);
    }
  }
  wctx.globalAlpha = 1;
  return {
    titaniumAlbedo: configureTex(albC, 2, 2, true),
    titaniumNormal: configureTex(nrmC, 2, 2, false),
    titaniumRoughness: configureTex(rghC, 2, 2, false),
    hexCircuitEmissive: configureTex(hexC, 4, 14, true),
    chevronWarning: configureTex(chvC, 8, 1, true),
    arcologyWindows: configureTex(winC, 1, 2, true)
  };
}
function applyFresnelRim(mat, rimColorHex = 5105919, power = 3.5, intensity = 0.35, cacheKey = "fresnel_rim_v1") {
  const rimCol = new THREE5.Color(rimColorHex);
  mat.customProgramCacheKey = () => cacheKey;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uFresnelColor = { value: rimCol };
    shader.uniforms.uFresnelPower = { value: power };
    shader.uniforms.uFresnelIntensity = { value: intensity };
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <common>",
      `#include <common>
        uniform vec3 uFresnelColor;
        uniform float uFresnelPower;
        uniform float uFresnelIntensity;`
    ).replace(
      "#include <emissivemap_fragment>",
      `#include <emissivemap_fragment>
        vec3 fViewDir = normalize( vViewPosition );
        float fDot = clamp( dot( normalize( normal ), fViewDir ), 0.0, 1.0 );
        float fRim = pow( 1.0 - fDot, uFresnelPower ) * uFresnelIntensity;
        totalEmissiveRadiance += uFresnelColor * fRim;`
    );
  };
}
var init_textures = __esm({
  "src/textures.ts"() {
  }
});

// src/models.ts
import * as THREE6 from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
function enhanceModelMaterials(root, key, pbr) {
  const lineMat = new THREE6.LineBasicMaterial({
    color: EDGE_COLORS[key],
    transparent: true,
    opacity: key === "boss" ? 0.3 : key === "mech" ? 0.42 : 0.34
  });
  const meshes = [];
  root.traverse((child) => {
    if (child.isMesh) {
      meshes.push(child);
    }
  });
  for (const mesh of meshes) {
    mesh.castShadow = key !== "missile";
    mesh.receiveShadow = true;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      if (m instanceof THREE6.MeshStandardMaterial || m instanceof THREE6.MeshPhysicalMaterial) {
        if (key === "mech") {
          if (!m.emissive || m.emissive.r + m.emissive.g + m.emissive.b < 0.35) {
            m.color.setHex(1976120);
            m.map = pbr.titaniumAlbedo;
            m.normalMap = pbr.titaniumNormal;
            m.roughnessMap = pbr.titaniumRoughness;
            m.metalness = 0.78;
            m.roughness = 0.32;
          }
        } else if (key === "turret" || key === "boss") {
          if (!m.emissive || m.emissive.r + m.emissive.g + m.emissive.b < 0.35) {
            m.color.multiply(new THREE6.Color(7240596));
            m.normalMap = pbr.titaniumNormal;
            m.roughnessMap = pbr.titaniumRoughness;
            m.metalness = Math.max(m.metalness, 0.72);
          }
        }
        applyFresnelRim(m, FRESNEL_COLORS[key], 3.5, 0.35, `fresnel_${key}`);
      }
    }
    const edges = new THREE6.EdgesGeometry(mesh.geometry, 32);
    const lines = new THREE6.LineSegments(edges, lineMat);
    lines.renderOrder = 1;
    mesh.add(lines);
  }
}
function makeFallbackModel(key, pbr) {
  const g = new THREE6.Group();
  const mat = new THREE6.MeshStandardMaterial({
    color: key === "mech" ? 1449e3 : 1976122,
    map: pbr.titaniumAlbedo,
    normalMap: pbr.titaniumNormal,
    roughnessMap: pbr.titaniumRoughness,
    metalness: 0.75,
    roughness: 0.32
  });
  const geo = key === "boss" ? new THREE6.BoxGeometry(16, 8, 8) : key === "missile" ? new THREE6.ConeGeometry(0.35, 1.8, 6) : new THREE6.BoxGeometry(1.4, 1.6, 1.4);
  const mesh = new THREE6.Mesh(geo, mat);
  mesh.position.y = key === "boss" ? 4 : 0.8;
  g.add(mesh);
  enhanceModelMaterials(g, key, pbr);
  return g;
}
function normalizeGrounded(scene, targetHeight) {
  const wrapper = new THREE6.Group();
  wrapper.add(scene);
  const box = new THREE6.Box3().setFromObject(scene);
  const size = new THREE6.Vector3();
  box.getSize(size);
  const h = Math.max(size.y, 1e-3);
  const scale = targetHeight / h;
  scene.scale.setScalar(scale);
  const box2 = new THREE6.Box3().setFromObject(scene);
  const center = new THREE6.Vector3();
  box2.getCenter(center);
  scene.position.x -= center.x;
  scene.position.z -= center.z;
  scene.position.y -= box2.min.y;
  return wrapper;
}
async function loadGameAssets() {
  const gltfLoader = new GLTFLoader();
  const texLoader = new THREE6.TextureLoader();
  const pbr = createProceduralPbrPack();
  const loadTex = (url, isSRGB) => new Promise((resolve) => {
    texLoader.load(
      url,
      (tex) => {
        tex.wrapS = THREE6.RepeatWrapping;
        tex.wrapT = THREE6.RepeatWrapping;
        tex.repeat.set(4, 14);
        if (isSRGB) tex.colorSpace = THREE6.SRGBColorSpace;
        resolve(tex);
      },
      void 0,
      () => {
        const fallback = isSRGB ? pbr.titaniumAlbedo.clone() : pbr.titaniumRoughness.clone();
        fallback.repeat.set(4, 14);
        fallback.needsUpdate = true;
        resolve(fallback);
      }
    );
  });
  const loadModel = (key) => new Promise((resolve) => {
    gltfLoader.load(
      MODEL_PATHS[key],
      (gltf) => {
        const normalized = normalizeGrounded(gltf.scene, TARGET_HEIGHTS[key]);
        enhanceModelMaterials(normalized, key, pbr);
        mergeStaticMeshesByMaterial(normalized);
        resolve(normalized);
      },
      void 0,
      () => {
        resolve(makeFallbackModel(key, pbr));
      }
    );
  });
  const [mech, turret, missile, boss, deckColor, deckNormal, deckRoughness] = await Promise.all([
    loadModel("mech"),
    loadModel("turret"),
    loadModel("missile"),
    loadModel("boss"),
    loadTex("assets/textures/deck_hull.png", true),
    loadTex("assets/textures/deck_hull_normal.png", false),
    loadTex("assets/textures/deck_hull_roughness.png", false)
  ]);
  const drone = createGunshipModel();
  return {
    models: { mech, turret, drone, missile, boss },
    deckColor,
    deckNormal,
    deckRoughness,
    pbr
  };
}
function cloneAssetModel(assets, key) {
  return assets.models[key].clone(true);
}
var MODEL_PATHS, EDGE_COLORS, FRESNEL_COLORS, TARGET_HEIGHTS;
var init_models = __esm({
  "src/models.ts"() {
    init_gunship();
    init_meshMerge();
    init_textures();
    MODEL_PATHS = {
      mech: "assets/models/mech_suit.glb",
      turret: "assets/models/turret_hardpoint.glb",
      drone: "assets/models/shield_drone.glb",
      missile: "assets/models/homing_missile.glb",
      boss: "assets/models/boss_dreadnought.glb"
    };
    EDGE_COLORS = {
      mech: 61695,
      turret: 7261183,
      drone: 6088959,
      missile: 16739115,
      boss: 58879
    };
    FRESNEL_COLORS = {
      mech: 61695,
      turret: 7395583,
      drone: 5953791,
      missile: 16742963,
      boss: 5105919
    };
    TARGET_HEIGHTS = {
      mech: 1.8,
      turret: 1.75,
      drone: 1.05,
      missile: 0.65,
      boss: 10.5
    };
  }
});

// pools/poolCore.ts
import * as THREE7 from "three";
function createHexLatticeGateMaterial() {
  return new THREE7.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE7.DoubleSide,
    blending: THREE7.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE7.Color(16719502) },
      uBaseOpacity: { value: 0.42 }
    },
    vertexShader: (
      /* glsl */
      `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `
    ),
    fragmentShader: (
      /* glsl */
      `
      uniform vec3 uColor;
      uniform float uBaseOpacity;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      float hexDist(vec2 p) {
        p = abs(p);
        return max(dot(p, normalize(vec2(1.0, 1.73205))), p.x);
      }

      void main() {
        // Hexagonal energy lattice tiling
        vec2 uv = vec2(vUv.x * 26.0, vUv.y * 4.5);
        vec2 r = vec2(1.0, 1.73205);
        vec2 h = r * 0.5;
        vec2 a = mod(uv, r) - h;
        vec2 b = mod(uv - h, r) - h;
        vec2 gv = dot(a, a) < dot(b, b) ? a : b;
        float d = hexDist(gv);
        float hexEdge = smoothstep(0.41, 0.48, d);

        // Close-range camera-fade shader: smoothly fades completely transparent within 2.5 meters of camera!
        float camDist = length(cameraPosition - vWorldPos);
        float camFade = smoothstep(0.55, 2.5, camDist);

        float alpha = (0.14 + hexEdge * 0.86) * uBaseOpacity * camFade;
        vec3 col = uColor * (1.0 + hexEdge * 0.85);
        gl_FragColor = vec4(col, alpha);
      }
    `
    )
  });
}
function createCyanChevronBracket(dir) {
  const g = new THREE7.Group();
  const mat = new THREE7.MeshBasicMaterial({
    color: new THREE7.Color(61695).multiplyScalar(1.6),
    toneMapped: false
  });
  const topArm = new THREE7.Mesh(new THREE7.BoxGeometry(0.65, 0.11, 0.14), mat);
  topArm.position.set(0, 0.24, 0);
  topArm.rotation.z = dir * -0.58;
  const botArm = new THREE7.Mesh(new THREE7.BoxGeometry(0.65, 0.11, 0.14), mat);
  botArm.position.set(0, -0.24, 0);
  botArm.rotation.z = dir * 0.58;
  g.add(topArm, botArm);
  return g;
}
function sumStats(list) {
  return list.reduce(
    (acc, s) => ({
      total: acc.total + s.total,
      active: acc.active + s.active,
      parked: acc.parked + s.parked,
      parkedAtYMinus10000: acc.parkedAtYMinus10000 + s.parkedAtYMinus10000
    }),
    { total: 0, active: 0, parked: 0, parkedAtYMinus10000: 0 }
  );
}
var POOL_PARK_Y, ObjectPool, LevelPoolBundle;
var init_poolCore = __esm({
  "pools/poolCore.ts"() {
    init_gunship();
    init_meshMerge();
    init_models();
    POOL_PARK_Y = -1e4;
    ObjectPool = class {
      all = [];
      free = [];
      factory;
      onPark;
      onAcquire;
      constructor(initialSize, factory, onPark, onAcquire) {
        this.factory = factory;
        this.onPark = onPark;
        this.onAcquire = onAcquire;
        for (let i = 0; i < initialSize; i++) {
          const item = this.factory();
          this.parkItem(item);
          this.all.push(item);
          this.free.push(item);
        }
      }
      parkItem(item) {
        item.active = false;
        item.physicsSuspended = true;
        item.movementEnabled = false;
        item.sfxEnabled = false;
        item.vfxEnabled = false;
        item.object3d.position.set(0, POOL_PARK_Y, 0);
        item.object3d.visible = false;
        this.onPark?.(item);
      }
      acquire() {
        let item = this.free.pop();
        if (!item) {
          item = this.factory();
          this.all.push(item);
        }
        item.active = true;
        item.physicsSuspended = false;
        item.movementEnabled = true;
        item.sfxEnabled = true;
        item.vfxEnabled = true;
        item.object3d.visible = true;
        this.onAcquire?.(item);
        return item;
      }
      release(item) {
        if (!item.active && item.physicsSuspended && item.object3d.position.y === POOL_PARK_Y) {
          return;
        }
        this.parkItem(item);
        this.free.push(item);
      }
      releaseAll() {
        this.free.length = 0;
        for (const item of this.all) {
          this.parkItem(item);
          this.free.push(item);
        }
      }
      getStats() {
        let active = 0;
        let parked = 0;
        let parkedAtYMinus10000 = 0;
        for (const item of this.all) {
          if (item.active) {
            active++;
          } else {
            parked++;
            if (item.physicsSuspended && item.object3d.position.y === POOL_PARK_Y) {
              parkedAtYMinus10000++;
            }
          }
        }
        return { total: this.all.length, active, parked, parkedAtYMinus10000 };
      }
    };
    LevelPoolBundle = class {
      levelName;
      deviceType;
      poolFile;
      // 1. Separate Character Pools (Turrets, Drones, Rushers, Missiles, Boss)
      turretPool;
      dronePool;
      rusherPool;
      missilePool;
      bossPool;
      // 2. Separate Projectile Pools (Player Blaster, Spread, Deflected Lance, Enemy Bolts)
      blasterBoltPool;
      spreadBoltPool;
      lanceBoltPool;
      enemyBoltPool;
      // 3. Separate Environment Pools (Trackside Flanks, Midground Towers, Cargo Barges, Laser Hazards)
      flankPropPool;
      towerPropPool;
      bargePropPool;
      hazardHorizontalPool;
      hazardOverheadPool;
      hazardVerticalPool;
      constructor(levelName, deviceType, poolFile, capacities, ctx) {
        this.levelName = levelName;
        this.deviceType = deviceType;
        this.poolFile = poolFile;
        const { scene, assets } = ctx;
        const pbr = assets.pbr;
        const parkEnemy = (e) => {
          e.vel.set(0, 0, 0);
          e.sepVel.set(0, 0, 0);
          e.fireTimer = 99;
          e.hitFlash = 0;
          e.invulnerable = false;
          e.rusherPhase = void 0;
          e.rusherHoverTimer = 0;
          e.vulnerableTimer = 0;
          e.firingLevelTimer = 0;
          e.muzzleFlashTimer = 0;
          e.sfxEnabled = false;
          e.vfxEnabled = false;
          e.movementEnabled = false;
          if (e.muzzleFlash) e.muzzleFlash.visible = false;
          if (e.thrusterFlames) {
            for (const f of e.thrusterFlames) f.visible = false;
          }
        };
        const wakeEnemy = (e) => {
          e.sfxEnabled = true;
          e.vfxEnabled = true;
          e.movementEnabled = true;
          if (e.thrusterFlames) {
            for (const f of e.thrusterFlames) f.visible = true;
          }
        };
        this.turretPool = new ObjectPool(
          capacities.turrets,
          () => {
            const group = cloneAssetModel(assets, "turret");
            scene.add(group);
            return {
              active: false,
              physicsSuspended: true,
              object3d: group,
              id: 0,
              kind: "turret",
              group,
              hp: 4,
              maxHp: 4,
              shieldHp: 0,
              vel: new THREE7.Vector3(),
              sepVel: new THREE7.Vector3(),
              baseY: 0,
              targetZ: 18,
              fireTimer: 99,
              age: 0,
              phase: 0,
              scoreValue: 250,
              radius: 1.5,
              hitFlash: 0
            };
          },
          parkEnemy,
          wakeEnemy
        );
        const buildGunshipEnemy = (kind) => {
          const group = cloneAssetModel(assets, "drone");
          const parts = extractGunshipParts(group);
          scene.add(group);
          return {
            active: false,
            physicsSuspended: true,
            object3d: group,
            id: 0,
            kind,
            group,
            hp: 3,
            maxHp: 3,
            shieldHp: kind === "drone" ? 4 : 0,
            vel: new THREE7.Vector3(),
            sepVel: new THREE7.Vector3(),
            baseY: 2,
            targetZ: -12,
            fireTimer: 99,
            age: 0,
            phase: 0,
            scoreValue: kind === "rusher" ? 850 : 400,
            radius: kind === "rusher" ? 1.35 : 1.45,
            hitFlash: 0,
            pitchRad: 0,
            firingLevelTimer: 0,
            muzzleFlashTimer: 0,
            vulnerableTimer: 0,
            invulnerable: false,
            thrusterFlames: parts.thrusterFlames,
            muzzleFlash: parts.muzzleFlash,
            ventralCore: parts.ventralCore,
            chargeIndicators: parts.chargeIndicators,
            hullRipple: parts.hullRipple
          };
        };
        this.dronePool = new ObjectPool(
          capacities.drones,
          () => buildGunshipEnemy("drone"),
          parkEnemy,
          wakeEnemy
        );
        this.rusherPool = new ObjectPool(
          capacities.rushers,
          () => buildGunshipEnemy("rusher"),
          parkEnemy,
          wakeEnemy
        );
        this.missilePool = new ObjectPool(
          capacities.missiles,
          () => {
            const group = cloneAssetModel(assets, "missile");
            const warnRing = new THREE7.Mesh(
              new THREE7.RingGeometry(0.85, 1, 4),
              new THREE7.MeshBasicMaterial({ color: 16733474, side: THREE7.DoubleSide })
            );
            warnRing.position.set(0, 0.3, 0);
            group.add(warnRing);
            scene.add(group);
            return {
              active: false,
              physicsSuspended: true,
              object3d: group,
              id: 0,
              kind: "missile",
              group,
              hp: 2,
              maxHp: 2,
              shieldHp: 0,
              vel: new THREE7.Vector3(),
              sepVel: new THREE7.Vector3(),
              baseY: 2,
              targetZ: 8.4,
              fireTimer: 99,
              age: 0,
              phase: 0,
              scoreValue: 200,
              radius: 1.15,
              hitFlash: 0,
              homingActive: false
            };
          },
          (m) => {
            parkEnemy(m);
            m.homingActive = false;
          }
        );
        this.bossPool = new ObjectPool(
          capacities.bosses,
          () => {
            const group = cloneAssetModel(assets, "boss");
            group.scale.setScalar(1.25);
            scene.add(group);
            const maxPortOffsets = [
              new THREE7.Vector3(-6.2, 4.3, 4.4),
              new THREE7.Vector3(6.2, 4.3, 4.4),
              new THREE7.Vector3(-3, 2.8, 3.9),
              new THREE7.Vector3(3, 2.8, 3.9),
              new THREE7.Vector3(0, 7.8, 2.6)
            ];
            const ports = maxPortOffsets.map((offset, index) => {
              const pg = new THREE7.Group();
              pg.position.copy(offset);
              const coreMesh = new THREE7.Mesh(
                new THREE7.OctahedronGeometry(0.95, 1),
                new THREE7.MeshBasicMaterial({ color: 16752128 })
              );
              const ringMesh = new THREE7.Mesh(
                new THREE7.RingGeometry(1.25, 1.5, 6),
                new THREE7.MeshBasicMaterial({ color: 8191803, side: THREE7.DoubleSide })
              );
              ringMesh.position.z = 0.55;
              pg.add(coreMesh, ringMesh);
              group.add(pg);
              return {
                index,
                group: pg,
                coreMesh,
                ringMesh,
                localOffset: offset,
                hp: 20,
                maxHp: 20,
                destroyed: false,
                hitFlash: 0
              };
            });
            return {
              active: false,
              physicsSuspended: true,
              object3d: group,
              group,
              tier: 1,
              name: "",
              targetZ: -18,
              ports,
              timeLeft: 45,
              maxTime: 45,
              attackTimer: 1.4,
              laserTimer: 3.6,
              missileTimer: 4.8,
              dying: false,
              deathTimer: 0,
              nextExplosionAt: 0,
              explosionStep: 0
            };
          },
          (b) => {
            b.dying = false;
            b.deathTimer = 0;
            b.group.rotation.set(0, 0, 0);
          }
        );
        const parkPlayerBolt = (b) => {
          b.vel.set(0, 0, 0);
          b.life = 0;
          b.movementEnabled = false;
          b.vfxEnabled = false;
          b.sfxEnabled = false;
          b.mesh.visible = false;
          b.targetEnemyId = void 0;
          b.targetBossPortIdx = void 0;
        };
        const wakePlayerBolt = (b) => {
          b.movementEnabled = true;
          b.vfxEnabled = true;
          b.sfxEnabled = true;
        };
        this.blasterBoltPool = new ObjectPool(
          capacities.playerBolts,
          () => {
            const mesh = new THREE7.Mesh(ctx.boltGeo, ctx.boltMat);
            scene.add(mesh);
            return {
              active: false,
              physicsSuspended: true,
              object3d: mesh,
              kind: "blaster",
              mesh,
              vel: new THREE7.Vector3(),
              life: 0,
              damage: 1
            };
          },
          parkPlayerBolt,
          wakePlayerBolt
        );
        this.spreadBoltPool = new ObjectPool(
          capacities.spreadBolts,
          () => {
            const mesh = new THREE7.Mesh(ctx.spreadBoltGeo, ctx.spreadBoltMat);
            scene.add(mesh);
            return {
              active: false,
              physicsSuspended: true,
              object3d: mesh,
              kind: "spread",
              mesh,
              vel: new THREE7.Vector3(),
              life: 0,
              damage: 1.15,
              isSpread: true
            };
          },
          parkPlayerBolt,
          wakePlayerBolt
        );
        this.lanceBoltPool = new ObjectPool(
          capacities.deflectedLances,
          () => {
            const mesh = new THREE7.Mesh(ctx.lanceGeo, ctx.lanceMat);
            scene.add(mesh);
            return {
              active: false,
              physicsSuspended: true,
              object3d: mesh,
              kind: "lance",
              mesh,
              vel: new THREE7.Vector3(),
              life: 0,
              damage: 5.5,
              isDeflectedLance: true
            };
          },
          parkPlayerBolt,
          wakePlayerBolt
        );
        this.enemyBoltPool = new ObjectPool(
          capacities.enemyBolts,
          () => {
            const group = new THREE7.Group();
            const core = new THREE7.Mesh(ctx.enemyBoltCoreGeo, ctx.enemyBoltCoreMat);
            const inner = new THREE7.Mesh(ctx.enemyBoltInnerGeo, ctx.enemyBoltInnerMat);
            const ring = new THREE7.Mesh(ctx.enemyBoltRingGeo, ctx.enemyBoltRingMat);
            group.add(core, inner, ring);
            scene.add(group);
            return {
              active: false,
              physicsSuspended: true,
              object3d: group,
              group,
              ring,
              vel: new THREE7.Vector3(),
              speed: 18,
              turnRate: 0.92,
              homingActive: false,
              trailTimer: 0.04,
              life: 0,
              radius: 0.44
            };
          },
          (b) => {
            b.vel.set(0, 0, 0);
            b.life = 0;
            b.homingActive = false;
            b.movementEnabled = false;
            b.vfxEnabled = false;
            b.sfxEnabled = false;
            b.ring.visible = false;
          },
          (b) => {
            b.movementEnabled = true;
            b.vfxEnabled = true;
            b.sfxEnabled = true;
            b.ring.visible = true;
          }
        );
        const pylonMat = new THREE7.MeshStandardMaterial({
          color: 1779002,
          map: pbr.titaniumAlbedo,
          normalMap: pbr.titaniumNormal,
          roughnessMap: pbr.titaniumRoughness,
          metalness: 0.78,
          roughness: 0.32
        });
        const pylonEdgeMat = new THREE7.LineBasicMaterial({ color: 55551, transparent: true, opacity: 0.34 });
        const archGlowMat = new THREE7.MeshBasicMaterial({ color: 61695, transparent: true, opacity: 0.62 });
        const railMatCyan = new THREE7.MeshBasicMaterial({ color: 61695 });
        const beaconMat = new THREE7.MeshBasicMaterial({ color: 16752128 });
        ctx.sectorAccentMats.push(archGlowMat, railMatCyan);
        let flankBuildIdx = 0;
        this.flankPropPool = new ObjectPool(
          capacities.flankProps,
          () => {
            const i = flankBuildIdx++;
            const chunk = new THREE7.Group();
            for (const side of [-1, 1]) {
              const h = 6.5 + (i * 5 + (side > 0 ? 2 : 0)) % 4 * 1.8;
              const legGeo = new THREE7.BoxGeometry(2, h, 2.4);
              const leg = new THREE7.Mesh(legGeo, pylonMat);
              leg.position.set(side * 16.6, h * 0.5, 0);
              leg.rotation.z = side * 0.14;
              leg.add(new THREE7.LineSegments(new THREE7.EdgesGeometry(legGeo), pylonEdgeMat));
              chunk.add(leg);
              if (i % 2 === 0) {
                const arm = new THREE7.Mesh(new THREE7.BoxGeometry(4.2, 0.55, 0.8), pylonMat);
                arm.position.set(side * 14.4, h - 0.6, 0);
                chunk.add(arm);
                const tipBeacon = new THREE7.Mesh(new THREE7.BoxGeometry(0.35, 0.35, 0.35), beaconMat);
                tipBeacon.position.set(side * 12.4, h - 0.9, 0);
                chunk.add(tipBeacon);
              }
              const strip = new THREE7.Mesh(
                new THREE7.BoxGeometry(0.14, h * 0.65, 0.28),
                i % 2 === 0 ? railMatCyan : beaconMat
              );
              strip.position.set(side * 15.4, h * 0.52, 0);
              chunk.add(strip);
            }
            if (i % 3 === 0) {
              const archFrame = new THREE7.Mesh(new THREE7.TorusGeometry(15.8, 0.32, 6, 20, Math.PI), pylonMat);
              archFrame.position.set(0, 0.5, 0);
              chunk.add(archFrame);
              const archNeon = new THREE7.Mesh(new THREE7.TorusGeometry(15.2, 0.12, 6, 24, Math.PI), archGlowMat);
              archNeon.position.set(0, 0.5, 0.28);
              chunk.add(archNeon);
            }
            mergeStaticMeshesByMaterial(chunk);
            scene.add(chunk);
            return {
              active: false,
              physicsSuspended: true,
              object3d: chunk,
              propType: "flank",
              group: chunk,
              slotIndex: i
            };
          }
        );
        const arcologyMat = new THREE7.MeshStandardMaterial({
          color: 1054504,
          map: pbr.arcologyWindows,
          emissive: new THREE7.Color(5626111),
          emissiveMap: pbr.arcologyWindows,
          emissiveIntensity: 0.72,
          metalness: 0.65,
          roughness: 0.45
        });
        const skybridgeMat = new THREE7.MeshStandardMaterial({
          color: 1383988,
          metalness: 0.75,
          roughness: 0.38
        });
        let towerBuildIdx = 0;
        this.towerPropPool = new ObjectPool(
          capacities.midgroundTowers,
          () => {
            const idx = towerBuildIdx++;
            const i = Math.floor(idx / 2);
            const side = idx % 2 === 0 ? -1 : 1;
            const towerGroup = new THREE7.Group();
            const w = 7 + (i * 3 + (side > 0 ? 1 : 0)) % 4 * 2.2;
            const h = 24 + (i * 7 + (side > 0 ? 3 : 0)) % 5 * 8.5;
            const d = 8 + i % 3 * 2.5;
            const tower = new THREE7.Mesh(new THREE7.BoxGeometry(w, h, d), arcologyMat);
            tower.position.y = h * 0.5 - 8;
            towerGroup.add(tower);
            const crown = new THREE7.Mesh(new THREE7.BoxGeometry(w * 0.55, h * 0.25, d * 0.55), pylonMat);
            crown.position.y = h - 8 + h * 0.12;
            towerGroup.add(crown);
            if (i % 2 === 1) {
              const bridge = new THREE7.Mesh(new THREE7.BoxGeometry(14, 0.9, 1.8), skybridgeMat);
              bridge.position.set(side * 6, h * 0.45 - 6, 0);
              bridge.rotation.z = side * 0.16;
              towerGroup.add(bridge);
            }
            mergeStaticMeshesByMaterial(towerGroup);
            scene.add(towerGroup);
            return {
              active: false,
              physicsSuspended: true,
              object3d: towerGroup,
              propType: "tower",
              group: towerGroup,
              slotIndex: idx
            };
          }
        );
        const bargeMat = new THREE7.MeshStandardMaterial({ color: 1581366, metalness: 0.72, roughness: 0.38 });
        let bargeBuildIdx = 0;
        this.bargePropPool = new ObjectPool(
          capacities.cargoBarges,
          () => {
            const i = bargeBuildIdx++;
            const barge = new THREE7.Group();
            const hull = new THREE7.Mesh(new THREE7.BoxGeometry(3.4, 1.4, 10.5), bargeMat);
            barge.add(hull);
            const navLight = new THREE7.Mesh(
              new THREE7.SphereGeometry(0.24, 6, 6),
              i % 2 === 0 ? beaconMat : railMatCyan
            );
            navLight.position.set(0, 0.95, 4.8);
            barge.add(navLight);
            mergeStaticMeshesByMaterial(barge);
            scene.add(barge);
            return {
              active: false,
              physicsSuspended: true,
              object3d: barge,
              propType: "barge",
              group: barge,
              slotIndex: i
            };
          }
        );
        const frameMat = new THREE7.MeshStandardMaterial({
          color: 1449780,
          map: pbr.titaniumAlbedo,
          normalMap: pbr.titaniumNormal,
          roughnessMap: pbr.titaniumRoughness,
          metalness: 0.78,
          roughness: 0.32
        });
        const chevronMat = new THREE7.MeshStandardMaterial({
          map: pbr.chevronWarning,
          emissive: new THREE7.Color(16752128),
          emissiveMap: pbr.chevronWarning,
          emissiveIntensity: 0.65,
          metalness: 0.65,
          roughness: 0.35
        });
        const parkHazard = (h) => {
          h.state = "telegraph";
          h.timer = 0;
          h.zSpeed = 0;
          h.breached = false;
          h.breachTimer = 0;
          if (h.movingRoot) h.movingRoot.visible = false;
          for (const w of h.warnLines) w.visible = false;
          for (const b of h.beams) b.visible = h.movingRoot ? true : false;
        };
        this.hazardHorizontalPool = new ObjectPool(
          capacities.hazardHorizontal,
          () => {
            const group = new THREE7.Group();
            const beams = [];
            const warnLines = [];
            const warn = new THREE7.Mesh(
              new THREE7.BoxGeometry(26.4, 0.14, 0.16),
              new THREE7.MeshBasicMaterial({ color: 16765990, transparent: true, opacity: 0.55 })
            );
            warn.position.set(0, 1.25, -48);
            group.add(warn);
            warnLines.push(warn);
            const movingRoot = new THREE7.Group();
            movingRoot.position.set(0, 0, -48);
            movingRoot.visible = false;
            const postGeo = new THREE7.BoxGeometry(0.95, 2.35, 1.15);
            const emitterCoreMat = new THREE7.MeshBasicMaterial({ color: 16719482 });
            const postEdgeMat = new THREE7.LineBasicMaterial({ color: 61695, transparent: true, opacity: 0.7 });
            for (const side of [-1, 1]) {
              const post = new THREE7.Mesh(postGeo, frameMat);
              post.position.set(side * 13.4, 1.18, 0);
              post.add(new THREE7.LineSegments(new THREE7.EdgesGeometry(postGeo), postEdgeMat));
              movingRoot.add(post);
              for (const ey of [0.55, 1.25, 1.95]) {
                const node = new THREE7.Mesh(new THREE7.CylinderGeometry(0.18, 0.22, 0.35, 8), emitterCoreMat);
                node.rotation.z = Math.PI / 2;
                node.position.set(side * 12.85, ey, 0);
                movingRoot.add(node);
              }
            }
            const groundStrip = new THREE7.Mesh(
              new THREE7.PlaneGeometry(26.2, 2.4),
              new THREE7.MeshBasicMaterial({
                color: 61695,
                transparent: true,
                opacity: 0.18,
                side: THREE7.DoubleSide,
                depthWrite: false
              })
            );
            groundStrip.rotation.x = -Math.PI / 2;
            groundStrip.position.set(0, 0.04, 0);
            movingRoot.add(groundStrip);
            for (const barY of [0.55, 1.25, 1.95]) {
              const bar = new THREE7.Mesh(
                new THREE7.CylinderGeometry(barY === 1.95 ? 0.11 : 0.08, barY === 1.95 ? 0.11 : 0.08, 26.2, 8),
                new THREE7.MeshBasicMaterial({ color: 16719482, transparent: true, opacity: 0.92 })
              );
              bar.rotation.z = Math.PI / 2;
              bar.position.set(0, barY, 0);
              movingRoot.add(bar);
              beams.push(bar);
            }
            group.add(movingRoot);
            scene.add(group);
            return {
              active: false,
              physicsSuspended: true,
              object3d: group,
              group,
              kind: "horizontal_sweep",
              state: "telegraph",
              timer: 0,
              telegraphDur: 0.65,
              activeDur: 3.1,
              zPos: -48,
              zSpeed: 0,
              movingRoot,
              laneXs: [],
              beams,
              warnLines
            };
          },
          parkHazard
        );
        this.hazardOverheadPool = new ObjectPool(
          capacities.hazardOverhead,
          () => {
            const group = new THREE7.Group();
            const beams = [];
            const warnLines = [];
            const warn = new THREE7.Mesh(
              new THREE7.BoxGeometry(26.6, 0.18, 0.2),
              new THREE7.MeshBasicMaterial({ color: 16752128, transparent: true, opacity: 0.68 })
            );
            warn.position.set(0, 2.35, -50);
            group.add(warn);
            warnLines.push(warn);
            const movingRoot = new THREE7.Group();
            movingRoot.position.set(0, 0, -50);
            movingRoot.visible = false;
            const stanchionGeo = new THREE7.BoxGeometry(1.1, 7.6, 1.45);
            const cyanEdgeMat = new THREE7.LineBasicMaterial({ color: 61695, transparent: true, opacity: 0.72 });
            const amberEdgeMat = new THREE7.LineBasicMaterial({ color: 16752128, transparent: true, opacity: 0.9 });
            for (const side of [-1, 1]) {
              const stanchion = new THREE7.Mesh(stanchionGeo, frameMat);
              stanchion.position.set(side * 13.7, 3.8, 0);
              stanchion.add(new THREE7.LineSegments(new THREE7.EdgesGeometry(stanchionGeo), cyanEdgeMat));
              movingRoot.add(stanchion);
              const clearMarker = new THREE7.Mesh(
                new THREE7.BoxGeometry(0.22, 1.75, 0.28),
                new THREE7.MeshBasicMaterial({ color: 61695 })
              );
              clearMarker.position.set(side * 13.05, 0.9, 0.62);
              movingRoot.add(clearMarker);
            }
            const trussGeo = new THREE7.BoxGeometry(27.6, 1.6, 1.55);
            const truss = new THREE7.Mesh(trussGeo, chevronMat);
            truss.position.set(0, 4.15, 0);
            truss.add(new THREE7.LineSegments(new THREE7.EdgesGeometry(trussGeo), amberEdgeMat));
            movingRoot.add(truss);
            const cutoffBeam = new THREE7.Mesh(
              new THREE7.CylinderGeometry(0.14, 0.14, 26.6, 8),
              new THREE7.MeshBasicMaterial({ color: 16758820 })
            );
            cutoffBeam.rotation.z = Math.PI / 2;
            cutoffBeam.position.set(0, 2.25, 0);
            movingRoot.add(cutoffBeam);
            beams.push(cutoffBeam);
            const coneGeo = new THREE7.ConeGeometry(1.7, 2.2, 10, 1, true);
            const coneMat = new THREE7.MeshBasicMaterial({
              color: 16752128,
              transparent: true,
              opacity: 0.12,
              side: THREE7.DoubleSide,
              blending: THREE7.AdditiveBlending,
              depthWrite: false
            });
            for (const cx of [-8.5, -2.8, 2.8, 8.5]) {
              const lightCone = new THREE7.Mesh(coneGeo, coneMat);
              lightCone.position.set(cx, 1.15, 0);
              movingRoot.add(lightCone);
            }
            group.add(movingRoot);
            scene.add(group);
            return {
              active: false,
              physicsSuspended: true,
              object3d: group,
              group,
              kind: "overhead_gate",
              state: "telegraph",
              timer: 0,
              telegraphDur: 0.72,
              activeDur: 3.1,
              zPos: -50,
              zSpeed: 0,
              movingRoot,
              laneXs: [],
              beams,
              warnLines
            };
          },
          parkHazard
        );
        const hexLatticeMat = createHexLatticeGateMaterial();
        const magentaEdgeBeamMat = new THREE7.MeshBasicMaterial({
          color: new THREE7.Color(16719502).multiplyScalar(1.65),
          toneMapped: false
        });
        this.hazardVerticalPool = new ObjectPool(
          capacities.hazardVertical,
          () => {
            const group = new THREE7.Group();
            const beams = [];
            const warnLines = [];
            for (let i = 0; i < 3; i++) {
              const warn = new THREE7.Mesh(
                new THREE7.BoxGeometry(0.24, 0.08, 72),
                new THREE7.MeshBasicMaterial({ color: 16765990, transparent: true, opacity: 0.55 })
              );
              warn.position.set(0, 0.08, -24);
              group.add(warn);
              warnLines.push(warn);
              const laneGroup = new THREE7.Mesh(
                new THREE7.BoxGeometry(0.14, 0.16, 72),
                magentaEdgeBeamMat
              );
              laneGroup.position.set(0, 0.16, -24);
              laneGroup.visible = false;
              const topBeam = new THREE7.Mesh(
                new THREE7.BoxGeometry(0.14, 0.16, 72),
                magentaEdgeBeamMat
              );
              topBeam.position.set(0, 2.75, 0);
              laneGroup.add(topBeam);
              for (const pz of [-24, 0, 24]) {
                const pylon = new THREE7.Mesh(new THREE7.BoxGeometry(0.55, 2.95, 0.72), frameMat);
                pylon.position.set(0, 1.38, pz);
                const emitRing = new THREE7.Mesh(new THREE7.BoxGeometry(0.62, 0.14, 0.76), magentaEdgeBeamMat);
                emitRing.position.set(0, 1.25, 0);
                pylon.add(emitRing);
                laneGroup.add(pylon);
              }
              const hexGrid = new THREE7.Mesh(
                new THREE7.PlaneGeometry(72, 2.7),
                hexLatticeMat
              );
              hexGrid.rotation.y = Math.PI / 2;
              hexGrid.position.set(0, 1.38, 0);
              laneGroup.add(hexGrid);
              for (const side of [-1, 1]) {
                const chev = createCyanChevronBracket(side);
                chev.position.set(side * 1.45, 1.45, 14);
                laneGroup.add(chev);
              }
              group.add(laneGroup);
              beams.push(laneGroup);
            }
            scene.add(group);
            return {
              active: false,
              physicsSuspended: true,
              object3d: group,
              group,
              kind: "vertical_lanes",
              state: "telegraph",
              timer: 0,
              telegraphDur: 1.05,
              activeDur: 1.45,
              zPos: 0,
              zSpeed: 0,
              laneXs: [0, 0, 0],
              beams,
              warnLines
            };
          },
          parkHazard
        );
      }
      setActiveSector(levelName, poolFile) {
        this.levelName = levelName;
        this.poolFile = poolFile;
      }
      releaseEnemy(e) {
        if (e.kind === "turret") this.turretPool.release(e);
        else if (e.kind === "drone") this.dronePool.release(e);
        else if (e.kind === "rusher") this.rusherPool.release(e);
        else this.missilePool.release(e);
      }
      releasePlayerBolt(b) {
        if (b.kind === "spread") this.spreadBoltPool.release(b);
        else if (b.kind === "lance") this.lanceBoltPool.release(b);
        else this.blasterBoltPool.release(b);
      }
      releaseLaserHazard(h) {
        if (h.kind === "horizontal_sweep") this.hazardHorizontalPool.release(h);
        else if (h.kind === "overhead_gate") this.hazardOverheadPool.release(h);
        else this.hazardVerticalPool.release(h);
      }
      parkAllCombatEntities() {
        this.turretPool.releaseAll();
        this.dronePool.releaseAll();
        this.rusherPool.releaseAll();
        this.missilePool.releaseAll();
        this.bossPool.releaseAll();
        this.blasterBoltPool.releaseAll();
        this.spreadBoltPool.releaseAll();
        this.lanceBoltPool.releaseAll();
        this.enemyBoltPool.releaseAll();
        this.hazardHorizontalPool.releaseAll();
        this.hazardOverheadPool.releaseAll();
        this.hazardVerticalPool.releaseAll();
      }
      parkAll() {
        this.parkAllCombatEntities();
        this.flankPropPool.releaseAll();
        this.towerPropPool.releaseAll();
        this.bargePropPool.releaseAll();
      }
      getStats() {
        return {
          levelName: this.levelName,
          deviceType: this.deviceType,
          poolFile: this.poolFile,
          hologramPoolFile: "pools/hologramPool.ts",
          parkY: POOL_PARK_Y,
          characters: sumStats([
            this.turretPool.getStats(),
            this.dronePool.getStats(),
            this.rusherPool.getStats(),
            this.missilePool.getStats(),
            this.bossPool.getStats()
          ]),
          projectiles: sumStats([
            this.blasterBoltPool.getStats(),
            this.spreadBoltPool.getStats(),
            this.lanceBoltPool.getStats(),
            this.enemyBoltPool.getStats()
          ]),
          environment: sumStats([
            this.flankPropPool.getStats(),
            this.towerPropPool.getStats(),
            this.bargePropPool.getStats(),
            this.hazardHorizontalPool.getStats(),
            this.hazardOverheadPool.getStats(),
            this.hazardVerticalPool.getStats()
          ])
        };
      }
    };
  }
});

// pools/pool_sector1_mobile.ts
function createPool_sector1_mobile(ctx) {
  return new LevelPoolBundle(
    "sector1",
    "mobile",
    "pools/pool_sector1_mobile.ts",
    POOL_CAPACITIES_SECTOR1_MOBILE,
    ctx
  );
}
var POOL_CAPACITIES_SECTOR1_MOBILE;
var init_pool_sector1_mobile = __esm({
  "pools/pool_sector1_mobile.ts"() {
    init_poolCore();
    POOL_CAPACITIES_SECTOR1_MOBILE = {
      turrets: 6,
      drones: 6,
      rushers: 2,
      missiles: 5,
      bosses: 1,
      playerBolts: 120,
      spreadBolts: 160,
      deflectedLances: 36,
      enemyBolts: 64,
      flankProps: 12,
      midgroundTowers: 0,
      cargoBarges: 4,
      hazardHorizontal: 2,
      hazardOverhead: 2,
      hazardVertical: 2
    };
  }
});

// levels/mobile/images_sector1_mobile/manifest.ts
var IMAGES_SECTOR1_MOBILE;
var init_manifest = __esm({
  "levels/mobile/images_sector1_mobile/manifest.ts"() {
    IMAGES_SECTOR1_MOBILE = {
      folderName: "images_sector1_mobile",
      levelName: "sector1",
      deviceType: "mobile",
      glbModels: {
        mech: "assets/models/mech_suit.glb",
        turret: "assets/models/turret_hardpoint.glb",
        drone: "assets/models/shield_drone.glb",
        missile: "assets/models/homing_missile.glb",
        boss: "assets/models/boss_dreadnought.glb"
      },
      proceduralCharacters: {
        gunshipScaleMult: 1.04,
        rimIntensity: 0.38,
        accentColor: 61695
      },
      proceduralEnvironment: {
        deckTextureRepeat: [4, 14],
        flankCount: 10,
        towerCount: 8,
        bargeCount: 3
      },
      proceduralProjectiles: {
        playerBoltColor: 62975,
        spreadBoltColor: 61695,
        lanceColor: 10288383,
        enemyBoltColor: 16719758
      }
    };
  }
});

// levels/mobile/sector1.ts
var baseSector, LEVEL_SECTOR1_MOBILE;
var init_sector1 = __esm({
  "levels/mobile/sector1.ts"() {
    init_hologramPool();
    init_pool_sector1_mobile();
    init_sectors();
    init_manifest();
    baseSector = SECTORS[0];
    LEVEL_SECTOR1_MOBILE = {
      levelName: "sector1",
      sectorIndex: 1,
      deviceType: "mobile",
      poolFile: "pools/pool_sector1_mobile.ts",
      hologramPoolFile: HOLOGRAM_POOL_FILE,
      imagesDir: "levels/mobile/images_sector1_mobile",
      sector: {
        ...baseSector,
        fogDensity: Number((baseSector.fogDensity * 0.96).toFixed(5))
      },
      tuning: {
        cameraFovLandscape: 58,
        cameraFovPortrait: 68,
        cameraBehindDist: 6.6,
        cameraBaseHeight: 2.4,
        dprCap: 1.25,
        bloomStrength: 0.24,
        shakeScale: 0.85,
        chromaScale: 0.85,
        fogDensityScale: 0.96,
        enemySpeedScale: 0.96,
        aimAssistScale: 1.15,
        rusherMinDist: 2,
        rusherRetreatDist: 3.5,
        flightSuitCards: {
          fontFamily: "sans-serif",
          eyebrowSize: "clamp(0.6875rem, 0.58rem + 0.5vw, 0.875rem)",
          titleSize: "clamp(1.125rem, 0.85rem + 1.4vw, 1.625rem)",
          tagSize: "clamp(0.6875rem, 0.6rem + 0.4vw, 0.8125rem)",
          nameSize: "clamp(0.95rem, 0.82rem + 0.65vw, 1.1875rem)",
          descSize: "clamp(0.8125rem, 0.72rem + 0.45vw, 0.95rem)"
        }
      },
      images: IMAGES_SECTOR1_MOBILE,
      poolCapacities: POOL_CAPACITIES_SECTOR1_MOBILE,
      hologramPool: createHologramPoolConfig("mobile", baseSector.code)
    };
  }
});

// pools/pool_sector2_mobile.ts
function createPool_sector2_mobile(ctx) {
  return new LevelPoolBundle(
    "sector2",
    "mobile",
    "pools/pool_sector2_mobile.ts",
    POOL_CAPACITIES_SECTOR2_MOBILE,
    ctx
  );
}
var POOL_CAPACITIES_SECTOR2_MOBILE;
var init_pool_sector2_mobile = __esm({
  "pools/pool_sector2_mobile.ts"() {
    init_poolCore();
    POOL_CAPACITIES_SECTOR2_MOBILE = {
      turrets: 7,
      drones: 7,
      rushers: 2,
      missiles: 6,
      bosses: 1,
      playerBolts: 120,
      spreadBolts: 160,
      deflectedLances: 36,
      enemyBolts: 64,
      flankProps: 12,
      midgroundTowers: 0,
      cargoBarges: 4,
      hazardHorizontal: 2,
      hazardOverhead: 2,
      hazardVertical: 2
    };
  }
});

// levels/mobile/images_sector2_mobile/manifest.ts
var IMAGES_SECTOR2_MOBILE;
var init_manifest2 = __esm({
  "levels/mobile/images_sector2_mobile/manifest.ts"() {
    IMAGES_SECTOR2_MOBILE = {
      folderName: "images_sector2_mobile",
      levelName: "sector2",
      deviceType: "mobile",
      glbModels: {
        mech: "assets/models/mech_suit.glb",
        turret: "assets/models/turret_hardpoint.glb",
        drone: "assets/models/shield_drone.glb",
        missile: "assets/models/homing_missile.glb",
        boss: "assets/models/boss_dreadnought.glb"
      },
      proceduralCharacters: {
        gunshipScaleMult: 1.04,
        rimIntensity: 0.38,
        accentColor: 16752128
      },
      proceduralEnvironment: {
        deckTextureRepeat: [4, 14],
        flankCount: 10,
        towerCount: 8,
        bargeCount: 3
      },
      proceduralProjectiles: {
        playerBoltColor: 62975,
        spreadBoltColor: 16752128,
        lanceColor: 10288383,
        enemyBoltColor: 58879
      }
    };
  }
});

// levels/mobile/sector2.ts
var baseSector2, LEVEL_SECTOR2_MOBILE;
var init_sector2 = __esm({
  "levels/mobile/sector2.ts"() {
    init_hologramPool();
    init_pool_sector2_mobile();
    init_sectors();
    init_manifest2();
    baseSector2 = SECTORS[1];
    LEVEL_SECTOR2_MOBILE = {
      levelName: "sector2",
      sectorIndex: 2,
      deviceType: "mobile",
      poolFile: "pools/pool_sector2_mobile.ts",
      hologramPoolFile: HOLOGRAM_POOL_FILE,
      imagesDir: "levels/mobile/images_sector2_mobile",
      sector: {
        ...baseSector2,
        fogDensity: Number((baseSector2.fogDensity * 0.96).toFixed(5))
      },
      tuning: {
        cameraFovLandscape: 58,
        cameraFovPortrait: 68,
        cameraBehindDist: 6.6,
        cameraBaseHeight: 2.4,
        dprCap: 1.25,
        bloomStrength: 0.24,
        shakeScale: 0.85,
        chromaScale: 0.85,
        fogDensityScale: 0.96,
        enemySpeedScale: 0.96,
        aimAssistScale: 1.15,
        rusherMinDist: 2,
        rusherRetreatDist: 3.5,
        flightSuitCards: {
          fontFamily: "sans-serif",
          eyebrowSize: "clamp(0.6875rem, 0.58rem + 0.5vw, 0.875rem)",
          titleSize: "clamp(1.125rem, 0.85rem + 1.4vw, 1.625rem)",
          tagSize: "clamp(0.6875rem, 0.6rem + 0.4vw, 0.8125rem)",
          nameSize: "clamp(0.95rem, 0.82rem + 0.65vw, 1.1875rem)",
          descSize: "clamp(0.8125rem, 0.72rem + 0.45vw, 0.95rem)"
        }
      },
      images: IMAGES_SECTOR2_MOBILE,
      poolCapacities: POOL_CAPACITIES_SECTOR2_MOBILE,
      hologramPool: createHologramPoolConfig("mobile", baseSector2.code)
    };
  }
});

// pools/pool_sector3_mobile.ts
function createPool_sector3_mobile(ctx) {
  return new LevelPoolBundle(
    "sector3",
    "mobile",
    "pools/pool_sector3_mobile.ts",
    POOL_CAPACITIES_SECTOR3_MOBILE,
    ctx
  );
}
var POOL_CAPACITIES_SECTOR3_MOBILE;
var init_pool_sector3_mobile = __esm({
  "pools/pool_sector3_mobile.ts"() {
    init_poolCore();
    POOL_CAPACITIES_SECTOR3_MOBILE = {
      turrets: 8,
      drones: 8,
      rushers: 2,
      missiles: 7,
      bosses: 1,
      playerBolts: 120,
      spreadBolts: 160,
      deflectedLances: 36,
      enemyBolts: 64,
      flankProps: 12,
      midgroundTowers: 0,
      cargoBarges: 4,
      hazardHorizontal: 2,
      hazardOverhead: 2,
      hazardVertical: 2
    };
  }
});

// levels/mobile/images_sector3_mobile/manifest.ts
var IMAGES_SECTOR3_MOBILE;
var init_manifest3 = __esm({
  "levels/mobile/images_sector3_mobile/manifest.ts"() {
    IMAGES_SECTOR3_MOBILE = {
      folderName: "images_sector3_mobile",
      levelName: "sector3",
      deviceType: "mobile",
      glbModels: {
        mech: "assets/models/mech_suit.glb",
        turret: "assets/models/turret_hardpoint.glb",
        drone: "assets/models/shield_drone.glb",
        missile: "assets/models/homing_missile.glb",
        boss: "assets/models/boss_dreadnought.glb"
      },
      proceduralCharacters: {
        gunshipScaleMult: 1.04,
        rimIntensity: 0.38,
        accentColor: 10378495
      },
      proceduralEnvironment: {
        deckTextureRepeat: [4, 14],
        flankCount: 10,
        towerCount: 8,
        bargeCount: 3
      },
      proceduralProjectiles: {
        playerBoltColor: 62975,
        spreadBoltColor: 10378495,
        lanceColor: 10288383,
        enemyBoltColor: 61695
      }
    };
  }
});

// levels/mobile/sector3.ts
var baseSector3, LEVEL_SECTOR3_MOBILE;
var init_sector3 = __esm({
  "levels/mobile/sector3.ts"() {
    init_hologramPool();
    init_pool_sector3_mobile();
    init_sectors();
    init_manifest3();
    baseSector3 = SECTORS[2];
    LEVEL_SECTOR3_MOBILE = {
      levelName: "sector3",
      sectorIndex: 3,
      deviceType: "mobile",
      poolFile: "pools/pool_sector3_mobile.ts",
      hologramPoolFile: HOLOGRAM_POOL_FILE,
      imagesDir: "levels/mobile/images_sector3_mobile",
      sector: {
        ...baseSector3,
        fogDensity: Number((baseSector3.fogDensity * 0.96).toFixed(5))
      },
      tuning: {
        cameraFovLandscape: 58,
        cameraFovPortrait: 68,
        cameraBehindDist: 6.6,
        cameraBaseHeight: 2.4,
        dprCap: 1.25,
        bloomStrength: 0.24,
        shakeScale: 0.85,
        chromaScale: 0.85,
        fogDensityScale: 0.96,
        enemySpeedScale: 0.96,
        aimAssistScale: 1.15,
        rusherMinDist: 2,
        rusherRetreatDist: 3.5,
        flightSuitCards: {
          fontFamily: "sans-serif",
          eyebrowSize: "clamp(0.6875rem, 0.58rem + 0.5vw, 0.875rem)",
          titleSize: "clamp(1.125rem, 0.85rem + 1.4vw, 1.625rem)",
          tagSize: "clamp(0.6875rem, 0.6rem + 0.4vw, 0.8125rem)",
          nameSize: "clamp(0.95rem, 0.82rem + 0.65vw, 1.1875rem)",
          descSize: "clamp(0.8125rem, 0.72rem + 0.45vw, 0.95rem)"
        }
      },
      images: IMAGES_SECTOR3_MOBILE,
      poolCapacities: POOL_CAPACITIES_SECTOR3_MOBILE,
      hologramPool: createHologramPoolConfig("mobile", baseSector3.code)
    };
  }
});

// pools/pool_sector4_mobile.ts
function createPool_sector4_mobile(ctx) {
  return new LevelPoolBundle(
    "sector4",
    "mobile",
    "pools/pool_sector4_mobile.ts",
    POOL_CAPACITIES_SECTOR4_MOBILE,
    ctx
  );
}
var POOL_CAPACITIES_SECTOR4_MOBILE;
var init_pool_sector4_mobile = __esm({
  "pools/pool_sector4_mobile.ts"() {
    init_poolCore();
    POOL_CAPACITIES_SECTOR4_MOBILE = {
      turrets: 8,
      drones: 8,
      rushers: 2,
      missiles: 8,
      bosses: 1,
      playerBolts: 120,
      spreadBolts: 160,
      deflectedLances: 36,
      enemyBolts: 64,
      flankProps: 12,
      midgroundTowers: 0,
      cargoBarges: 4,
      hazardHorizontal: 2,
      hazardOverhead: 2,
      hazardVertical: 2
    };
  }
});

// levels/mobile/images_sector4_mobile/manifest.ts
var IMAGES_SECTOR4_MOBILE;
var init_manifest4 = __esm({
  "levels/mobile/images_sector4_mobile/manifest.ts"() {
    IMAGES_SECTOR4_MOBILE = {
      folderName: "images_sector4_mobile",
      levelName: "sector4",
      deviceType: "mobile",
      glbModels: {
        mech: "assets/models/mech_suit.glb",
        turret: "assets/models/turret_hardpoint.glb",
        drone: "assets/models/shield_drone.glb",
        missile: "assets/models/homing_missile.glb",
        boss: "assets/models/boss_dreadnought.glb"
      },
      proceduralCharacters: {
        gunshipScaleMult: 1.04,
        rimIntensity: 0.38,
        accentColor: 16722541
      },
      proceduralEnvironment: {
        deckTextureRepeat: [4, 14],
        flankCount: 10,
        towerCount: 8,
        bargeCount: 3
      },
      proceduralProjectiles: {
        playerBoltColor: 62975,
        spreadBoltColor: 16722541,
        lanceColor: 10288383,
        enemyBoltColor: 16752128
      }
    };
  }
});

// levels/mobile/sector4.ts
var baseSector4, LEVEL_SECTOR4_MOBILE;
var init_sector4 = __esm({
  "levels/mobile/sector4.ts"() {
    init_hologramPool();
    init_pool_sector4_mobile();
    init_sectors();
    init_manifest4();
    baseSector4 = SECTORS[3];
    LEVEL_SECTOR4_MOBILE = {
      levelName: "sector4",
      sectorIndex: 4,
      deviceType: "mobile",
      poolFile: "pools/pool_sector4_mobile.ts",
      hologramPoolFile: HOLOGRAM_POOL_FILE,
      imagesDir: "levels/mobile/images_sector4_mobile",
      sector: {
        ...baseSector4,
        fogDensity: Number((baseSector4.fogDensity * 0.96).toFixed(5))
      },
      tuning: {
        cameraFovLandscape: 58,
        cameraFovPortrait: 68,
        cameraBehindDist: 6.6,
        cameraBaseHeight: 2.4,
        dprCap: 1.25,
        bloomStrength: 0.24,
        shakeScale: 0.85,
        chromaScale: 0.85,
        fogDensityScale: 0.96,
        enemySpeedScale: 0.96,
        aimAssistScale: 1.15,
        rusherMinDist: 2,
        rusherRetreatDist: 3.5,
        flightSuitCards: {
          fontFamily: "sans-serif",
          eyebrowSize: "clamp(0.6875rem, 0.58rem + 0.5vw, 0.875rem)",
          titleSize: "clamp(1.125rem, 0.85rem + 1.4vw, 1.625rem)",
          tagSize: "clamp(0.6875rem, 0.6rem + 0.4vw, 0.8125rem)",
          nameSize: "clamp(0.95rem, 0.82rem + 0.65vw, 1.1875rem)",
          descSize: "clamp(0.8125rem, 0.72rem + 0.45vw, 0.95rem)"
        }
      },
      images: IMAGES_SECTOR4_MOBILE,
      poolCapacities: POOL_CAPACITIES_SECTOR4_MOBILE,
      hologramPool: createHologramPoolConfig("mobile", baseSector4.code)
    };
  }
});

// pools/pool_sector5_mobile.ts
function createPool_sector5_mobile(ctx) {
  return new LevelPoolBundle(
    "sector5",
    "mobile",
    "pools/pool_sector5_mobile.ts",
    POOL_CAPACITIES_SECTOR5_MOBILE,
    ctx
  );
}
var POOL_CAPACITIES_SECTOR5_MOBILE;
var init_pool_sector5_mobile = __esm({
  "pools/pool_sector5_mobile.ts"() {
    init_poolCore();
    POOL_CAPACITIES_SECTOR5_MOBILE = {
      turrets: 9,
      drones: 9,
      rushers: 2,
      missiles: 8,
      bosses: 1,
      playerBolts: 120,
      spreadBolts: 160,
      deflectedLances: 36,
      enemyBolts: 64,
      flankProps: 12,
      midgroundTowers: 0,
      cargoBarges: 4,
      hazardHorizontal: 2,
      hazardOverhead: 2,
      hazardVertical: 2
    };
  }
});

// levels/mobile/images_sector5_mobile/manifest.ts
var IMAGES_SECTOR5_MOBILE;
var init_manifest5 = __esm({
  "levels/mobile/images_sector5_mobile/manifest.ts"() {
    IMAGES_SECTOR5_MOBILE = {
      folderName: "images_sector5_mobile",
      levelName: "sector5",
      deviceType: "mobile",
      glbModels: {
        mech: "assets/models/mech_suit.glb",
        turret: "assets/models/turret_hardpoint.glb",
        drone: "assets/models/shield_drone.glb",
        missile: "assets/models/homing_missile.glb",
        boss: "assets/models/boss_dreadnought.glb"
      },
      proceduralCharacters: {
        gunshipScaleMult: 1.04,
        rimIntensity: 0.38,
        accentColor: 61695
      },
      proceduralEnvironment: {
        deckTextureRepeat: [4, 14],
        flankCount: 10,
        towerCount: 8,
        bargeCount: 3
      },
      proceduralProjectiles: {
        playerBoltColor: 62975,
        spreadBoltColor: 61695,
        lanceColor: 10288383,
        enemyBoltColor: 16758528
      }
    };
  }
});

// levels/mobile/sector5.ts
var baseSector5, LEVEL_SECTOR5_MOBILE;
var init_sector5 = __esm({
  "levels/mobile/sector5.ts"() {
    init_hologramPool();
    init_pool_sector5_mobile();
    init_sectors();
    init_manifest5();
    baseSector5 = SECTORS[4];
    LEVEL_SECTOR5_MOBILE = {
      levelName: "sector5",
      sectorIndex: 5,
      deviceType: "mobile",
      poolFile: "pools/pool_sector5_mobile.ts",
      hologramPoolFile: HOLOGRAM_POOL_FILE,
      imagesDir: "levels/mobile/images_sector5_mobile",
      sector: {
        ...baseSector5,
        fogDensity: Number((baseSector5.fogDensity * 0.96).toFixed(5))
      },
      tuning: {
        cameraFovLandscape: 58,
        cameraFovPortrait: 68,
        cameraBehindDist: 6.6,
        cameraBaseHeight: 2.4,
        dprCap: 1.25,
        bloomStrength: 0.24,
        shakeScale: 0.85,
        chromaScale: 0.85,
        fogDensityScale: 0.96,
        enemySpeedScale: 0.96,
        aimAssistScale: 1.15,
        rusherMinDist: 2,
        rusherRetreatDist: 3.5,
        flightSuitCards: {
          fontFamily: "sans-serif",
          eyebrowSize: "clamp(0.6875rem, 0.58rem + 0.5vw, 0.875rem)",
          titleSize: "clamp(1.125rem, 0.85rem + 1.4vw, 1.625rem)",
          tagSize: "clamp(0.6875rem, 0.6rem + 0.4vw, 0.8125rem)",
          nameSize: "clamp(0.95rem, 0.82rem + 0.65vw, 1.1875rem)",
          descSize: "clamp(0.8125rem, 0.72rem + 0.45vw, 0.95rem)"
        }
      },
      images: IMAGES_SECTOR5_MOBILE,
      poolCapacities: POOL_CAPACITIES_SECTOR5_MOBILE,
      hologramPool: createHologramPoolConfig("mobile", baseSector5.code)
    };
  }
});

// levels/mobile/index.ts
var mobile_exports = {};
__export(mobile_exports, {
  MOBILE_LEVEL_PACK: () => MOBILE_LEVEL_PACK
});
var LEVELS, MOBILE_LEVEL_PACK;
var init_mobile = __esm({
  "levels/mobile/index.ts"() {
    init_sectors();
    init_sector1();
    init_sector2();
    init_sector3();
    init_sector4();
    init_sector5();
    LEVELS = [
      LEVEL_SECTOR1_MOBILE,
      LEVEL_SECTOR2_MOBILE,
      LEVEL_SECTOR3_MOBILE,
      LEVEL_SECTOR4_MOBILE,
      LEVEL_SECTOR5_MOBILE
    ];
    MOBILE_LEVEL_PACK = {
      deviceType: "mobile",
      levels: LEVELS,
      getLevel(sectorNumber) {
        if (sectorNumber <= LEVELS.length) {
          return LEVELS[Math.max(0, sectorNumber - 1)];
        }
        const base = LEVELS[(sectorNumber - 1) % LEVELS.length];
        const overdriveSector = getSectorConfig(sectorNumber);
        return {
          ...base,
          sectorIndex: sectorNumber,
          sector: {
            ...overdriveSector,
            fogDensity: Number((overdriveSector.fogDensity * base.tuning.fogDensityScale).toFixed(5))
          },
          hologramPool: {
            ...base.hologramPool,
            label: overdriveSector.code
          }
        };
      }
    };
  }
});

// pools/pool_sector1_vr.ts
function createPool_sector1_vr(ctx) {
  return new LevelPoolBundle(
    "sector1",
    "vr",
    "pools/pool_sector1_vr.ts",
    POOL_CAPACITIES_SECTOR1_VR,
    ctx
  );
}
var POOL_CAPACITIES_SECTOR1_VR;
var init_pool_sector1_vr = __esm({
  "pools/pool_sector1_vr.ts"() {
    init_poolCore();
    POOL_CAPACITIES_SECTOR1_VR = {
      turrets: 7,
      drones: 7,
      rushers: 2,
      missiles: 6,
      bosses: 1,
      playerBolts: 120,
      spreadBolts: 160,
      deflectedLances: 36,
      enemyBolts: 64,
      flankProps: 14,
      midgroundTowers: 0,
      cargoBarges: 5,
      hazardHorizontal: 2,
      hazardOverhead: 2,
      hazardVertical: 2
    };
  }
});

// levels/vr/images_sector1_vr/manifest.ts
var IMAGES_SECTOR1_VR;
var init_manifest6 = __esm({
  "levels/vr/images_sector1_vr/manifest.ts"() {
    IMAGES_SECTOR1_VR = {
      folderName: "images_sector1_vr",
      levelName: "sector1",
      deviceType: "vr",
      glbModels: {
        mech: "assets/models/mech_suit.glb",
        turret: "assets/models/turret_hardpoint.glb",
        drone: "assets/models/shield_drone.glb",
        missile: "assets/models/homing_missile.glb",
        boss: "assets/models/boss_dreadnought.glb"
      },
      proceduralCharacters: {
        gunshipScaleMult: 1,
        rimIntensity: 0.42,
        accentColor: 61695
      },
      proceduralEnvironment: {
        deckTextureRepeat: [4, 14],
        flankCount: 12,
        towerCount: 10,
        bargeCount: 4
      },
      proceduralProjectiles: {
        playerBoltColor: 62975,
        spreadBoltColor: 61695,
        lanceColor: 10288383,
        enemyBoltColor: 16719758
      }
    };
  }
});

// levels/vr/sector1.ts
var baseSector6, LEVEL_SECTOR1_VR;
var init_sector12 = __esm({
  "levels/vr/sector1.ts"() {
    init_hologramPool();
    init_pool_sector1_vr();
    init_sectors();
    init_manifest6();
    baseSector6 = SECTORS[0];
    LEVEL_SECTOR1_VR = {
      levelName: "sector1",
      sectorIndex: 1,
      deviceType: "vr",
      poolFile: "pools/pool_sector1_vr.ts",
      hologramPoolFile: HOLOGRAM_POOL_FILE,
      imagesDir: "levels/vr/images_sector1_vr",
      sector: {
        ...baseSector6,
        fogDensity: Number((baseSector6.fogDensity * 0.92).toFixed(5))
      },
      tuning: {
        cameraFovLandscape: 72,
        cameraFovPortrait: 72,
        cameraBehindDist: 6.2,
        cameraBaseHeight: 2.25,
        dprCap: 1.5,
        bloomStrength: 0.26,
        shakeScale: 0.45,
        chromaScale: 0.35,
        fogDensityScale: 0.92,
        enemySpeedScale: 0.95,
        aimAssistScale: 1.1,
        rusherMinDist: 2,
        rusherRetreatDist: 3.5,
        flightSuitCards: {
          fontFamily: "sans-serif",
          eyebrowSize: "clamp(0.8125rem, 0.7rem + 0.4vw, 1rem)",
          titleSize: "clamp(1.35rem, 1rem + 1.25vw, 2.125rem)",
          tagSize: "clamp(0.8125rem, 0.72rem + 0.3vw, 0.9375rem)",
          nameSize: "clamp(1.125rem, 0.95rem + 0.6vw, 1.45rem)",
          descSize: "clamp(0.9375rem, 0.82rem + 0.4vw, 1.125rem)"
        }
      },
      images: IMAGES_SECTOR1_VR,
      poolCapacities: POOL_CAPACITIES_SECTOR1_VR,
      hologramPool: createHologramPoolConfig("vr", baseSector6.code)
    };
  }
});

// pools/pool_sector2_vr.ts
function createPool_sector2_vr(ctx) {
  return new LevelPoolBundle(
    "sector2",
    "vr",
    "pools/pool_sector2_vr.ts",
    POOL_CAPACITIES_SECTOR2_VR,
    ctx
  );
}
var POOL_CAPACITIES_SECTOR2_VR;
var init_pool_sector2_vr = __esm({
  "pools/pool_sector2_vr.ts"() {
    init_poolCore();
    POOL_CAPACITIES_SECTOR2_VR = {
      turrets: 8,
      drones: 8,
      rushers: 2,
      missiles: 7,
      bosses: 1,
      playerBolts: 120,
      spreadBolts: 160,
      deflectedLances: 36,
      enemyBolts: 64,
      flankProps: 14,
      midgroundTowers: 0,
      cargoBarges: 5,
      hazardHorizontal: 2,
      hazardOverhead: 2,
      hazardVertical: 2
    };
  }
});

// levels/vr/images_sector2_vr/manifest.ts
var IMAGES_SECTOR2_VR;
var init_manifest7 = __esm({
  "levels/vr/images_sector2_vr/manifest.ts"() {
    IMAGES_SECTOR2_VR = {
      folderName: "images_sector2_vr",
      levelName: "sector2",
      deviceType: "vr",
      glbModels: {
        mech: "assets/models/mech_suit.glb",
        turret: "assets/models/turret_hardpoint.glb",
        drone: "assets/models/shield_drone.glb",
        missile: "assets/models/homing_missile.glb",
        boss: "assets/models/boss_dreadnought.glb"
      },
      proceduralCharacters: {
        gunshipScaleMult: 1,
        rimIntensity: 0.42,
        accentColor: 16752128
      },
      proceduralEnvironment: {
        deckTextureRepeat: [4, 14],
        flankCount: 12,
        towerCount: 10,
        bargeCount: 4
      },
      proceduralProjectiles: {
        playerBoltColor: 62975,
        spreadBoltColor: 16752128,
        lanceColor: 10288383,
        enemyBoltColor: 58879
      }
    };
  }
});

// levels/vr/sector2.ts
var baseSector7, LEVEL_SECTOR2_VR;
var init_sector22 = __esm({
  "levels/vr/sector2.ts"() {
    init_hologramPool();
    init_pool_sector2_vr();
    init_sectors();
    init_manifest7();
    baseSector7 = SECTORS[1];
    LEVEL_SECTOR2_VR = {
      levelName: "sector2",
      sectorIndex: 2,
      deviceType: "vr",
      poolFile: "pools/pool_sector2_vr.ts",
      hologramPoolFile: HOLOGRAM_POOL_FILE,
      imagesDir: "levels/vr/images_sector2_vr",
      sector: {
        ...baseSector7,
        fogDensity: Number((baseSector7.fogDensity * 0.92).toFixed(5))
      },
      tuning: {
        cameraFovLandscape: 72,
        cameraFovPortrait: 72,
        cameraBehindDist: 6.2,
        cameraBaseHeight: 2.25,
        dprCap: 1.5,
        bloomStrength: 0.26,
        shakeScale: 0.45,
        chromaScale: 0.35,
        fogDensityScale: 0.92,
        enemySpeedScale: 0.95,
        aimAssistScale: 1.1,
        rusherMinDist: 2,
        rusherRetreatDist: 3.5,
        flightSuitCards: {
          fontFamily: "sans-serif",
          eyebrowSize: "clamp(0.8125rem, 0.7rem + 0.4vw, 1rem)",
          titleSize: "clamp(1.35rem, 1rem + 1.25vw, 2.125rem)",
          tagSize: "clamp(0.8125rem, 0.72rem + 0.3vw, 0.9375rem)",
          nameSize: "clamp(1.125rem, 0.95rem + 0.6vw, 1.45rem)",
          descSize: "clamp(0.9375rem, 0.82rem + 0.4vw, 1.125rem)"
        }
      },
      images: IMAGES_SECTOR2_VR,
      poolCapacities: POOL_CAPACITIES_SECTOR2_VR,
      hologramPool: createHologramPoolConfig("vr", baseSector7.code)
    };
  }
});

// pools/pool_sector3_vr.ts
function createPool_sector3_vr(ctx) {
  return new LevelPoolBundle(
    "sector3",
    "vr",
    "pools/pool_sector3_vr.ts",
    POOL_CAPACITIES_SECTOR3_VR,
    ctx
  );
}
var POOL_CAPACITIES_SECTOR3_VR;
var init_pool_sector3_vr = __esm({
  "pools/pool_sector3_vr.ts"() {
    init_poolCore();
    POOL_CAPACITIES_SECTOR3_VR = {
      turrets: 9,
      drones: 9,
      rushers: 2,
      missiles: 8,
      bosses: 1,
      playerBolts: 120,
      spreadBolts: 160,
      deflectedLances: 36,
      enemyBolts: 64,
      flankProps: 14,
      midgroundTowers: 0,
      cargoBarges: 5,
      hazardHorizontal: 2,
      hazardOverhead: 2,
      hazardVertical: 2
    };
  }
});

// levels/vr/images_sector3_vr/manifest.ts
var IMAGES_SECTOR3_VR;
var init_manifest8 = __esm({
  "levels/vr/images_sector3_vr/manifest.ts"() {
    IMAGES_SECTOR3_VR = {
      folderName: "images_sector3_vr",
      levelName: "sector3",
      deviceType: "vr",
      glbModels: {
        mech: "assets/models/mech_suit.glb",
        turret: "assets/models/turret_hardpoint.glb",
        drone: "assets/models/shield_drone.glb",
        missile: "assets/models/homing_missile.glb",
        boss: "assets/models/boss_dreadnought.glb"
      },
      proceduralCharacters: {
        gunshipScaleMult: 1,
        rimIntensity: 0.42,
        accentColor: 10378495
      },
      proceduralEnvironment: {
        deckTextureRepeat: [4, 14],
        flankCount: 12,
        towerCount: 10,
        bargeCount: 4
      },
      proceduralProjectiles: {
        playerBoltColor: 62975,
        spreadBoltColor: 10378495,
        lanceColor: 10288383,
        enemyBoltColor: 61695
      }
    };
  }
});

// levels/vr/sector3.ts
var baseSector8, LEVEL_SECTOR3_VR;
var init_sector32 = __esm({
  "levels/vr/sector3.ts"() {
    init_hologramPool();
    init_pool_sector3_vr();
    init_sectors();
    init_manifest8();
    baseSector8 = SECTORS[2];
    LEVEL_SECTOR3_VR = {
      levelName: "sector3",
      sectorIndex: 3,
      deviceType: "vr",
      poolFile: "pools/pool_sector3_vr.ts",
      hologramPoolFile: HOLOGRAM_POOL_FILE,
      imagesDir: "levels/vr/images_sector3_vr",
      sector: {
        ...baseSector8,
        fogDensity: Number((baseSector8.fogDensity * 0.92).toFixed(5))
      },
      tuning: {
        cameraFovLandscape: 72,
        cameraFovPortrait: 72,
        cameraBehindDist: 6.2,
        cameraBaseHeight: 2.25,
        dprCap: 1.5,
        bloomStrength: 0.26,
        shakeScale: 0.45,
        chromaScale: 0.35,
        fogDensityScale: 0.92,
        enemySpeedScale: 0.95,
        aimAssistScale: 1.1,
        rusherMinDist: 2,
        rusherRetreatDist: 3.5,
        flightSuitCards: {
          fontFamily: "sans-serif",
          eyebrowSize: "clamp(0.8125rem, 0.7rem + 0.4vw, 1rem)",
          titleSize: "clamp(1.35rem, 1rem + 1.25vw, 2.125rem)",
          tagSize: "clamp(0.8125rem, 0.72rem + 0.3vw, 0.9375rem)",
          nameSize: "clamp(1.125rem, 0.95rem + 0.6vw, 1.45rem)",
          descSize: "clamp(0.9375rem, 0.82rem + 0.4vw, 1.125rem)"
        }
      },
      images: IMAGES_SECTOR3_VR,
      poolCapacities: POOL_CAPACITIES_SECTOR3_VR,
      hologramPool: createHologramPoolConfig("vr", baseSector8.code)
    };
  }
});

// pools/pool_sector4_vr.ts
function createPool_sector4_vr(ctx) {
  return new LevelPoolBundle(
    "sector4",
    "vr",
    "pools/pool_sector4_vr.ts",
    POOL_CAPACITIES_SECTOR4_VR,
    ctx
  );
}
var POOL_CAPACITIES_SECTOR4_VR;
var init_pool_sector4_vr = __esm({
  "pools/pool_sector4_vr.ts"() {
    init_poolCore();
    POOL_CAPACITIES_SECTOR4_VR = {
      turrets: 10,
      drones: 10,
      rushers: 2,
      missiles: 9,
      bosses: 1,
      playerBolts: 120,
      spreadBolts: 160,
      deflectedLances: 36,
      enemyBolts: 64,
      flankProps: 14,
      midgroundTowers: 0,
      cargoBarges: 5,
      hazardHorizontal: 2,
      hazardOverhead: 2,
      hazardVertical: 2
    };
  }
});

// levels/vr/images_sector4_vr/manifest.ts
var IMAGES_SECTOR4_VR;
var init_manifest9 = __esm({
  "levels/vr/images_sector4_vr/manifest.ts"() {
    IMAGES_SECTOR4_VR = {
      folderName: "images_sector4_vr",
      levelName: "sector4",
      deviceType: "vr",
      glbModels: {
        mech: "assets/models/mech_suit.glb",
        turret: "assets/models/turret_hardpoint.glb",
        drone: "assets/models/shield_drone.glb",
        missile: "assets/models/homing_missile.glb",
        boss: "assets/models/boss_dreadnought.glb"
      },
      proceduralCharacters: {
        gunshipScaleMult: 1,
        rimIntensity: 0.42,
        accentColor: 16722541
      },
      proceduralEnvironment: {
        deckTextureRepeat: [4, 14],
        flankCount: 12,
        towerCount: 10,
        bargeCount: 4
      },
      proceduralProjectiles: {
        playerBoltColor: 62975,
        spreadBoltColor: 16722541,
        lanceColor: 10288383,
        enemyBoltColor: 16752128
      }
    };
  }
});

// levels/vr/sector4.ts
var baseSector9, LEVEL_SECTOR4_VR;
var init_sector42 = __esm({
  "levels/vr/sector4.ts"() {
    init_hologramPool();
    init_pool_sector4_vr();
    init_sectors();
    init_manifest9();
    baseSector9 = SECTORS[3];
    LEVEL_SECTOR4_VR = {
      levelName: "sector4",
      sectorIndex: 4,
      deviceType: "vr",
      poolFile: "pools/pool_sector4_vr.ts",
      hologramPoolFile: HOLOGRAM_POOL_FILE,
      imagesDir: "levels/vr/images_sector4_vr",
      sector: {
        ...baseSector9,
        fogDensity: Number((baseSector9.fogDensity * 0.92).toFixed(5))
      },
      tuning: {
        cameraFovLandscape: 72,
        cameraFovPortrait: 72,
        cameraBehindDist: 6.2,
        cameraBaseHeight: 2.25,
        dprCap: 1.5,
        bloomStrength: 0.26,
        shakeScale: 0.45,
        chromaScale: 0.35,
        fogDensityScale: 0.92,
        enemySpeedScale: 0.95,
        aimAssistScale: 1.1,
        rusherMinDist: 2,
        rusherRetreatDist: 3.5,
        flightSuitCards: {
          fontFamily: "sans-serif",
          eyebrowSize: "clamp(0.8125rem, 0.7rem + 0.4vw, 1rem)",
          titleSize: "clamp(1.35rem, 1rem + 1.25vw, 2.125rem)",
          tagSize: "clamp(0.8125rem, 0.72rem + 0.3vw, 0.9375rem)",
          nameSize: "clamp(1.125rem, 0.95rem + 0.6vw, 1.45rem)",
          descSize: "clamp(0.9375rem, 0.82rem + 0.4vw, 1.125rem)"
        }
      },
      images: IMAGES_SECTOR4_VR,
      poolCapacities: POOL_CAPACITIES_SECTOR4_VR,
      hologramPool: createHologramPoolConfig("vr", baseSector9.code)
    };
  }
});

// pools/pool_sector5_vr.ts
function createPool_sector5_vr(ctx) {
  return new LevelPoolBundle(
    "sector5",
    "vr",
    "pools/pool_sector5_vr.ts",
    POOL_CAPACITIES_SECTOR5_VR,
    ctx
  );
}
var POOL_CAPACITIES_SECTOR5_VR;
var init_pool_sector5_vr = __esm({
  "pools/pool_sector5_vr.ts"() {
    init_poolCore();
    POOL_CAPACITIES_SECTOR5_VR = {
      turrets: 11,
      drones: 11,
      rushers: 2,
      missiles: 10,
      bosses: 1,
      playerBolts: 120,
      spreadBolts: 160,
      deflectedLances: 36,
      enemyBolts: 64,
      flankProps: 14,
      midgroundTowers: 0,
      cargoBarges: 5,
      hazardHorizontal: 2,
      hazardOverhead: 2,
      hazardVertical: 2
    };
  }
});

// levels/vr/images_sector5_vr/manifest.ts
var IMAGES_SECTOR5_VR;
var init_manifest10 = __esm({
  "levels/vr/images_sector5_vr/manifest.ts"() {
    IMAGES_SECTOR5_VR = {
      folderName: "images_sector5_vr",
      levelName: "sector5",
      deviceType: "vr",
      glbModels: {
        mech: "assets/models/mech_suit.glb",
        turret: "assets/models/turret_hardpoint.glb",
        drone: "assets/models/shield_drone.glb",
        missile: "assets/models/homing_missile.glb",
        boss: "assets/models/boss_dreadnought.glb"
      },
      proceduralCharacters: {
        gunshipScaleMult: 1,
        rimIntensity: 0.42,
        accentColor: 61695
      },
      proceduralEnvironment: {
        deckTextureRepeat: [4, 14],
        flankCount: 12,
        towerCount: 10,
        bargeCount: 4
      },
      proceduralProjectiles: {
        playerBoltColor: 62975,
        spreadBoltColor: 61695,
        lanceColor: 10288383,
        enemyBoltColor: 16758528
      }
    };
  }
});

// levels/vr/sector5.ts
var baseSector10, LEVEL_SECTOR5_VR;
var init_sector52 = __esm({
  "levels/vr/sector5.ts"() {
    init_hologramPool();
    init_pool_sector5_vr();
    init_sectors();
    init_manifest10();
    baseSector10 = SECTORS[4];
    LEVEL_SECTOR5_VR = {
      levelName: "sector5",
      sectorIndex: 5,
      deviceType: "vr",
      poolFile: "pools/pool_sector5_vr.ts",
      hologramPoolFile: HOLOGRAM_POOL_FILE,
      imagesDir: "levels/vr/images_sector5_vr",
      sector: {
        ...baseSector10,
        fogDensity: Number((baseSector10.fogDensity * 0.92).toFixed(5))
      },
      tuning: {
        cameraFovLandscape: 72,
        cameraFovPortrait: 72,
        cameraBehindDist: 6.2,
        cameraBaseHeight: 2.25,
        dprCap: 1.5,
        bloomStrength: 0.26,
        shakeScale: 0.45,
        chromaScale: 0.35,
        fogDensityScale: 0.92,
        enemySpeedScale: 0.95,
        aimAssistScale: 1.1,
        rusherMinDist: 2,
        rusherRetreatDist: 3.5,
        flightSuitCards: {
          fontFamily: "sans-serif",
          eyebrowSize: "clamp(0.8125rem, 0.7rem + 0.4vw, 1rem)",
          titleSize: "clamp(1.35rem, 1rem + 1.25vw, 2.125rem)",
          tagSize: "clamp(0.8125rem, 0.72rem + 0.3vw, 0.9375rem)",
          nameSize: "clamp(1.125rem, 0.95rem + 0.6vw, 1.45rem)",
          descSize: "clamp(0.9375rem, 0.82rem + 0.4vw, 1.125rem)"
        }
      },
      images: IMAGES_SECTOR5_VR,
      poolCapacities: POOL_CAPACITIES_SECTOR5_VR,
      hologramPool: createHologramPoolConfig("vr", baseSector10.code)
    };
  }
});

// levels/vr/index.ts
var vr_exports = {};
__export(vr_exports, {
  VR_LEVEL_PACK: () => VR_LEVEL_PACK
});
var LEVELS2, VR_LEVEL_PACK;
var init_vr = __esm({
  "levels/vr/index.ts"() {
    init_sectors();
    init_sector12();
    init_sector22();
    init_sector32();
    init_sector42();
    init_sector52();
    LEVELS2 = [
      LEVEL_SECTOR1_VR,
      LEVEL_SECTOR2_VR,
      LEVEL_SECTOR3_VR,
      LEVEL_SECTOR4_VR,
      LEVEL_SECTOR5_VR
    ];
    VR_LEVEL_PACK = {
      deviceType: "vr",
      levels: LEVELS2,
      getLevel(sectorNumber) {
        if (sectorNumber <= LEVELS2.length) {
          return LEVELS2[Math.max(0, sectorNumber - 1)];
        }
        const base = LEVELS2[(sectorNumber - 1) % LEVELS2.length];
        const overdriveSector = getSectorConfig(sectorNumber);
        return {
          ...base,
          sectorIndex: sectorNumber,
          sector: {
            ...overdriveSector,
            fogDensity: Number((overdriveSector.fogDensity * base.tuning.fogDensityScale).toFixed(5))
          },
          hologramPool: {
            ...base.hologramPool,
            label: overdriveSector.code
          }
        };
      }
    };
  }
});

// pools/pool_sector1_ar.ts
function createPool_sector1_ar(ctx) {
  return new LevelPoolBundle(
    "sector1",
    "ar",
    "pools/pool_sector1_ar.ts",
    POOL_CAPACITIES_SECTOR1_AR,
    ctx
  );
}
var POOL_CAPACITIES_SECTOR1_AR;
var init_pool_sector1_ar = __esm({
  "pools/pool_sector1_ar.ts"() {
    init_poolCore();
    POOL_CAPACITIES_SECTOR1_AR = {
      turrets: 6,
      drones: 6,
      rushers: 2,
      missiles: 5,
      bosses: 1,
      playerBolts: 120,
      spreadBolts: 160,
      deflectedLances: 36,
      enemyBolts: 64,
      flankProps: 12,
      midgroundTowers: 0,
      cargoBarges: 4,
      hazardHorizontal: 2,
      hazardOverhead: 2,
      hazardVertical: 2
    };
  }
});

// levels/ar/images_sector1_ar/manifest.ts
var IMAGES_SECTOR1_AR;
var init_manifest11 = __esm({
  "levels/ar/images_sector1_ar/manifest.ts"() {
    IMAGES_SECTOR1_AR = {
      folderName: "images_sector1_ar",
      levelName: "sector1",
      deviceType: "ar",
      glbModels: {
        mech: "assets/models/mech_suit.glb",
        turret: "assets/models/turret_hardpoint.glb",
        drone: "assets/models/shield_drone.glb",
        missile: "assets/models/homing_missile.glb",
        boss: "assets/models/boss_dreadnought.glb"
      },
      proceduralCharacters: {
        gunshipScaleMult: 1.02,
        rimIntensity: 0.46,
        accentColor: 61695
      },
      proceduralEnvironment: {
        deckTextureRepeat: [4, 14],
        flankCount: 10,
        towerCount: 6,
        bargeCount: 3
      },
      proceduralProjectiles: {
        playerBoltColor: 62975,
        spreadBoltColor: 61695,
        lanceColor: 10288383,
        enemyBoltColor: 16719758
      }
    };
  }
});

// levels/ar/sector1.ts
var baseSector11, LEVEL_SECTOR1_AR;
var init_sector13 = __esm({
  "levels/ar/sector1.ts"() {
    init_hologramPool();
    init_pool_sector1_ar();
    init_sectors();
    init_manifest11();
    baseSector11 = SECTORS[0];
    LEVEL_SECTOR1_AR = {
      levelName: "sector1",
      sectorIndex: 1,
      deviceType: "ar",
      poolFile: "pools/pool_sector1_ar.ts",
      hologramPoolFile: HOLOGRAM_POOL_FILE,
      imagesDir: "levels/ar/images_sector1_ar",
      sector: {
        ...baseSector11,
        fogDensity: Number((baseSector11.fogDensity * 0.65).toFixed(5))
      },
      tuning: {
        cameraFovLandscape: 64,
        cameraFovPortrait: 68,
        cameraBehindDist: 6,
        cameraBaseHeight: 2.2,
        dprCap: 1.35,
        bloomStrength: 0.22,
        shakeScale: 0.4,
        chromaScale: 0.3,
        fogDensityScale: 0.65,
        enemySpeedScale: 0.95,
        aimAssistScale: 1.12,
        rusherMinDist: 2,
        rusherRetreatDist: 3.5,
        flightSuitCards: {
          fontFamily: "sans-serif",
          eyebrowSize: "clamp(0.75rem, 0.68rem + 0.35vw, 0.95rem)",
          titleSize: "clamp(1.25rem, 0.95rem + 1.2vw, 2rem)",
          tagSize: "clamp(0.75rem, 0.68rem + 0.28vw, 0.9rem)",
          nameSize: "clamp(1.0625rem, 0.92rem + 0.55vw, 1.4rem)",
          descSize: "clamp(0.9rem, 0.8rem + 0.38vw, 1.0625rem)"
        }
      },
      images: IMAGES_SECTOR1_AR,
      poolCapacities: POOL_CAPACITIES_SECTOR1_AR,
      hologramPool: createHologramPoolConfig("ar", baseSector11.code)
    };
  }
});

// pools/pool_sector2_ar.ts
function createPool_sector2_ar(ctx) {
  return new LevelPoolBundle(
    "sector2",
    "ar",
    "pools/pool_sector2_ar.ts",
    POOL_CAPACITIES_SECTOR2_AR,
    ctx
  );
}
var POOL_CAPACITIES_SECTOR2_AR;
var init_pool_sector2_ar = __esm({
  "pools/pool_sector2_ar.ts"() {
    init_poolCore();
    POOL_CAPACITIES_SECTOR2_AR = {
      turrets: 7,
      drones: 7,
      rushers: 2,
      missiles: 6,
      bosses: 1,
      playerBolts: 120,
      spreadBolts: 160,
      deflectedLances: 36,
      enemyBolts: 64,
      flankProps: 12,
      midgroundTowers: 0,
      cargoBarges: 4,
      hazardHorizontal: 2,
      hazardOverhead: 2,
      hazardVertical: 2
    };
  }
});

// levels/ar/images_sector2_ar/manifest.ts
var IMAGES_SECTOR2_AR;
var init_manifest12 = __esm({
  "levels/ar/images_sector2_ar/manifest.ts"() {
    IMAGES_SECTOR2_AR = {
      folderName: "images_sector2_ar",
      levelName: "sector2",
      deviceType: "ar",
      glbModels: {
        mech: "assets/models/mech_suit.glb",
        turret: "assets/models/turret_hardpoint.glb",
        drone: "assets/models/shield_drone.glb",
        missile: "assets/models/homing_missile.glb",
        boss: "assets/models/boss_dreadnought.glb"
      },
      proceduralCharacters: {
        gunshipScaleMult: 1.02,
        rimIntensity: 0.46,
        accentColor: 16752128
      },
      proceduralEnvironment: {
        deckTextureRepeat: [4, 14],
        flankCount: 10,
        towerCount: 6,
        bargeCount: 3
      },
      proceduralProjectiles: {
        playerBoltColor: 62975,
        spreadBoltColor: 16752128,
        lanceColor: 10288383,
        enemyBoltColor: 58879
      }
    };
  }
});

// levels/ar/sector2.ts
var baseSector12, LEVEL_SECTOR2_AR;
var init_sector23 = __esm({
  "levels/ar/sector2.ts"() {
    init_hologramPool();
    init_pool_sector2_ar();
    init_sectors();
    init_manifest12();
    baseSector12 = SECTORS[1];
    LEVEL_SECTOR2_AR = {
      levelName: "sector2",
      sectorIndex: 2,
      deviceType: "ar",
      poolFile: "pools/pool_sector2_ar.ts",
      hologramPoolFile: HOLOGRAM_POOL_FILE,
      imagesDir: "levels/ar/images_sector2_ar",
      sector: {
        ...baseSector12,
        fogDensity: Number((baseSector12.fogDensity * 0.65).toFixed(5))
      },
      tuning: {
        cameraFovLandscape: 64,
        cameraFovPortrait: 68,
        cameraBehindDist: 6,
        cameraBaseHeight: 2.2,
        dprCap: 1.35,
        bloomStrength: 0.22,
        shakeScale: 0.4,
        chromaScale: 0.3,
        fogDensityScale: 0.65,
        enemySpeedScale: 0.95,
        aimAssistScale: 1.12,
        rusherMinDist: 2,
        rusherRetreatDist: 3.5,
        flightSuitCards: {
          fontFamily: "sans-serif",
          eyebrowSize: "clamp(0.75rem, 0.68rem + 0.35vw, 0.95rem)",
          titleSize: "clamp(1.25rem, 0.95rem + 1.2vw, 2rem)",
          tagSize: "clamp(0.75rem, 0.68rem + 0.28vw, 0.9rem)",
          nameSize: "clamp(1.0625rem, 0.92rem + 0.55vw, 1.4rem)",
          descSize: "clamp(0.9rem, 0.8rem + 0.38vw, 1.0625rem)"
        }
      },
      images: IMAGES_SECTOR2_AR,
      poolCapacities: POOL_CAPACITIES_SECTOR2_AR,
      hologramPool: createHologramPoolConfig("ar", baseSector12.code)
    };
  }
});

// pools/pool_sector3_ar.ts
function createPool_sector3_ar(ctx) {
  return new LevelPoolBundle(
    "sector3",
    "ar",
    "pools/pool_sector3_ar.ts",
    POOL_CAPACITIES_SECTOR3_AR,
    ctx
  );
}
var POOL_CAPACITIES_SECTOR3_AR;
var init_pool_sector3_ar = __esm({
  "pools/pool_sector3_ar.ts"() {
    init_poolCore();
    POOL_CAPACITIES_SECTOR3_AR = {
      turrets: 8,
      drones: 8,
      rushers: 2,
      missiles: 7,
      bosses: 1,
      playerBolts: 120,
      spreadBolts: 160,
      deflectedLances: 36,
      enemyBolts: 64,
      flankProps: 12,
      midgroundTowers: 0,
      cargoBarges: 4,
      hazardHorizontal: 2,
      hazardOverhead: 2,
      hazardVertical: 2
    };
  }
});

// levels/ar/images_sector3_ar/manifest.ts
var IMAGES_SECTOR3_AR;
var init_manifest13 = __esm({
  "levels/ar/images_sector3_ar/manifest.ts"() {
    IMAGES_SECTOR3_AR = {
      folderName: "images_sector3_ar",
      levelName: "sector3",
      deviceType: "ar",
      glbModels: {
        mech: "assets/models/mech_suit.glb",
        turret: "assets/models/turret_hardpoint.glb",
        drone: "assets/models/shield_drone.glb",
        missile: "assets/models/homing_missile.glb",
        boss: "assets/models/boss_dreadnought.glb"
      },
      proceduralCharacters: {
        gunshipScaleMult: 1.02,
        rimIntensity: 0.46,
        accentColor: 10378495
      },
      proceduralEnvironment: {
        deckTextureRepeat: [4, 14],
        flankCount: 10,
        towerCount: 6,
        bargeCount: 3
      },
      proceduralProjectiles: {
        playerBoltColor: 62975,
        spreadBoltColor: 10378495,
        lanceColor: 10288383,
        enemyBoltColor: 61695
      }
    };
  }
});

// levels/ar/sector3.ts
var baseSector13, LEVEL_SECTOR3_AR;
var init_sector33 = __esm({
  "levels/ar/sector3.ts"() {
    init_hologramPool();
    init_pool_sector3_ar();
    init_sectors();
    init_manifest13();
    baseSector13 = SECTORS[2];
    LEVEL_SECTOR3_AR = {
      levelName: "sector3",
      sectorIndex: 3,
      deviceType: "ar",
      poolFile: "pools/pool_sector3_ar.ts",
      hologramPoolFile: HOLOGRAM_POOL_FILE,
      imagesDir: "levels/ar/images_sector3_ar",
      sector: {
        ...baseSector13,
        fogDensity: Number((baseSector13.fogDensity * 0.65).toFixed(5))
      },
      tuning: {
        cameraFovLandscape: 64,
        cameraFovPortrait: 68,
        cameraBehindDist: 6,
        cameraBaseHeight: 2.2,
        dprCap: 1.35,
        bloomStrength: 0.22,
        shakeScale: 0.4,
        chromaScale: 0.3,
        fogDensityScale: 0.65,
        enemySpeedScale: 0.95,
        aimAssistScale: 1.12,
        rusherMinDist: 2,
        rusherRetreatDist: 3.5,
        flightSuitCards: {
          fontFamily: "sans-serif",
          eyebrowSize: "clamp(0.75rem, 0.68rem + 0.35vw, 0.95rem)",
          titleSize: "clamp(1.25rem, 0.95rem + 1.2vw, 2rem)",
          tagSize: "clamp(0.75rem, 0.68rem + 0.28vw, 0.9rem)",
          nameSize: "clamp(1.0625rem, 0.92rem + 0.55vw, 1.4rem)",
          descSize: "clamp(0.9rem, 0.8rem + 0.38vw, 1.0625rem)"
        }
      },
      images: IMAGES_SECTOR3_AR,
      poolCapacities: POOL_CAPACITIES_SECTOR3_AR,
      hologramPool: createHologramPoolConfig("ar", baseSector13.code)
    };
  }
});

// pools/pool_sector4_ar.ts
function createPool_sector4_ar(ctx) {
  return new LevelPoolBundle(
    "sector4",
    "ar",
    "pools/pool_sector4_ar.ts",
    POOL_CAPACITIES_SECTOR4_AR,
    ctx
  );
}
var POOL_CAPACITIES_SECTOR4_AR;
var init_pool_sector4_ar = __esm({
  "pools/pool_sector4_ar.ts"() {
    init_poolCore();
    POOL_CAPACITIES_SECTOR4_AR = {
      turrets: 8,
      drones: 8,
      rushers: 2,
      missiles: 8,
      bosses: 1,
      playerBolts: 120,
      spreadBolts: 160,
      deflectedLances: 36,
      enemyBolts: 64,
      flankProps: 12,
      midgroundTowers: 0,
      cargoBarges: 4,
      hazardHorizontal: 2,
      hazardOverhead: 2,
      hazardVertical: 2
    };
  }
});

// levels/ar/images_sector4_ar/manifest.ts
var IMAGES_SECTOR4_AR;
var init_manifest14 = __esm({
  "levels/ar/images_sector4_ar/manifest.ts"() {
    IMAGES_SECTOR4_AR = {
      folderName: "images_sector4_ar",
      levelName: "sector4",
      deviceType: "ar",
      glbModels: {
        mech: "assets/models/mech_suit.glb",
        turret: "assets/models/turret_hardpoint.glb",
        drone: "assets/models/shield_drone.glb",
        missile: "assets/models/homing_missile.glb",
        boss: "assets/models/boss_dreadnought.glb"
      },
      proceduralCharacters: {
        gunshipScaleMult: 1.02,
        rimIntensity: 0.46,
        accentColor: 16722541
      },
      proceduralEnvironment: {
        deckTextureRepeat: [4, 14],
        flankCount: 10,
        towerCount: 6,
        bargeCount: 3
      },
      proceduralProjectiles: {
        playerBoltColor: 62975,
        spreadBoltColor: 16722541,
        lanceColor: 10288383,
        enemyBoltColor: 16752128
      }
    };
  }
});

// levels/ar/sector4.ts
var baseSector14, LEVEL_SECTOR4_AR;
var init_sector43 = __esm({
  "levels/ar/sector4.ts"() {
    init_hologramPool();
    init_pool_sector4_ar();
    init_sectors();
    init_manifest14();
    baseSector14 = SECTORS[3];
    LEVEL_SECTOR4_AR = {
      levelName: "sector4",
      sectorIndex: 4,
      deviceType: "ar",
      poolFile: "pools/pool_sector4_ar.ts",
      hologramPoolFile: HOLOGRAM_POOL_FILE,
      imagesDir: "levels/ar/images_sector4_ar",
      sector: {
        ...baseSector14,
        fogDensity: Number((baseSector14.fogDensity * 0.65).toFixed(5))
      },
      tuning: {
        cameraFovLandscape: 64,
        cameraFovPortrait: 68,
        cameraBehindDist: 6,
        cameraBaseHeight: 2.2,
        dprCap: 1.35,
        bloomStrength: 0.22,
        shakeScale: 0.4,
        chromaScale: 0.3,
        fogDensityScale: 0.65,
        enemySpeedScale: 0.95,
        aimAssistScale: 1.12,
        rusherMinDist: 2,
        rusherRetreatDist: 3.5,
        flightSuitCards: {
          fontFamily: "sans-serif",
          eyebrowSize: "clamp(0.75rem, 0.68rem + 0.35vw, 0.95rem)",
          titleSize: "clamp(1.25rem, 0.95rem + 1.2vw, 2rem)",
          tagSize: "clamp(0.75rem, 0.68rem + 0.28vw, 0.9rem)",
          nameSize: "clamp(1.0625rem, 0.92rem + 0.55vw, 1.4rem)",
          descSize: "clamp(0.9rem, 0.8rem + 0.38vw, 1.0625rem)"
        }
      },
      images: IMAGES_SECTOR4_AR,
      poolCapacities: POOL_CAPACITIES_SECTOR4_AR,
      hologramPool: createHologramPoolConfig("ar", baseSector14.code)
    };
  }
});

// pools/pool_sector5_ar.ts
function createPool_sector5_ar(ctx) {
  return new LevelPoolBundle(
    "sector5",
    "ar",
    "pools/pool_sector5_ar.ts",
    POOL_CAPACITIES_SECTOR5_AR,
    ctx
  );
}
var POOL_CAPACITIES_SECTOR5_AR;
var init_pool_sector5_ar = __esm({
  "pools/pool_sector5_ar.ts"() {
    init_poolCore();
    POOL_CAPACITIES_SECTOR5_AR = {
      turrets: 9,
      drones: 9,
      rushers: 2,
      missiles: 8,
      bosses: 1,
      playerBolts: 120,
      spreadBolts: 160,
      deflectedLances: 36,
      enemyBolts: 64,
      flankProps: 12,
      midgroundTowers: 0,
      cargoBarges: 4,
      hazardHorizontal: 2,
      hazardOverhead: 2,
      hazardVertical: 2
    };
  }
});

// levels/ar/images_sector5_ar/manifest.ts
var IMAGES_SECTOR5_AR;
var init_manifest15 = __esm({
  "levels/ar/images_sector5_ar/manifest.ts"() {
    IMAGES_SECTOR5_AR = {
      folderName: "images_sector5_ar",
      levelName: "sector5",
      deviceType: "ar",
      glbModels: {
        mech: "assets/models/mech_suit.glb",
        turret: "assets/models/turret_hardpoint.glb",
        drone: "assets/models/shield_drone.glb",
        missile: "assets/models/homing_missile.glb",
        boss: "assets/models/boss_dreadnought.glb"
      },
      proceduralCharacters: {
        gunshipScaleMult: 1.02,
        rimIntensity: 0.46,
        accentColor: 61695
      },
      proceduralEnvironment: {
        deckTextureRepeat: [4, 14],
        flankCount: 10,
        towerCount: 6,
        bargeCount: 3
      },
      proceduralProjectiles: {
        playerBoltColor: 62975,
        spreadBoltColor: 61695,
        lanceColor: 10288383,
        enemyBoltColor: 16758528
      }
    };
  }
});

// levels/ar/sector5.ts
var baseSector15, LEVEL_SECTOR5_AR;
var init_sector53 = __esm({
  "levels/ar/sector5.ts"() {
    init_hologramPool();
    init_pool_sector5_ar();
    init_sectors();
    init_manifest15();
    baseSector15 = SECTORS[4];
    LEVEL_SECTOR5_AR = {
      levelName: "sector5",
      sectorIndex: 5,
      deviceType: "ar",
      poolFile: "pools/pool_sector5_ar.ts",
      hologramPoolFile: HOLOGRAM_POOL_FILE,
      imagesDir: "levels/ar/images_sector5_ar",
      sector: {
        ...baseSector15,
        fogDensity: Number((baseSector15.fogDensity * 0.65).toFixed(5))
      },
      tuning: {
        cameraFovLandscape: 64,
        cameraFovPortrait: 68,
        cameraBehindDist: 6,
        cameraBaseHeight: 2.2,
        dprCap: 1.35,
        bloomStrength: 0.22,
        shakeScale: 0.4,
        chromaScale: 0.3,
        fogDensityScale: 0.65,
        enemySpeedScale: 0.95,
        aimAssistScale: 1.12,
        rusherMinDist: 2,
        rusherRetreatDist: 3.5,
        flightSuitCards: {
          fontFamily: "sans-serif",
          eyebrowSize: "clamp(0.75rem, 0.68rem + 0.35vw, 0.95rem)",
          titleSize: "clamp(1.25rem, 0.95rem + 1.2vw, 2rem)",
          tagSize: "clamp(0.75rem, 0.68rem + 0.28vw, 0.9rem)",
          nameSize: "clamp(1.0625rem, 0.92rem + 0.55vw, 1.4rem)",
          descSize: "clamp(0.9rem, 0.8rem + 0.38vw, 1.0625rem)"
        }
      },
      images: IMAGES_SECTOR5_AR,
      poolCapacities: POOL_CAPACITIES_SECTOR5_AR,
      hologramPool: createHologramPoolConfig("ar", baseSector15.code)
    };
  }
});

// levels/ar/index.ts
var ar_exports = {};
__export(ar_exports, {
  AR_LEVEL_PACK: () => AR_LEVEL_PACK
});
var LEVELS3, AR_LEVEL_PACK;
var init_ar = __esm({
  "levels/ar/index.ts"() {
    init_sectors();
    init_sector13();
    init_sector23();
    init_sector33();
    init_sector43();
    init_sector53();
    LEVELS3 = [
      LEVEL_SECTOR1_AR,
      LEVEL_SECTOR2_AR,
      LEVEL_SECTOR3_AR,
      LEVEL_SECTOR4_AR,
      LEVEL_SECTOR5_AR
    ];
    AR_LEVEL_PACK = {
      deviceType: "ar",
      levels: LEVELS3,
      getLevel(sectorNumber) {
        if (sectorNumber <= LEVELS3.length) {
          return LEVELS3[Math.max(0, sectorNumber - 1)];
        }
        const base = LEVELS3[(sectorNumber - 1) % LEVELS3.length];
        const overdriveSector = getSectorConfig(sectorNumber);
        return {
          ...base,
          sectorIndex: sectorNumber,
          sector: {
            ...overdriveSector,
            fogDensity: Number((overdriveSector.fogDensity * base.tuning.fogDensityScale).toFixed(5))
          },
          hologramPool: {
            ...base.hologramPool,
            label: overdriveSector.code
          }
        };
      }
    };
  }
});

// pools/pool_sector1_desktop.ts
function createPool_sector1_desktop(ctx) {
  return new LevelPoolBundle(
    "sector1",
    "desktop",
    "pools/pool_sector1_desktop.ts",
    POOL_CAPACITIES_SECTOR1_DESKTOP,
    ctx
  );
}
var POOL_CAPACITIES_SECTOR1_DESKTOP;
var init_pool_sector1_desktop = __esm({
  "pools/pool_sector1_desktop.ts"() {
    init_poolCore();
    POOL_CAPACITIES_SECTOR1_DESKTOP = {
      turrets: 7,
      drones: 7,
      rushers: 2,
      missiles: 6,
      bosses: 1,
      playerBolts: 120,
      spreadBolts: 160,
      deflectedLances: 36,
      enemyBolts: 64,
      flankProps: 14,
      midgroundTowers: 0,
      cargoBarges: 5,
      hazardHorizontal: 2,
      hazardOverhead: 2,
      hazardVertical: 2
    };
  }
});

// levels/desktop/images_sector1_desktop/manifest.ts
var IMAGES_SECTOR1_DESKTOP;
var init_manifest16 = __esm({
  "levels/desktop/images_sector1_desktop/manifest.ts"() {
    IMAGES_SECTOR1_DESKTOP = {
      folderName: "images_sector1_desktop",
      levelName: "sector1",
      deviceType: "desktop",
      glbModels: {
        mech: "assets/models/mech_suit.glb",
        turret: "assets/models/turret_hardpoint.glb",
        drone: "assets/models/shield_drone.glb",
        missile: "assets/models/homing_missile.glb",
        boss: "assets/models/boss_dreadnought.glb"
      },
      proceduralCharacters: {
        gunshipScaleMult: 1,
        rimIntensity: 0.35,
        accentColor: 61695
      },
      proceduralEnvironment: {
        deckTextureRepeat: [4, 14],
        flankCount: 12,
        towerCount: 10,
        bargeCount: 4
      },
      proceduralProjectiles: {
        playerBoltColor: 62975,
        spreadBoltColor: 61695,
        lanceColor: 10288383,
        enemyBoltColor: 16719758
      }
    };
  }
});

// levels/desktop/sector1.ts
var baseSector16, LEVEL_SECTOR1_DESKTOP;
var init_sector14 = __esm({
  "levels/desktop/sector1.ts"() {
    init_hologramPool();
    init_pool_sector1_desktop();
    init_sectors();
    init_manifest16();
    baseSector16 = SECTORS[0];
    LEVEL_SECTOR1_DESKTOP = {
      levelName: "sector1",
      sectorIndex: 1,
      deviceType: "desktop",
      poolFile: "pools/pool_sector1_desktop.ts",
      hologramPoolFile: HOLOGRAM_POOL_FILE,
      imagesDir: "levels/desktop/images_sector1_desktop",
      sector: {
        ...baseSector16,
        fogDensity: Number((baseSector16.fogDensity * 1).toFixed(5))
      },
      tuning: {
        cameraFovLandscape: 54,
        cameraFovPortrait: 64,
        cameraBehindDist: 5.8,
        cameraBaseHeight: 2.1,
        dprCap: 1.5,
        bloomStrength: 0.3,
        shakeScale: 1,
        chromaScale: 1,
        fogDensityScale: 1,
        enemySpeedScale: 1,
        aimAssistScale: 1,
        rusherMinDist: 2,
        rusherRetreatDist: 3.5,
        flightSuitCards: {
          fontFamily: "sans-serif",
          eyebrowSize: "clamp(0.75rem, 0.65rem + 0.35vw, 0.95rem)",
          titleSize: "clamp(1.25rem, 0.95rem + 1.2vw, 2rem)",
          tagSize: "clamp(0.75rem, 0.68rem + 0.25vw, 0.875rem)",
          nameSize: "clamp(1.05rem, 0.9rem + 0.55vw, 1.375rem)",
          descSize: "clamp(0.875rem, 0.78rem + 0.35vw, 1.0625rem)"
        }
      },
      images: IMAGES_SECTOR1_DESKTOP,
      poolCapacities: POOL_CAPACITIES_SECTOR1_DESKTOP,
      hologramPool: createHologramPoolConfig("desktop", baseSector16.code)
    };
  }
});

// pools/pool_sector2_desktop.ts
function createPool_sector2_desktop(ctx) {
  return new LevelPoolBundle(
    "sector2",
    "desktop",
    "pools/pool_sector2_desktop.ts",
    POOL_CAPACITIES_SECTOR2_DESKTOP,
    ctx
  );
}
var POOL_CAPACITIES_SECTOR2_DESKTOP;
var init_pool_sector2_desktop = __esm({
  "pools/pool_sector2_desktop.ts"() {
    init_poolCore();
    POOL_CAPACITIES_SECTOR2_DESKTOP = {
      turrets: 8,
      drones: 8,
      rushers: 2,
      missiles: 7,
      bosses: 1,
      playerBolts: 120,
      spreadBolts: 160,
      deflectedLances: 36,
      enemyBolts: 64,
      flankProps: 14,
      midgroundTowers: 0,
      cargoBarges: 5,
      hazardHorizontal: 2,
      hazardOverhead: 2,
      hazardVertical: 2
    };
  }
});

// levels/desktop/images_sector2_desktop/manifest.ts
var IMAGES_SECTOR2_DESKTOP;
var init_manifest17 = __esm({
  "levels/desktop/images_sector2_desktop/manifest.ts"() {
    IMAGES_SECTOR2_DESKTOP = {
      folderName: "images_sector2_desktop",
      levelName: "sector2",
      deviceType: "desktop",
      glbModels: {
        mech: "assets/models/mech_suit.glb",
        turret: "assets/models/turret_hardpoint.glb",
        drone: "assets/models/shield_drone.glb",
        missile: "assets/models/homing_missile.glb",
        boss: "assets/models/boss_dreadnought.glb"
      },
      proceduralCharacters: {
        gunshipScaleMult: 1,
        rimIntensity: 0.35,
        accentColor: 16752128
      },
      proceduralEnvironment: {
        deckTextureRepeat: [4, 14],
        flankCount: 12,
        towerCount: 10,
        bargeCount: 4
      },
      proceduralProjectiles: {
        playerBoltColor: 62975,
        spreadBoltColor: 16752128,
        lanceColor: 10288383,
        enemyBoltColor: 58879
      }
    };
  }
});

// levels/desktop/sector2.ts
var baseSector17, LEVEL_SECTOR2_DESKTOP;
var init_sector24 = __esm({
  "levels/desktop/sector2.ts"() {
    init_hologramPool();
    init_pool_sector2_desktop();
    init_sectors();
    init_manifest17();
    baseSector17 = SECTORS[1];
    LEVEL_SECTOR2_DESKTOP = {
      levelName: "sector2",
      sectorIndex: 2,
      deviceType: "desktop",
      poolFile: "pools/pool_sector2_desktop.ts",
      hologramPoolFile: HOLOGRAM_POOL_FILE,
      imagesDir: "levels/desktop/images_sector2_desktop",
      sector: {
        ...baseSector17,
        fogDensity: Number((baseSector17.fogDensity * 1).toFixed(5))
      },
      tuning: {
        cameraFovLandscape: 54,
        cameraFovPortrait: 64,
        cameraBehindDist: 5.8,
        cameraBaseHeight: 2.1,
        dprCap: 1.5,
        bloomStrength: 0.3,
        shakeScale: 1,
        chromaScale: 1,
        fogDensityScale: 1,
        enemySpeedScale: 1,
        aimAssistScale: 1,
        rusherMinDist: 2,
        rusherRetreatDist: 3.5,
        flightSuitCards: {
          fontFamily: "sans-serif",
          eyebrowSize: "clamp(0.75rem, 0.65rem + 0.35vw, 0.95rem)",
          titleSize: "clamp(1.25rem, 0.95rem + 1.2vw, 2rem)",
          tagSize: "clamp(0.75rem, 0.68rem + 0.25vw, 0.875rem)",
          nameSize: "clamp(1.05rem, 0.9rem + 0.55vw, 1.375rem)",
          descSize: "clamp(0.875rem, 0.78rem + 0.35vw, 1.0625rem)"
        }
      },
      images: IMAGES_SECTOR2_DESKTOP,
      poolCapacities: POOL_CAPACITIES_SECTOR2_DESKTOP,
      hologramPool: createHologramPoolConfig("desktop", baseSector17.code)
    };
  }
});

// pools/pool_sector3_desktop.ts
function createPool_sector3_desktop(ctx) {
  return new LevelPoolBundle(
    "sector3",
    "desktop",
    "pools/pool_sector3_desktop.ts",
    POOL_CAPACITIES_SECTOR3_DESKTOP,
    ctx
  );
}
var POOL_CAPACITIES_SECTOR3_DESKTOP;
var init_pool_sector3_desktop = __esm({
  "pools/pool_sector3_desktop.ts"() {
    init_poolCore();
    POOL_CAPACITIES_SECTOR3_DESKTOP = {
      turrets: 9,
      drones: 9,
      rushers: 2,
      missiles: 8,
      bosses: 1,
      playerBolts: 120,
      spreadBolts: 160,
      deflectedLances: 36,
      enemyBolts: 64,
      flankProps: 14,
      midgroundTowers: 0,
      cargoBarges: 5,
      hazardHorizontal: 2,
      hazardOverhead: 2,
      hazardVertical: 2
    };
  }
});

// levels/desktop/images_sector3_desktop/manifest.ts
var IMAGES_SECTOR3_DESKTOP;
var init_manifest18 = __esm({
  "levels/desktop/images_sector3_desktop/manifest.ts"() {
    IMAGES_SECTOR3_DESKTOP = {
      folderName: "images_sector3_desktop",
      levelName: "sector3",
      deviceType: "desktop",
      glbModels: {
        mech: "assets/models/mech_suit.glb",
        turret: "assets/models/turret_hardpoint.glb",
        drone: "assets/models/shield_drone.glb",
        missile: "assets/models/homing_missile.glb",
        boss: "assets/models/boss_dreadnought.glb"
      },
      proceduralCharacters: {
        gunshipScaleMult: 1,
        rimIntensity: 0.35,
        accentColor: 10378495
      },
      proceduralEnvironment: {
        deckTextureRepeat: [4, 14],
        flankCount: 12,
        towerCount: 10,
        bargeCount: 4
      },
      proceduralProjectiles: {
        playerBoltColor: 62975,
        spreadBoltColor: 10378495,
        lanceColor: 10288383,
        enemyBoltColor: 61695
      }
    };
  }
});

// levels/desktop/sector3.ts
var baseSector18, LEVEL_SECTOR3_DESKTOP;
var init_sector34 = __esm({
  "levels/desktop/sector3.ts"() {
    init_hologramPool();
    init_pool_sector3_desktop();
    init_sectors();
    init_manifest18();
    baseSector18 = SECTORS[2];
    LEVEL_SECTOR3_DESKTOP = {
      levelName: "sector3",
      sectorIndex: 3,
      deviceType: "desktop",
      poolFile: "pools/pool_sector3_desktop.ts",
      hologramPoolFile: HOLOGRAM_POOL_FILE,
      imagesDir: "levels/desktop/images_sector3_desktop",
      sector: {
        ...baseSector18,
        fogDensity: Number((baseSector18.fogDensity * 1).toFixed(5))
      },
      tuning: {
        cameraFovLandscape: 54,
        cameraFovPortrait: 64,
        cameraBehindDist: 5.8,
        cameraBaseHeight: 2.1,
        dprCap: 1.5,
        bloomStrength: 0.3,
        shakeScale: 1,
        chromaScale: 1,
        fogDensityScale: 1,
        enemySpeedScale: 1,
        aimAssistScale: 1,
        rusherMinDist: 2,
        rusherRetreatDist: 3.5,
        flightSuitCards: {
          fontFamily: "sans-serif",
          eyebrowSize: "clamp(0.75rem, 0.65rem + 0.35vw, 0.95rem)",
          titleSize: "clamp(1.25rem, 0.95rem + 1.2vw, 2rem)",
          tagSize: "clamp(0.75rem, 0.68rem + 0.25vw, 0.875rem)",
          nameSize: "clamp(1.05rem, 0.9rem + 0.55vw, 1.375rem)",
          descSize: "clamp(0.875rem, 0.78rem + 0.35vw, 1.0625rem)"
        }
      },
      images: IMAGES_SECTOR3_DESKTOP,
      poolCapacities: POOL_CAPACITIES_SECTOR3_DESKTOP,
      hologramPool: createHologramPoolConfig("desktop", baseSector18.code)
    };
  }
});

// pools/pool_sector4_desktop.ts
function createPool_sector4_desktop(ctx) {
  return new LevelPoolBundle(
    "sector4",
    "desktop",
    "pools/pool_sector4_desktop.ts",
    POOL_CAPACITIES_SECTOR4_DESKTOP,
    ctx
  );
}
var POOL_CAPACITIES_SECTOR4_DESKTOP;
var init_pool_sector4_desktop = __esm({
  "pools/pool_sector4_desktop.ts"() {
    init_poolCore();
    POOL_CAPACITIES_SECTOR4_DESKTOP = {
      turrets: 10,
      drones: 10,
      rushers: 2,
      missiles: 9,
      bosses: 1,
      playerBolts: 120,
      spreadBolts: 160,
      deflectedLances: 36,
      enemyBolts: 64,
      flankProps: 14,
      midgroundTowers: 0,
      cargoBarges: 5,
      hazardHorizontal: 2,
      hazardOverhead: 2,
      hazardVertical: 2
    };
  }
});

// levels/desktop/images_sector4_desktop/manifest.ts
var IMAGES_SECTOR4_DESKTOP;
var init_manifest19 = __esm({
  "levels/desktop/images_sector4_desktop/manifest.ts"() {
    IMAGES_SECTOR4_DESKTOP = {
      folderName: "images_sector4_desktop",
      levelName: "sector4",
      deviceType: "desktop",
      glbModels: {
        mech: "assets/models/mech_suit.glb",
        turret: "assets/models/turret_hardpoint.glb",
        drone: "assets/models/shield_drone.glb",
        missile: "assets/models/homing_missile.glb",
        boss: "assets/models/boss_dreadnought.glb"
      },
      proceduralCharacters: {
        gunshipScaleMult: 1,
        rimIntensity: 0.35,
        accentColor: 16722541
      },
      proceduralEnvironment: {
        deckTextureRepeat: [4, 14],
        flankCount: 12,
        towerCount: 10,
        bargeCount: 4
      },
      proceduralProjectiles: {
        playerBoltColor: 62975,
        spreadBoltColor: 16722541,
        lanceColor: 10288383,
        enemyBoltColor: 16752128
      }
    };
  }
});

// levels/desktop/sector4.ts
var baseSector19, LEVEL_SECTOR4_DESKTOP;
var init_sector44 = __esm({
  "levels/desktop/sector4.ts"() {
    init_hologramPool();
    init_pool_sector4_desktop();
    init_sectors();
    init_manifest19();
    baseSector19 = SECTORS[3];
    LEVEL_SECTOR4_DESKTOP = {
      levelName: "sector4",
      sectorIndex: 4,
      deviceType: "desktop",
      poolFile: "pools/pool_sector4_desktop.ts",
      hologramPoolFile: HOLOGRAM_POOL_FILE,
      imagesDir: "levels/desktop/images_sector4_desktop",
      sector: {
        ...baseSector19,
        fogDensity: Number((baseSector19.fogDensity * 1).toFixed(5))
      },
      tuning: {
        cameraFovLandscape: 54,
        cameraFovPortrait: 64,
        cameraBehindDist: 5.8,
        cameraBaseHeight: 2.1,
        dprCap: 1.5,
        bloomStrength: 0.3,
        shakeScale: 1,
        chromaScale: 1,
        fogDensityScale: 1,
        enemySpeedScale: 1,
        aimAssistScale: 1,
        rusherMinDist: 2,
        rusherRetreatDist: 3.5,
        flightSuitCards: {
          fontFamily: "sans-serif",
          eyebrowSize: "clamp(0.75rem, 0.65rem + 0.35vw, 0.95rem)",
          titleSize: "clamp(1.25rem, 0.95rem + 1.2vw, 2rem)",
          tagSize: "clamp(0.75rem, 0.68rem + 0.25vw, 0.875rem)",
          nameSize: "clamp(1.05rem, 0.9rem + 0.55vw, 1.375rem)",
          descSize: "clamp(0.875rem, 0.78rem + 0.35vw, 1.0625rem)"
        }
      },
      images: IMAGES_SECTOR4_DESKTOP,
      poolCapacities: POOL_CAPACITIES_SECTOR4_DESKTOP,
      hologramPool: createHologramPoolConfig("desktop", baseSector19.code)
    };
  }
});

// pools/pool_sector5_desktop.ts
function createPool_sector5_desktop(ctx) {
  return new LevelPoolBundle(
    "sector5",
    "desktop",
    "pools/pool_sector5_desktop.ts",
    POOL_CAPACITIES_SECTOR5_DESKTOP,
    ctx
  );
}
var POOL_CAPACITIES_SECTOR5_DESKTOP;
var init_pool_sector5_desktop = __esm({
  "pools/pool_sector5_desktop.ts"() {
    init_poolCore();
    POOL_CAPACITIES_SECTOR5_DESKTOP = {
      turrets: 11,
      drones: 11,
      rushers: 2,
      missiles: 10,
      bosses: 1,
      playerBolts: 120,
      spreadBolts: 160,
      deflectedLances: 36,
      enemyBolts: 64,
      flankProps: 14,
      midgroundTowers: 0,
      cargoBarges: 5,
      hazardHorizontal: 2,
      hazardOverhead: 2,
      hazardVertical: 2
    };
  }
});

// levels/desktop/images_sector5_desktop/manifest.ts
var IMAGES_SECTOR5_DESKTOP;
var init_manifest20 = __esm({
  "levels/desktop/images_sector5_desktop/manifest.ts"() {
    IMAGES_SECTOR5_DESKTOP = {
      folderName: "images_sector5_desktop",
      levelName: "sector5",
      deviceType: "desktop",
      glbModels: {
        mech: "assets/models/mech_suit.glb",
        turret: "assets/models/turret_hardpoint.glb",
        drone: "assets/models/shield_drone.glb",
        missile: "assets/models/homing_missile.glb",
        boss: "assets/models/boss_dreadnought.glb"
      },
      proceduralCharacters: {
        gunshipScaleMult: 1,
        rimIntensity: 0.35,
        accentColor: 61695
      },
      proceduralEnvironment: {
        deckTextureRepeat: [4, 14],
        flankCount: 12,
        towerCount: 10,
        bargeCount: 4
      },
      proceduralProjectiles: {
        playerBoltColor: 62975,
        spreadBoltColor: 61695,
        lanceColor: 10288383,
        enemyBoltColor: 16758528
      }
    };
  }
});

// levels/desktop/sector5.ts
var baseSector20, LEVEL_SECTOR5_DESKTOP;
var init_sector54 = __esm({
  "levels/desktop/sector5.ts"() {
    init_hologramPool();
    init_pool_sector5_desktop();
    init_sectors();
    init_manifest20();
    baseSector20 = SECTORS[4];
    LEVEL_SECTOR5_DESKTOP = {
      levelName: "sector5",
      sectorIndex: 5,
      deviceType: "desktop",
      poolFile: "pools/pool_sector5_desktop.ts",
      hologramPoolFile: HOLOGRAM_POOL_FILE,
      imagesDir: "levels/desktop/images_sector5_desktop",
      sector: {
        ...baseSector20,
        fogDensity: Number((baseSector20.fogDensity * 1).toFixed(5))
      },
      tuning: {
        cameraFovLandscape: 54,
        cameraFovPortrait: 64,
        cameraBehindDist: 5.8,
        cameraBaseHeight: 2.1,
        dprCap: 1.5,
        bloomStrength: 0.3,
        shakeScale: 1,
        chromaScale: 1,
        fogDensityScale: 1,
        enemySpeedScale: 1,
        aimAssistScale: 1,
        rusherMinDist: 2,
        rusherRetreatDist: 3.5,
        flightSuitCards: {
          fontFamily: "sans-serif",
          eyebrowSize: "clamp(0.75rem, 0.65rem + 0.35vw, 0.95rem)",
          titleSize: "clamp(1.25rem, 0.95rem + 1.2vw, 2rem)",
          tagSize: "clamp(0.75rem, 0.68rem + 0.25vw, 0.875rem)",
          nameSize: "clamp(1.05rem, 0.9rem + 0.55vw, 1.375rem)",
          descSize: "clamp(0.875rem, 0.78rem + 0.35vw, 1.0625rem)"
        }
      },
      images: IMAGES_SECTOR5_DESKTOP,
      poolCapacities: POOL_CAPACITIES_SECTOR5_DESKTOP,
      hologramPool: createHologramPoolConfig("desktop", baseSector20.code)
    };
  }
});

// levels/desktop/index.ts
var desktop_exports = {};
__export(desktop_exports, {
  DESKTOP_LEVEL_PACK: () => DESKTOP_LEVEL_PACK
});
var LEVELS4, DESKTOP_LEVEL_PACK;
var init_desktop = __esm({
  "levels/desktop/index.ts"() {
    init_sectors();
    init_sector14();
    init_sector24();
    init_sector34();
    init_sector44();
    init_sector54();
    LEVELS4 = [
      LEVEL_SECTOR1_DESKTOP,
      LEVEL_SECTOR2_DESKTOP,
      LEVEL_SECTOR3_DESKTOP,
      LEVEL_SECTOR4_DESKTOP,
      LEVEL_SECTOR5_DESKTOP
    ];
    DESKTOP_LEVEL_PACK = {
      deviceType: "desktop",
      levels: LEVELS4,
      getLevel(sectorNumber) {
        if (sectorNumber <= LEVELS4.length) {
          return LEVELS4[Math.max(0, sectorNumber - 1)];
        }
        const base = LEVELS4[(sectorNumber - 1) % LEVELS4.length];
        const overdriveSector = getSectorConfig(sectorNumber);
        return {
          ...base,
          sectorIndex: sectorNumber,
          sector: {
            ...overdriveSector,
            fogDensity: Number((overdriveSector.fogDensity * base.tuning.fogDensityScale).toFixed(5))
          },
          hologramPool: {
            ...base.hologramPool,
            label: overdriveSector.code
          }
        };
      }
    };
  }
});

// levels/deviceLoader.ts
var VALID_DEVICES = ["desktop", "mobile", "vr", "ar"];
function isValidDeviceType(val) {
  return typeof val === "string" && VALID_DEVICES.includes(val);
}
async function detectDeviceType() {
  try {
    const params = new URLSearchParams(window.location.search);
    const override = params.get("device")?.toLowerCase();
    if (isValidDeviceType(override)) {
      window.__TITAN_DRIFT_DEVICE__ = override;
      document.documentElement.dataset.deviceType = override;
      return override;
    }
  } catch {
  }
  if (isValidDeviceType(window.__TITAN_DRIFT_DEVICE__)) {
    document.documentElement.dataset.deviceType = window.__TITAN_DRIFT_DEVICE__;
    return window.__TITAN_DRIFT_DEVICE__;
  }
  const ua = navigator.userAgent || "";
  const xr = navigator.xr;
  if (xr && typeof xr.isSessionSupported === "function") {
    try {
      if (await xr.isSessionSupported("immersive-ar")) {
        window.__TITAN_DRIFT_DEVICE__ = "ar";
        document.documentElement.dataset.deviceType = "ar";
        return "ar";
      }
      if (await xr.isSessionSupported("immersive-vr")) {
        window.__TITAN_DRIFT_DEVICE__ = "vr";
        document.documentElement.dataset.deviceType = "vr";
        return "vr";
      }
    } catch {
    }
  }
  if (/HoloLens|MagicLeap|Rokid|XREAL|Nreal/i.test(ua)) {
    window.__TITAN_DRIFT_DEVICE__ = "ar";
    document.documentElement.dataset.deviceType = "ar";
    return "ar";
  }
  if (/Oculus|Quest|Pico|Vive|Valve Index|WebVR|VRBrowser/i.test(ua)) {
    window.__TITAN_DRIFT_DEVICE__ = "vr";
    document.documentElement.dataset.deviceType = "vr";
    return "vr";
  }
  const coarse = window.matchMedia?.("(pointer: coarse)").matches ?? false;
  const mobileUa = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
  const narrow = window.innerWidth <= 900 || window.innerHeight <= 460;
  const detected = mobileUa || coarse && narrow ? "mobile" : "desktop";
  window.__TITAN_DRIFT_DEVICE__ = detected;
  document.documentElement.dataset.deviceType = detected;
  return detected;
}
async function loadDeviceLevelPack(deviceType) {
  switch (deviceType) {
    case "mobile": {
      const mod = await Promise.resolve().then(() => (init_mobile(), mobile_exports));
      return mod.MOBILE_LEVEL_PACK;
    }
    case "vr": {
      const mod = await Promise.resolve().then(() => (init_vr(), vr_exports));
      return mod.VR_LEVEL_PACK;
    }
    case "ar": {
      const mod = await Promise.resolve().then(() => (init_ar(), ar_exports));
      return mod.AR_LEVEL_PACK;
    }
    case "desktop":
    default: {
      const mod = await Promise.resolve().then(() => (init_desktop(), desktop_exports));
      return mod.DESKTOP_LEVEL_PACK;
    }
  }
}

// src/audio.ts
var midiToHz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);
var MASTER_GAIN = 0.94;
var SFX_GAIN = 1.05;
var BGM_GAIN_WAVE = 0.82;
var BGM_GAIN_BOSS = 0.92;
var BGM_BPM_WAVE = 126;
var BGM_BPM_BOSS = 134;
var ACID_PATTERNS = [
  // Pattern 0: Relentless rolling octave pump (Section A)
  [
    { midi: 40, accent: true },
    { midi: 40 },
    { midi: 52, accent: true },
    { midi: 40 },
    { midi: 40 },
    { midi: 40 },
    { midi: 43, accent: true },
    { midi: 40 },
    { midi: 40, accent: true },
    { midi: 40 },
    { midi: 52, accent: true },
    { midi: 47 },
    { midi: 40 },
    { midi: 41, slide: true },
    { midi: 50, accent: true, slide: true },
    { midi: 47 }
  ],
  // Pattern 1: Aggressive cyberpunk octave bounce & Phrygian bite (Section B)
  [
    { midi: 40, accent: true },
    { midi: 52, accent: true },
    { midi: 40 },
    { midi: 43 },
    { midi: 40, accent: true },
    { midi: 40 },
    { midi: 52, accent: true, slide: true },
    { midi: 55 },
    { midi: 40, accent: true },
    { midi: 40 },
    { midi: 47, accent: true },
    { midi: 40 },
    { midi: 41, accent: true },
    { midi: 43, slide: true },
    { midi: 52, accent: true },
    { midi: 47 }
  ],
  // Pattern 2: Peak-time arcade overdrive rolling bass (Section C)
  [
    { midi: 40, accent: true },
    { midi: 40 },
    { midi: 52, accent: true },
    { midi: 55, slide: true },
    { midi: 40, accent: true },
    { midi: 47 },
    { midi: 52, accent: true },
    { midi: 40 },
    { midi: 43, accent: true },
    { midi: 40 },
    { midi: 50, accent: true, slide: true },
    { midi: 52 },
    { midi: 40 },
    { midi: 41, accent: true },
    { midi: 53, accent: true, slide: true },
    { midi: 52 }
  ],
  // Pattern 3: Boss hyper-drive rolling bass (Section D & Boss)
  [
    { midi: 40, accent: true },
    { midi: 52, slide: true },
    { midi: 55, accent: true },
    { midi: 40 },
    { midi: 40, accent: true },
    { midi: 52, accent: true },
    { midi: 53, slide: true },
    { midi: 52 },
    { midi: 40, accent: true },
    { midi: 47 },
    { midi: 59, accent: true, slide: true },
    { midi: 55 },
    { midi: 40, accent: true },
    { midi: 50, accent: true },
    { midi: 52, accent: true, slide: true },
    { midi: 47 }
  ]
];
var MINIMAL_ARP_PATTERNS = [
  // Energetic cyber pulse (active from bar 0)
  [64, 0, 71, 67, 64, 0, 72, 71, 64, 67, 71, 0, 74, 71, 67, 71],
  // Rolling 16th modular neon sequence
  [64, 67, 71, 64, 72, 71, 67, 64, 71, 76, 71, 67, 64, 72, 71, 67],
  // Peak-time rave lead arp
  [76, 71, 72, 76, 79, 76, 72, 71, 76, 71, 74, 71, 67, 71, 76, 79],
  // Boss urgent high-energy siren arp
  [76, 79, 76, 72, 76, 83, 79, 76, 77, 76, 72, 71, 76, 79, 83, 79]
];
var ARCADE_LEAD_PATTERNS = [
  // Pattern 0: Tight rhythmic neon hook (Section A)
  [
    { midi: 76, len: 2, accent: true },
    { midi: 0 },
    { midi: 79, len: 1 },
    { midi: 76, len: 1 },
    { midi: 0 },
    { midi: 0 },
    { midi: 71, len: 2, accent: true },
    { midi: 0 },
    { midi: 72, len: 2 },
    { midi: 0 },
    { midi: 71, len: 1 },
    { midi: 67, len: 1 },
    { midi: 71, len: 2, accent: true },
    { midi: 0 },
    { midi: 74, len: 2 },
    { midi: 0 }
  ],
  // Pattern 1: Driving cyberpunk arcade anthem (Section B)
  [
    { midi: 76, len: 2, accent: true },
    { midi: 0 },
    { midi: 79, len: 2, accent: true },
    { midi: 0 },
    { midi: 83, len: 2, accent: true },
    { midi: 0 },
    { midi: 81, len: 1 },
    { midi: 79, len: 1 },
    { midi: 76, len: 2, accent: true },
    { midi: 0 },
    { midi: 74, len: 1 },
    { midi: 76, len: 1 },
    { midi: 79, len: 2, accent: true },
    { midi: 0 },
    { midi: 74, len: 2 },
    { midi: 0 }
  ],
  // Pattern 2: Peak-time neon vector rush (Section C)
  [
    { midi: 88, len: 1, accent: true },
    { midi: 0 },
    { midi: 83, len: 1 },
    { midi: 86, len: 1, accent: true },
    { midi: 83, len: 2 },
    { midi: 0 },
    { midi: 79, len: 2, accent: true },
    { midi: 0 },
    { midi: 81, len: 1 },
    { midi: 83, len: 1, accent: true },
    { midi: 86, len: 2, accent: true },
    { midi: 0 },
    { midi: 83, len: 1 },
    { midi: 79, len: 1 },
    { midi: 76, len: 2, accent: true },
    { midi: 0 }
  ],
  // Pattern 3: Boss overdrive Phrygian assault (Section D & Boss)
  [
    { midi: 88, len: 1, accent: true },
    { midi: 88, len: 1 },
    { midi: 89, len: 1, accent: true },
    { midi: 88, len: 1 },
    { midi: 83, len: 2, accent: true },
    { midi: 0 },
    { midi: 86, len: 1, accent: true },
    { midi: 83, len: 1 },
    { midi: 84, len: 1, accent: true },
    { midi: 83, len: 1 },
    { midi: 79, len: 1, accent: true },
    { midi: 83, len: 1 },
    { midi: 88, len: 2, accent: true },
    { midi: 0 },
    { midi: 91, len: 2, accent: true },
    { midi: 0 }
  ]
];
var STAB_CHORDS = [
  [52, 55, 59],
  // Em
  [52, 55, 62],
  // Em7
  [53, 57, 60],
  // F (Phrygian bII tension)
  [50, 55, 59]
  // Em7/D
];
var STAB_STEPS_GROOVE = [0, 6, 10, 14];
var STAB_STEPS_PEAK = [0, 3, 6, 10, 14];
var ArcadeAudio = class {
  ctx = null;
  masterGain = null;
  sfxGain = null;
  bgmBus = null;
  bgmGain = null;
  bgmFilter = null;
  bgmDelayIn = null;
  bgmDelayNode = null;
  acidDriveCurve = null;
  kickDriveCurve = null;
  sharedKickShaper = null;
  sharedAcidShaper = null;
  sharedBlasterLeftPan = null;
  sharedBlasterRightPan = null;
  sharedNoiseBuffer = null;
  // Rapid-fire & mobile audio-thread throttling (prevents WebAudio node floods / audio lag)
  lastBlasterSfxTime = -1;
  lastSpreadSfxTime = -1;
  lastEnemyHitSfxTime = -1;
  lastEnemyDestroySfxTime = -1;
  lastArmorDeflectSfxTime = -1;
  unlocked = false;
  muted = false;
  // Procedural fast-paced cyberpunk techno BGM sequencer state
  bgmWanted = false;
  bgmPaused = false;
  bgmBossMode = false;
  bgmCombatMix = 0;
  // Layer 2 (Active Combat / x4+ Combo) 0..1
  bgmCriticalTension = false;
  // Layer 4 (1-Hull / Overheat Tension)
  bgmBossDropUntil = 0;
  // 0.5s silence drop-out + Dreadnought Warp Horn BWAAMM
  bgmTimerId = null;
  bgmNextNoteTime = 0;
  bgmStep = 0;
  // 0..255 (16 bars x 16 steps)
  lastAcidFreq = midiToHz(40);
  // Rail charge continuous oscillator nodes
  chargeOsc = null;
  chargeSub = null;
  chargeGain = null;
  // Prompt b: Continuous Flight Suit harmonic hover-turbine hum nodes
  hoverOsc1 = null;
  hoverOsc2 = null;
  hoverFilter = null;
  hoverGain = null;
  blasterSideSign = 1;
  createSpatialPanner(x, y, z, cleanupAfterSec = 1.2) {
    if (!this.ctx || !this.sfxGain) return null;
    const p = this.ctx.createPanner();
    p.panningModel = "equalpower";
    p.distanceModel = "inverse";
    p.refDistance = 3;
    p.maxDistance = 60;
    p.rolloffFactor = 0.75;
    p.positionX.setValueAtTime(x, this.ctx.currentTime);
    p.positionY.setValueAtTime(y, this.ctx.currentTime);
    p.positionZ.setValueAtTime(z, this.ctx.currentTime);
    p.connect(this.sfxGain);
    window.setTimeout(() => {
      try {
        p.disconnect();
      } catch {
      }
    }, Math.ceil(cleanupAfterSec * 1e3) + 120);
    return p;
  }
  constructor(initialMuted = false) {
    this.muted = initialMuted;
  }
  isMuted() {
    return this.muted;
  }
  isBgmPlaying() {
    return this.bgmWanted && !this.bgmPaused && this.bgmTimerId !== null;
  }
  createSoftClipCurve(amount = 2.8) {
    const samples = 512;
    const curve = new Float32Array(new ArrayBuffer(samples * 4));
    const norm = Math.tanh(amount);
    for (let i = 0; i < samples; i++) {
      const x = i * 2 / samples - 1;
      curve[i] = Math.tanh(x * amount) / norm;
    }
    return curve;
  }
  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        const masterLimiter = this.ctx.createDynamicsCompressor();
        masterLimiter.threshold.value = -1.5;
        masterLimiter.knee.value = 4;
        masterLimiter.ratio.value = 16;
        masterLimiter.attack.value = 1e-3;
        masterLimiter.release.value = 0.06;
        masterLimiter.connect(this.ctx.destination);
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : MASTER_GAIN;
        this.masterGain.connect(masterLimiter);
        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = SFX_GAIN;
        this.sfxGain.connect(this.masterGain);
        this.bgmBus = this.ctx.createGain();
        this.bgmBus.gain.value = 1.15;
        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.value = -11;
        comp.knee.value = 8;
        comp.ratio.value = 4.2;
        comp.attack.value = 4e-3;
        comp.release.value = 0.08;
        this.bgmFilter = this.ctx.createBiquadFilter();
        this.bgmFilter.type = "lowpass";
        this.bgmFilter.frequency.value = 19500;
        this.bgmFilter.Q.value = 0.7;
        this.bgmGain = this.ctx.createGain();
        this.bgmGain.gain.value = 0;
        this.bgmBus.connect(comp);
        comp.connect(this.bgmFilter);
        this.bgmFilter.connect(this.bgmGain);
        this.bgmGain.connect(this.masterGain);
        this.bgmDelayIn = this.ctx.createGain();
        this.bgmDelayIn.gain.value = 0.26;
        this.bgmDelayNode = this.ctx.createDelay(0.6);
        this.bgmDelayNode.delayTime.value = 60 / BGM_BPM_WAVE / 4 * 3;
        const delayFilter = this.ctx.createBiquadFilter();
        delayFilter.type = "bandpass";
        delayFilter.frequency.value = 2100;
        delayFilter.Q.value = 1;
        const delayFb = this.ctx.createGain();
        delayFb.gain.value = 0.34;
        this.bgmDelayIn.connect(this.bgmDelayNode);
        this.bgmDelayNode.connect(delayFilter);
        delayFilter.connect(delayFb);
        delayFb.connect(this.bgmDelayNode);
        delayFilter.connect(this.bgmBus);
        this.acidDriveCurve = this.createSoftClipCurve(3.2);
        this.kickDriveCurve = this.createSoftClipCurve(1.85);
        this.sharedKickShaper = this.ctx.createWaveShaper();
        this.sharedKickShaper.curve = this.kickDriveCurve;
        this.sharedKickShaper.connect(this.bgmBus);
        this.sharedAcidShaper = this.ctx.createWaveShaper();
        this.sharedAcidShaper.curve = this.acidDriveCurve;
        this.sharedAcidShaper.connect(this.bgmBus);
        if (typeof this.ctx.createStereoPanner === "function") {
          this.sharedBlasterLeftPan = this.ctx.createStereoPanner();
          this.sharedBlasterLeftPan.pan.value = -0.35;
          this.sharedBlasterLeftPan.connect(this.sfxGain);
          this.sharedBlasterRightPan = this.ctx.createStereoPanner();
          this.sharedBlasterRightPan.pan.value = 0.35;
          this.sharedBlasterRightPan.connect(this.sfxGain);
        }
        this.sharedNoiseBuffer = this.createNoiseBuffer(1);
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {
      });
    }
    this.unlocked = true;
    if (this.bgmWanted && !this.bgmPaused) {
      this.ensureSequencerRunning();
    }
  }
  startBgm() {
    this.bgmWanted = true;
    this.bgmPaused = false;
    this.bgmStep = 0;
    this.lastAcidFreq = midiToHz(40);
    if (!this.unlocked || !this.ctx) return;
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {
      });
    }
    this.ensureSequencerRunning();
  }
  pauseBgm() {
    if (!this.bgmWanted) return;
    this.bgmPaused = true;
    this.clearSequencerTimer();
    if (this.ctx && this.bgmGain && this.bgmFilter) {
      const now = this.ctx.currentTime;
      this.bgmGain.gain.cancelScheduledValues(now);
      this.bgmGain.gain.setTargetAtTime(0, now, 0.05);
      this.bgmFilter.frequency.setTargetAtTime(600, now, 0.06);
    }
  }
  resumeBgm() {
    if (!this.bgmWanted) return;
    this.bgmPaused = false;
    if (!this.unlocked || !this.ctx) return;
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {
      });
    }
    this.ensureSequencerRunning();
  }
  stopBgm() {
    this.bgmWanted = false;
    this.bgmPaused = false;
    this.bgmBossMode = false;
    this.bgmStep = 0;
    this.clearSequencerTimer();
    if (this.ctx && this.bgmGain) {
      const now = this.ctx.currentTime;
      this.bgmGain.gain.cancelScheduledValues(now);
      this.bgmGain.gain.setTargetAtTime(0, now, 0.12);
    }
  }
  setBossIntensity(active) {
    const justArrived = active && !this.bgmBossMode;
    this.bgmBossMode = active;
    if (this.ctx) {
      const now = this.ctx.currentTime;
      if (this.bgmDelayNode) {
        const bpm = active ? BGM_BPM_BOSS : BGM_BPM_WAVE;
        const dottedEighth = 60 / bpm / 4 * 3;
        this.bgmDelayNode.delayTime.setTargetAtTime(dottedEighth, now, 0.12);
      }
      if (justArrived && this.bgmGain && !this.muted) {
        this.bgmBossDropUntil = now + 0.52;
        this.bgmGain.gain.cancelScheduledValues(now);
        this.bgmGain.gain.setValueAtTime(1e-3, now);
        this.bgmGain.gain.setValueAtTime(1e-3, now + 0.48);
        this.bgmGain.gain.linearRampToValueAtTime(BGM_GAIN_BOSS, now + 0.62);
        this.playDreadnoughtWarpHorn(now + 0.5);
      } else if (this.bgmGain && this.bgmWanted && !this.bgmPaused) {
        const targetGain = active ? BGM_GAIN_BOSS : BGM_GAIN_WAVE;
        this.bgmGain.gain.setTargetAtTime(targetGain, now, 0.14);
      }
    }
  }
  /**
   * Prompt g: Real-time 4-layer adaptive dark sci-fi soundtrack controller.
   */
  updateMusicState(combo, bossActive, criticalTension) {
    const targetCombat = combo >= 4 || bossActive ? 1 : combo >= 2 ? 0.55 : 0.2;
    this.bgmCombatMix += (targetCombat - this.bgmCombatMix) * 0.08;
    this.bgmCriticalTension = criticalTension;
    if (this.ctx && this.bgmFilter && this.bgmWanted && !this.bgmPaused) {
      const now = this.ctx.currentTime;
      if (criticalTension) {
        const sweep = 1400 + 900 * Math.sin(now * 3.8);
        this.bgmFilter.frequency.setTargetAtTime(sweep, now, 0.08);
      } else {
        this.bgmFilter.frequency.setTargetAtTime(19500, now, 0.15);
      }
    }
  }
  playDreadnoughtWarpHorn(startTime) {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const freqs = [36.71, 73.42, 74.1, 110, 146.83];
    const dur = 1.65;
    for (let i = 0; i < freqs.length; i++) {
      const osc = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = i < 3 ? "sawtooth" : "triangle";
      osc.frequency.setValueAtTime(freqs[i] * 1.04, startTime);
      osc.frequency.exponentialRampToValueAtTime(freqs[i] * 0.96, startTime + dur);
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(980, startTime);
      lp.frequency.exponentialRampToValueAtTime(220, startTime + dur);
      g.gain.setValueAtTime(1e-3, startTime);
      g.gain.linearRampToValueAtTime(i < 2 ? 0.24 : 0.11, startTime + 0.12);
      g.gain.exponentialRampToValueAtTime(1e-3, startTime + dur);
      osc.connect(lp).connect(g).connect(this.sfxGain);
      osc.start(startTime);
      osc.stop(startTime + dur + 0.05);
    }
  }
  scheduleDarkSciFiLayers(globalStep, time, stepDur) {
    if (!this.ctx || !this.bgmBus || time < this.bgmBossDropUntil) return;
    const stepInBar = globalStep % 16;
    const bar = Math.floor(globalStep / 16) % 4;
    const rootMidi = [38, 34, 36, 33][bar];
    if (stepInBar === 0) {
      const baseHz = midiToHz(rootMidi);
      for (const detune of [-7, 7]) {
        const osc = this.ctx.createOscillator();
        const lp = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(baseHz, time);
        osc.detune.setValueAtTime(detune, time);
        lp.type = "lowpass";
        lp.frequency.setValueAtTime(260, time);
        lp.frequency.linearRampToValueAtTime(420, time + stepDur * 8);
        lp.frequency.linearRampToValueAtTime(210, time + stepDur * 15.5);
        g.gain.setValueAtTime(0.14, time);
        g.gain.exponentialRampToValueAtTime(1e-3, time + stepDur * 15.8);
        osc.connect(lp).connect(g).connect(this.bgmBus);
        osc.start(time);
        osc.stop(time + stepDur * 16);
      }
      for (const semi of [12, 15, 19]) {
        const pad = this.ctx.createOscillator();
        const pg = this.ctx.createGain();
        pad.type = "triangle";
        pad.frequency.setValueAtTime(midiToHz(rootMidi + semi), time);
        pg.gain.setValueAtTime(1e-3, time);
        pg.gain.linearRampToValueAtTime(0.042, time + stepDur * 4);
        pg.gain.exponentialRampToValueAtTime(1e-3, time + stepDur * 15.8);
        pad.connect(pg).connect(this.bgmBus);
        pad.start(time);
        pad.stop(time + stepDur * 16);
      }
    }
    if (this.bgmCombatMix > 0.35 && stepInBar % 2 === 0) {
      const arpOffsets = [24, 27, 31, 36, 31, 27, 29, 24];
      const note = rootMidi + arpOffsets[stepInBar / 2 % arpOffsets.length];
      const arp = this.ctx.createOscillator();
      const ag = this.ctx.createGain();
      arp.type = "sawtooth";
      arp.frequency.setValueAtTime(midiToHz(note), time);
      ag.gain.setValueAtTime(0.055 * this.bgmCombatMix, time);
      ag.gain.exponentialRampToValueAtTime(1e-3, time + stepDur * 1.4);
      arp.connect(ag).connect(this.bgmBus);
      arp.start(time);
      arp.stop(time + stepDur * 1.5);
    }
    if (this.bgmBossMode && (stepInBar === 0 || stepInBar === 6 || stepInBar === 12)) {
      for (const semi of [12, 19, 24]) {
        const br = this.ctx.createOscillator();
        const bg = this.ctx.createGain();
        br.type = "sawtooth";
        br.frequency.setValueAtTime(midiToHz(rootMidi + semi), time);
        bg.gain.setValueAtTime(0.07, time);
        bg.gain.exponentialRampToValueAtTime(1e-3, time + stepDur * 4.5);
        br.connect(bg).connect(this.bgmBus);
        br.start(time);
        br.stop(time + stepDur * 4.7);
      }
    }
    if (this.bgmCriticalTension && (stepInBar === 0 || stepInBar === 3 || stepInBar === 8 || stepInBar === 11)) {
      const hb = this.ctx.createOscillator();
      const hg = this.ctx.createGain();
      hb.type = "sine";
      hb.frequency.setValueAtTime(stepInBar % 8 === 0 ? 78 : 62, time);
      hb.frequency.exponentialRampToValueAtTime(34, time + 0.16);
      hg.gain.setValueAtTime(0.22, time);
      hg.gain.exponentialRampToValueAtTime(1e-3, time + 0.18);
      hb.connect(hg).connect(this.bgmBus);
      hb.start(time);
      hb.stop(time + 0.2);
    }
  }
  setMuted(muted) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : MASTER_GAIN, this.ctx.currentTime, 0.03);
    }
  }
  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }
  clearSequencerTimer() {
    if (this.bgmTimerId !== null) {
      window.clearInterval(this.bgmTimerId);
      this.bgmTimerId = null;
    }
  }
  ensureSequencerRunning() {
    if (!this.ctx || !this.bgmGain || !this.bgmFilter) return;
    const now = this.ctx.currentTime;
    const targetGain = this.bgmBossMode ? BGM_GAIN_BOSS : BGM_GAIN_WAVE;
    this.bgmGain.gain.cancelScheduledValues(now);
    this.bgmGain.gain.setTargetAtTime(targetGain, now, 0.05);
    this.bgmFilter.frequency.cancelScheduledValues(now);
    this.bgmFilter.frequency.setTargetAtTime(19500, now, 0.08);
    if (this.bgmDelayNode) {
      const bpm = this.bgmBossMode ? BGM_BPM_BOSS : BGM_BPM_WAVE;
      this.bgmDelayNode.delayTime.setTargetAtTime(60 / bpm / 4 * 3, now, 0.05);
    }
    if (this.bgmTimerId !== null) return;
    this.bgmNextNoteTime = now + 0.04;
    this.bgmTimerId = window.setInterval(() => this.scheduleBgmWindow(), 25);
  }
  scheduleBgmWindow() {
    if (!this.ctx || !this.bgmWanted || this.bgmPaused) return;
    if (this.ctx.state !== "running") return;
    const now = this.ctx.currentTime;
    if (this.bgmNextNoteTime < now - 0.15) {
      this.bgmNextNoteTime = now + 0.03;
    }
    const bpm = this.bgmBossMode ? BGM_BPM_BOSS : BGM_BPM_WAVE;
    const stepDur = 60 / bpm / 4;
    const lookahead = 0.12;
    while (this.bgmNextNoteTime < now + lookahead) {
      this.scheduleDarkSciFiLayers(this.bgmStep, this.bgmNextNoteTime, stepDur);
      if (this.bgmNextNoteTime >= this.bgmBossDropUntil && (this.bgmCombatMix > 0.35 || this.bgmBossMode)) {
        this.scheduleStep(this.bgmStep, this.bgmNextNoteTime, stepDur);
      }
      this.bgmNextNoteTime += stepDur;
      this.bgmStep = (this.bgmStep + 1) % 256;
    }
  }
  scheduleStep(globalStep, time, stepDur) {
    const bar = Math.floor(globalStep / 16);
    const step = globalStep % 16;
    const section = Math.floor(bar / 4);
    const isPeak = section >= 2 || this.bgmBossMode;
    const isFillBar = bar % 4 === 3;
    const isDropCut = (bar === 7 || bar === 15) && step >= 12;
    const isFourOnFloor = step === 0 || step === 4 || step === 8 || step === 12;
    const isGhostKick = bar % 2 === 1 && step === 14 && !isDropCut || this.bgmBossMode && bar % 2 === 1 && step === 10;
    if (isFourOnFloor && !isDropCut || isGhostKick) {
      this.playBgmKick(time, isFourOnFloor ? 1 : 0.72);
    }
    if (isDropCut) {
      const rollAccent = 0.65 + (step - 12) * 0.13;
      this.playBgmClapSnare(time, rollAccent);
    } else if (step === 4 || step === 12) {
      this.playBgmClapSnare(time, 1);
    } else if (isFillBar && step >= 13) {
      const fillAccent = 0.62 + (step - 12) * 0.14;
      this.playBgmClapSnare(time, fillAccent);
    } else if (isPeak && bar % 2 === 1 && step === 15) {
      this.playBgmClapSnare(time, 0.65);
    }
    const isOpenHat = step % 4 === 2;
    if (isOpenHat && !isDropCut) {
      this.playBgmHat(time, true, isPeak ? 1 : 0.88);
    } else if (step % 2 === 1 || isPeak && step % 4 === 0 && !isDropCut) {
      const closedAccent = step % 4 === 3 ? 0.74 : step % 4 === 1 ? 0.56 : 0.4;
      this.playBgmHat(time, false, closedAccent);
    }
    if (isPeak && !isDropCut && (step % 4 === 2 || this.bgmBossMode && step % 2 === 0)) {
      const rideAccent = step % 4 === 2 ? 0.95 : 0.52;
      this.playBgmRide(time, rideAccent);
    }
    const acidPatternIdx = this.bgmBossMode ? bar % 2 === 0 ? 2 : 3 : section;
    const acidStep = ACID_PATTERNS[acidPatternIdx][step];
    if (acidStep.midi > 0) {
      const freq = midiToHz(acidStep.midi);
      const cycleProgress = globalStep / 256;
      const macroOpen = 0.85 + Math.sin(cycleProgress * Math.PI) * 0.52 + (this.bgmBossMode ? 0.32 : 0);
      const isKickStep = step % 4 === 0 && !isDropCut;
      const sidechainDuck = isKickStep ? 0.56 : 1.05;
      const accentBoost = acidStep.accent ? 1.2 : 0.92;
      this.playBgmAcidBass(
        time,
        freq,
        acidStep.slide ? this.lastAcidFreq : freq,
        stepDur * (acidStep.slide ? 1.06 : 0.9),
        sidechainDuck * accentBoost,
        macroOpen,
        Boolean(acidStep.accent)
      );
      this.lastAcidFreq = freq;
    }
    const arpPatternIdx = this.bgmBossMode ? 3 : Math.min(2, section);
    const arpMidi = MINIMAL_ARP_PATTERNS[arpPatternIdx][step];
    if (arpMidi > 0 && !isDropCut) {
      const arpVelocity = step % 4 === 0 ? 0.76 : step % 4 === 2 ? 0.95 : 0.68;
      const arpCutoff = this.bgmBossMode ? 5200 : isPeak ? 4400 : 3200;
      this.playBgmMinimalArp(time, midiToHz(arpMidi), stepDur * 0.78, arpVelocity, arpCutoff);
    }
    if (bar >= 1 || this.bgmBossMode) {
      const leadPatternIdx = this.bgmBossMode ? 3 : section;
      const leadStep = ARCADE_LEAD_PATTERNS[leadPatternIdx][step];
      if (leadStep.midi > 0 && !isDropCut) {
        const noteSteps = leadStep.len ?? 1;
        const leadAccent = leadStep.accent ? 1 : 0.82;
        this.playBgmArcadeLead(
          time,
          midiToHz(leadStep.midi),
          stepDur * (noteSteps * 0.92),
          leadAccent,
          isPeak || this.bgmBossMode
        );
      }
    }
    const stabSteps = isPeak ? STAB_STEPS_PEAK : STAB_STEPS_GROOVE;
    if (stabSteps.includes(step) && !isDropCut) {
      const chordIdx = bar % 4 === 3 ? 2 : bar % 2 === 1 ? 1 : step === 10 || step === 14 ? 3 : 0;
      const stabAccent = step === 0 ? 0.88 : step === 6 || step === 14 ? 1 : 0.76;
      this.playBgmTechnoStab(time, STAB_CHORDS[chordIdx], stepDur * 0.95, stabAccent, isPeak);
    }
  }
  playBgmKick(time, accent) {
    if (!this.ctx || !this.bgmBus) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(195, time);
    osc.frequency.exponentialRampToValueAtTime(50, time + 0.042);
    osc.frequency.exponentialRampToValueAtTime(38, time + 0.175);
    g.gain.setValueAtTime(0.86 * accent, time);
    g.gain.exponentialRampToValueAtTime(1e-3, time + 0.185);
    if (this.sharedKickShaper) {
      osc.connect(g).connect(this.sharedKickShaper);
    } else {
      osc.connect(g).connect(this.bgmBus);
    }
    osc.start(time);
    osc.stop(time + 0.195);
    const click = this.ctx.createOscillator();
    const cg = this.ctx.createGain();
    click.type = "triangle";
    click.frequency.setValueAtTime(2200, time);
    click.frequency.exponentialRampToValueAtTime(150, time + 0.014);
    cg.gain.setValueAtTime(0.38 * accent, time);
    cg.gain.exponentialRampToValueAtTime(1e-3, time + 0.018);
    click.connect(cg).connect(this.bgmBus);
    click.start(time);
    click.stop(time + 0.022);
    if (this.sharedNoiseBuffer) {
      const nSrc = this.ctx.createBufferSource();
      nSrc.buffer = this.sharedNoiseBuffer;
      const nHp = this.ctx.createBiquadFilter();
      nHp.type = "bandpass";
      nHp.frequency.setValueAtTime(3600, time);
      nHp.Q.value = 1.2;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.16 * accent, time);
      ng.gain.exponentialRampToValueAtTime(1e-3, time + 0.011);
      nSrc.connect(nHp).connect(ng).connect(this.bgmBus);
      nSrc.start(time, Math.random() * 0.5, 0.015);
    }
  }
  playBgmClapSnare(time, accent) {
    if (!this.ctx || !this.bgmBus) return;
    const body = this.ctx.createOscillator();
    const bg = this.ctx.createGain();
    body.type = "triangle";
    body.frequency.setValueAtTime(225, time);
    body.frequency.exponentialRampToValueAtTime(112, time + 0.068);
    bg.gain.setValueAtTime(0.32 * accent, time);
    bg.gain.exponentialRampToValueAtTime(1e-3, time + 0.08);
    body.connect(bg).connect(this.bgmBus);
    body.start(time);
    body.stop(time + 0.09);
    if (this.sharedNoiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.sharedNoiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(1750, time);
      filter.Q.value = 1;
      const highShelf = this.ctx.createBiquadFilter();
      highShelf.type = "highshelf";
      highShelf.frequency.setValueAtTime(4200, time);
      highShelf.gain.value = 5;
      const ng = this.ctx.createGain();
      const peak = 0.5 * accent;
      ng.gain.setValueAtTime(peak * 0.88, time);
      ng.gain.exponentialRampToValueAtTime(peak * 0.22, time + 8e-3);
      ng.gain.setValueAtTime(peak, time + 9e-3);
      ng.gain.exponentialRampToValueAtTime(peak * 0.28, time + 0.017);
      ng.gain.setValueAtTime(peak * 0.96, time + 0.018);
      ng.gain.exponentialRampToValueAtTime(1e-3, time + 0.135);
      src.connect(filter).connect(highShelf).connect(ng).connect(this.bgmBus);
      src.start(time, Math.random() * 0.5, 0.145);
    }
  }
  playBgmHat(time, open, accent) {
    if (!this.ctx || !this.bgmBus || !this.sharedNoiseBuffer) return;
    const dur = open ? 0.105 : 0.026;
    const src = this.ctx.createBufferSource();
    src.buffer = this.sharedNoiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.setValueAtTime(open ? 6800 : 8600, time);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime((open ? 0.23 : 0.14) * accent, time);
    g.gain.exponentialRampToValueAtTime(1e-3, time + dur);
    src.connect(hp).connect(g).connect(this.bgmBus);
    src.start(time, Math.random() * 0.7, dur + 0.012);
  }
  playBgmRide(time, accent) {
    if (!this.ctx || !this.bgmBus || !this.sharedNoiseBuffer) return;
    const dur = 0.105;
    const src = this.ctx.createBufferSource();
    src.buffer = this.sharedNoiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(1e4, time);
    bp.Q.value = 1.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.11 * accent, time);
    g.gain.exponentialRampToValueAtTime(1e-3, time + dur);
    src.connect(bp).connect(g).connect(this.bgmBus);
    src.start(time, Math.random() * 0.6, dur + 0.012);
  }
  playBgmAcidBass(time, freq, fromFreq, dur, gainScale, macroOpen, accent) {
    if (!this.ctx || !this.bgmBus) return;
    const oscA = this.ctx.createOscillator();
    const oscB = this.ctx.createOscillator();
    oscA.type = "sawtooth";
    oscB.type = this.bgmBossMode && accent ? "square" : "sawtooth";
    oscA.detune.setValueAtTime(-6, time);
    oscB.detune.setValueAtTime(7, time);
    if (fromFreq !== freq) {
      const glideEnd = time + Math.min(dur * 0.6, 0.055);
      oscA.frequency.setValueAtTime(fromFreq, time);
      oscA.frequency.exponentialRampToValueAtTime(freq, glideEnd);
      oscB.frequency.setValueAtTime(fromFreq, time);
      oscB.frequency.exponentialRampToValueAtTime(freq, glideEnd);
    } else {
      oscA.frequency.setValueAtTime(freq, time);
      oscB.frequency.setValueAtTime(freq, time);
    }
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.Q.value = accent ? 8.5 : 5.2;
    const peakCutoff = Math.min(5800, (accent ? 3e3 : 1750) * macroOpen);
    const floorCutoff = accent ? 360 : 240;
    filter.frequency.setValueAtTime(peakCutoff, time);
    filter.frequency.exponentialRampToValueAtTime(floorCutoff, time + dur);
    const g = this.ctx.createGain();
    const peakGain = Math.min(0.34, 0.25 * gainScale);
    g.gain.setValueAtTime(1e-3, time);
    g.gain.linearRampToValueAtTime(peakGain, time + 4e-3);
    g.gain.exponentialRampToValueAtTime(1e-3, time + dur);
    oscA.connect(filter);
    oscB.connect(filter);
    if (this.sharedAcidShaper) {
      filter.connect(g).connect(this.sharedAcidShaper);
    } else {
      filter.connect(g).connect(this.bgmBus);
    }
    oscA.start(time);
    oscB.start(time);
    oscA.stop(time + dur + 0.012);
    oscB.stop(time + dur + 0.012);
    const subFreq = freq > 140 ? freq * 0.5 : freq;
    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = "sine";
    sub.frequency.setValueAtTime(subFreq, time);
    const subPeak = Math.min(0.32, 0.24 * gainScale);
    sg.gain.setValueAtTime(1e-3, time);
    sg.gain.linearRampToValueAtTime(subPeak, time + 5e-3);
    sg.gain.exponentialRampToValueAtTime(1e-3, time + dur);
    sub.connect(sg).connect(this.bgmBus);
    sub.start(time);
    sub.stop(time + dur + 0.012);
  }
  playBgmMinimalArp(time, freq, dur, accent, cutoff) {
    if (!this.ctx || !this.bgmBus) return;
    const oscA = this.ctx.createOscillator();
    const oscB = this.ctx.createOscillator();
    oscA.type = "sawtooth";
    oscB.type = "square";
    oscA.frequency.setValueAtTime(freq, time);
    oscB.frequency.setValueAtTime(freq, time);
    oscA.detune.setValueAtTime(-7, time);
    oscB.detune.setValueAtTime(7, time);
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.Q.value = 3.2;
    filter.frequency.setValueAtTime(cutoff, time);
    filter.frequency.exponentialRampToValueAtTime(680, time + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(1e-3, time);
    g.gain.linearRampToValueAtTime(0.145 * accent, time + 4e-3);
    g.gain.exponentialRampToValueAtTime(1e-3, time + dur);
    oscA.connect(filter);
    oscB.connect(filter);
    filter.connect(g);
    g.connect(this.bgmBus);
    if (this.bgmDelayIn) {
      g.connect(this.bgmDelayIn);
    }
    oscA.start(time);
    oscB.start(time);
    oscA.stop(time + dur + 0.01);
    oscB.stop(time + dur + 0.01);
  }
  playBgmArcadeLead(time, freq, dur, accent, overdrive) {
    if (!this.ctx || !this.bgmBus) return;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    osc1.type = "sawtooth";
    osc2.type = overdrive ? "square" : "sawtooth";
    osc1.frequency.setValueAtTime(freq, time);
    osc2.frequency.setValueAtTime(freq, time);
    osc1.detune.setValueAtTime(-10, time);
    osc2.detune.setValueAtTime(10, time);
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.Q.value = overdrive ? 3.8 : 2.6;
    filter.frequency.setValueAtTime(overdrive ? 6800 : 5200, time);
    filter.frequency.exponentialRampToValueAtTime(1400, time + dur);
    const g = this.ctx.createGain();
    const peakGain = (overdrive ? 0.19 : 0.155) * accent;
    g.gain.setValueAtTime(1e-3, time);
    g.gain.linearRampToValueAtTime(peakGain, time + 5e-3);
    g.gain.setValueAtTime(peakGain * 0.85, time + dur * 0.55);
    g.gain.exponentialRampToValueAtTime(1e-3, time + dur);
    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(g);
    g.connect(this.bgmBus);
    if (this.bgmDelayIn) {
      g.connect(this.bgmDelayIn);
    }
    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + dur + 0.015);
    osc2.stop(time + dur + 0.015);
  }
  playBgmTechnoStab(time, chordMidis, dur, accent, isPeak) {
    if (!this.ctx || !this.bgmBus) return;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.Q.value = isPeak ? 4 : 2.8;
    filter.frequency.setValueAtTime(isPeak ? 3800 : 2600, time);
    filter.frequency.exponentialRampToValueAtTime(480, time + dur);
    const g = this.ctx.createGain();
    const peakGain = (isPeak ? 0.16 : 0.135) * accent;
    g.gain.setValueAtTime(1e-3, time);
    g.gain.linearRampToValueAtTime(peakGain, time + 5e-3);
    g.gain.exponentialRampToValueAtTime(1e-3, time + dur);
    filter.connect(g);
    g.connect(this.bgmBus);
    if (this.bgmDelayIn) {
      g.connect(this.bgmDelayIn);
    }
    for (let i = 0; i < chordMidis.length; i++) {
      const osc = this.ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(midiToHz(chordMidis[i]), time);
      osc.detune.setValueAtTime((i - 1) * 8, time);
      osc.connect(filter);
      osc.start(time);
      osc.stop(time + dur + 0.015);
    }
  }
  createNoiseBuffer(duration = 0.35) {
    if (!this.ctx) return null;
    const len = Math.floor(this.ctx.sampleRate * duration);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }
  getNoiseBuffer(duration = 0.35) {
    if (!this.ctx) return null;
    if (this.sharedNoiseBuffer && duration <= 1) {
      return this.sharedNoiseBuffer;
    }
    return this.createNoiseBuffer(duration);
  }
  playUiClick() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(720, now);
    osc.frequency.exponentialRampToValueAtTime(1180, now + 0.06);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(1e-3, now + 0.075);
    osc.connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }
  playBlaster() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastBlasterSfxTime < 0.055) return;
    this.lastBlasterSfxTime = now;
    this.blasterSideSign = -this.blasterSideSign;
    const dest = this.blasterSideSign < 0 ? this.sharedBlasterLeftPan ?? this.sfxGain : this.sharedBlasterRightPan ?? this.sfxGain;
    const pitchJitter = 0.94 + Math.random() * 0.14;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(700 * pitchJitter, now);
    osc.frequency.exponentialRampToValueAtTime(185 * pitchJitter, now + 0.085);
    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(1450 * pitchJitter, now);
    filter.Q.value = 1.6;
    g.gain.setValueAtTime(0.17, now);
    g.gain.exponentialRampToValueAtTime(1e-3, now + 0.09);
    osc.connect(filter).connect(g).connect(dest);
    osc.onended = () => {
      try {
        osc.disconnect();
        filter.disconnect();
        g.disconnect();
      } catch {
      }
    };
    osc.start(now);
    osc.stop(now + 0.095);
  }
  playSpreadBlaster(heatRatio = 0) {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastSpreadSfxTime < 0.08) return;
    this.lastSpreadSfxTime = now;
    const clampedHeat = Math.max(0, Math.min(1, heatRatio));
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sawtooth";
    const base = 540 + clampedHeat * 280 + (Math.random() - 0.5) * 60;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(160 + clampedHeat * 90, now + 0.1);
    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(1550 + clampedHeat * 900, now);
    filter.Q.value = 1.2;
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(1e-3, now + 0.11);
    osc.connect(filter).connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.115);
    const buf = this.getNoiseBuffer(0.07);
    if (buf) {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const nFilter = this.ctx.createBiquadFilter();
      nFilter.type = "bandpass";
      nFilter.frequency.setValueAtTime(2100 + clampedHeat * 800, now);
      nFilter.Q.value = 1.4;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.11, now);
      ng.gain.exponentialRampToValueAtTime(1e-3, now + 0.068);
      src.connect(nFilter).connect(ng).connect(this.sfxGain);
      src.start(now, 0, 0.075);
    }
  }
  playSpreadOverheat() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.42);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(1e-3, now + 0.44);
    osc.connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.46);
    const buf = this.getNoiseBuffer(0.5);
    if (buf) {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(3400, now);
      filter.frequency.exponentialRampToValueAtTime(900, now + 0.48);
      filter.Q.value = 1.8;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.26, now);
      ng.gain.exponentialRampToValueAtTime(1e-3, now + 0.48);
      src.connect(filter).connect(ng).connect(this.sfxGain);
      src.start(now, 0, 0.5);
    }
  }
  playSpreadReady() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    [660, 990].forEach((f, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(f, now + idx * 0.065);
      g.gain.setValueAtTime(0.14, now + idx * 0.065);
      g.gain.exponentialRampToValueAtTime(1e-3, now + idx * 0.065 + 0.14);
      osc.connect(g).connect(this.sfxGain);
      osc.start(now + idx * 0.065);
      osc.stop(now + idx * 0.065 + 0.16);
    });
  }
  playDodge() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const buf = this.getNoiseBuffer(0.26);
    if (buf) {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(600, now);
      filter.frequency.exponentialRampToValueAtTime(2600, now + 0.08);
      filter.frequency.exponentialRampToValueAtTime(380, now + 0.25);
      filter.Q.value = 2;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.32, now);
      g.gain.exponentialRampToValueAtTime(1e-3, now + 0.25);
      src.connect(filter).connect(g).connect(this.sfxGain);
      src.start(now, 0, 0.26);
    }
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.09);
    og.gain.setValueAtTime(0.18, now);
    og.gain.exponentialRampToValueAtTime(1e-3, now + 0.14);
    osc.connect(og).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }
  updateRailCharge(pct) {
    if (!this.ctx || !this.sfxGain || this.muted || pct <= 0.01) {
      this.stopRailCharge();
      return;
    }
    const now = this.ctx.currentTime;
    if (!this.chargeOsc || !this.chargeGain || !this.chargeSub) {
      this.chargeOsc = this.ctx.createOscillator();
      this.chargeSub = this.ctx.createOscillator();
      this.chargeGain = this.ctx.createGain();
      this.chargeOsc.type = "sawtooth";
      this.chargeSub.type = "sine";
      this.chargeGain.gain.setValueAtTime(1e-3, now);
      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 1800;
      this.chargeOsc.connect(filter);
      this.chargeSub.connect(filter);
      filter.connect(this.chargeGain).connect(this.sfxGain);
      this.chargeOsc.start(now);
      this.chargeSub.start(now);
    }
    const freq = 180 + pct * 820;
    this.chargeOsc.frequency.setTargetAtTime(freq, now, 0.03);
    this.chargeSub.frequency.setTargetAtTime(freq * 0.5, now, 0.03);
    const vol = 0.04 + pct * 0.16;
    this.chargeGain.gain.setTargetAtTime(vol, now, 0.03);
  }
  stopRailCharge() {
    if (this.chargeOsc) {
      try {
        this.chargeOsc.stop();
      } catch {
      }
      this.chargeOsc.disconnect();
      this.chargeOsc = null;
    }
    if (this.chargeSub) {
      try {
        this.chargeSub.stop();
      } catch {
      }
      this.chargeSub.disconnect();
      this.chargeSub = null;
    }
    if (this.chargeGain) {
      this.chargeGain.disconnect();
      this.chargeGain = null;
    }
  }
  playRailFire() {
    this.stopRailCharge();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const sub = this.ctx.createOscillator();
    const subG = this.ctx.createGain();
    sub.type = "sine";
    sub.frequency.setValueAtTime(190, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.45);
    subG.gain.setValueAtTime(0.55, now);
    subG.gain.exponentialRampToValueAtTime(1e-3, now + 0.5);
    sub.connect(subG).connect(this.sfxGain);
    sub.start(now);
    sub.stop(now + 0.52);
    const beam = this.ctx.createOscillator();
    const beamG = this.ctx.createGain();
    beam.type = "sawtooth";
    beam.frequency.setValueAtTime(1420, now);
    beam.frequency.exponentialRampToValueAtTime(220, now + 0.36);
    beamG.gain.setValueAtTime(0.28, now);
    beamG.gain.exponentialRampToValueAtTime(1e-3, now + 0.38);
    beam.connect(beamG).connect(this.sfxGain);
    beam.start(now);
    beam.stop(now + 0.4);
    const buf = this.getNoiseBuffer(0.38);
    if (buf) {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(2200, now);
      filter.frequency.exponentialRampToValueAtTime(320, now + 0.36);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.35, now);
      ng.gain.exponentialRampToValueAtTime(1e-3, now + 0.36);
      src.connect(filter).connect(ng).connect(this.sfxGain);
      src.start(now, 0, 0.38);
    }
    [0.14, 0.28, 0.42].forEach((delaySec, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const tail = this.ctx.createOscillator();
      const tg = this.ctx.createGain();
      const panner = this.createSpatialPanner((idx % 2 === 0 ? -1 : 1) * 2.2, 0.3, -4, 0.7) ?? this.sfxGain;
      tail.type = "triangle";
      tail.frequency.setValueAtTime(980 - idx * 180, now + delaySec);
      tail.frequency.exponentialRampToValueAtTime(340, now + delaySec + 0.24);
      tg.gain.setValueAtTime(0.11 / (idx + 1), now + delaySec);
      tg.gain.exponentialRampToValueAtTime(1e-3, now + delaySec + 0.26);
      tail.connect(tg).connect(panner);
      tail.start(now + delaySec);
      tail.stop(now + delaySec + 0.28);
    });
  }
  /**
   * Prompt b: Heavy Rail Gun Overdrive multi-pierce & boss armor shatter SFX.
   */
  playRailOverdrivePierce(hitCount = 1) {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const layers = Math.min(4, Math.max(1, hitCount));
    for (let i = 0; i < layers; i++) {
      const t0 = now + i * 0.035;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(520 + i * 190, t0);
      osc.frequency.exponentialRampToValueAtTime(110, t0 + 0.2);
      const bp = this.ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.Q.setValueAtTime(2.6, t0);
      bp.frequency.setValueAtTime(1400 + i * 320, t0);
      g.gain.setValueAtTime(0.24, t0);
      g.gain.exponentialRampToValueAtTime(1e-3, t0 + 0.22);
      osc.connect(bp).connect(g).connect(this.sfxGain);
      osc.start(t0);
      osc.stop(t0 + 0.24);
    }
    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = "triangle";
    sub.frequency.setValueAtTime(118, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 0.34);
    sg.gain.setValueAtTime(0.42, now);
    sg.gain.exponentialRampToValueAtTime(1e-3, now + 0.36);
    sub.connect(sg).connect(this.sfxGain);
    sub.start(now);
    sub.stop(now + 0.38);
  }
  /**
   * Prompt b: Crystalline plasma shatter + ionized ring hum when Rail Gun punches a hexagonal breach hole through a hazard gate.
   */
  playHexBreachShatter() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    [1640, 2380, 3120, 4180].forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const t0 = now + idx * 0.016;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx % 2 === 0 ? "triangle" : "sine";
      osc.frequency.setValueAtTime(freq, t0);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.62, t0 + 0.26);
      g.gain.setValueAtTime(0.18 - idx * 0.025, t0);
      g.gain.exponentialRampToValueAtTime(1e-3, t0 + 0.28);
      osc.connect(g).connect(this.sfxGain);
      osc.start(t0);
      osc.stop(t0 + 0.3);
    });
    const buf = this.getNoiseBuffer(0.28);
    if (buf) {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(3400, now);
      bp.frequency.exponentialRampToValueAtTime(680, now + 0.26);
      bp.Q.setValueAtTime(1.8, now);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.26, now);
      ng.gain.exponentialRampToValueAtTime(1e-3, now + 0.26);
      src.connect(bp).connect(ng).connect(this.sfxGain);
      src.start(now, 0, 0.28);
    }
  }
  playShieldHit() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const freqs = [960, 640, 420];
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(f, now + idx * 0.025);
      osc.frequency.exponentialRampToValueAtTime(f * 0.45, now + 0.24);
      g.gain.setValueAtTime(0.22, now + idx * 0.025);
      g.gain.exponentialRampToValueAtTime(1e-3, now + 0.26);
      osc.connect(g).connect(this.sfxGain);
      osc.start(now + idx * 0.025);
      osc.stop(now + 0.28);
    });
  }
  playShieldRecharge() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 1046.5].forEach((f, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(f, now + idx * 0.06);
      g.gain.setValueAtTime(0.14, now + idx * 0.06);
      g.gain.exponentialRampToValueAtTime(1e-3, now + idx * 0.06 + 0.16);
      osc.connect(g).connect(this.sfxGain);
      osc.start(now + idx * 0.06);
      osc.stop(now + idx * 0.06 + 0.18);
    });
  }
  playHullDamage() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.28);
    g.gain.setValueAtTime(0.42, now);
    g.gain.exponentialRampToValueAtTime(1e-3, now + 0.3);
    osc.connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.32);
  }
  playEnemyHit(shieldBlocked = false) {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastEnemyHitSfxTime < 0.048) return;
    this.lastEnemyHitSfxTime = now;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = shieldBlocked ? "sine" : "square";
    osc.frequency.setValueAtTime(shieldBlocked ? 1320 : 320, now);
    osc.frequency.exponentialRampToValueAtTime(shieldBlocked ? 880 : 120, now + 0.065);
    g.gain.setValueAtTime(shieldBlocked ? 0.12 : 0.14, now);
    g.gain.exponentialRampToValueAtTime(1e-3, now + 0.07);
    osc.connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.075);
  }
  playProjectileIntercept() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "triangle";
    const pitchJitter = 1 + (Math.random() - 0.5) * 0.14;
    osc.frequency.setValueAtTime(1040 * pitchJitter, now);
    osc.frequency.exponentialRampToValueAtTime(1920 * pitchJitter, now + 0.045);
    osc.frequency.exponentialRampToValueAtTime(640 * pitchJitter, now + 0.095);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(1e-3, now + 0.1);
    osc.connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.105);
    const buf = this.getNoiseBuffer(0.065);
    if (buf) {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = "highpass";
      filter.frequency.setValueAtTime(2400, now);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.14, now);
      ng.gain.exponentialRampToValueAtTime(1e-3, now + 0.06);
      src.connect(filter).connect(ng).connect(this.sfxGain);
      src.start(now, 0, 0.068);
    }
  }
  playEnemyDestroy(heavy = false) {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastEnemyDestroySfxTime < 0.05) return;
    this.lastEnemyDestroySfxTime = now;
    const dur = heavy ? 0.42 : 0.24;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(heavy ? 180 : 260, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + dur);
    g.gain.setValueAtTime(heavy ? 0.36 : 0.22, now);
    g.gain.exponentialRampToValueAtTime(1e-3, now + dur);
    osc.connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + dur + 0.02);
    const buf = this.getNoiseBuffer(dur);
    if (buf) {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(heavy ? 1200 : 1800, now);
      filter.frequency.exponentialRampToValueAtTime(140, now + dur);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(heavy ? 0.34 : 0.2, now);
      ng.gain.exponentialRampToValueAtTime(1e-3, now + dur);
      src.connect(filter).connect(ng).connect(this.sfxGain);
      src.start(now, 0, dur + 0.02);
    }
  }
  playMissileWarn() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    [0, 0.09].forEach((offset) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(1180, now + offset);
      g.gain.setValueAtTime(0.09, now + offset);
      g.gain.exponentialRampToValueAtTime(1e-3, now + offset + 0.055);
      osc.connect(g).connect(this.sfxGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.06);
    });
  }
  playBossChainExplosion(step) {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const pitch = Math.max(40, 160 - step * 8);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(24, now + 0.45);
    g.gain.setValueAtTime(0.35, now);
    g.gain.exponentialRampToValueAtTime(1e-3, now + 0.46);
    osc.connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.48);
    const buf = this.getNoiseBuffer(0.45);
    if (buf) {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(1400, now);
      filter.frequency.exponentialRampToValueAtTime(120, now + 0.42);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.32, now);
      ng.gain.exponentialRampToValueAtTime(1e-3, now + 0.42);
      src.connect(filter).connect(ng).connect(this.sfxGain);
      src.start(now, 0, 0.45);
    }
  }
  playWaveClear() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    [440, 554.37, 659.25, 880].forEach((f, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(f, now + i * 0.075);
      g.gain.setValueAtTime(0.16, now + i * 0.075);
      g.gain.exponentialRampToValueAtTime(1e-3, now + i * 0.075 + 0.24);
      osc.connect(g).connect(this.sfxGain);
      osc.start(now + i * 0.075);
      osc.stop(now + i * 0.075 + 0.26);
    });
  }
  playThermalVent() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const buf = this.getNoiseBuffer(0.38);
    if (buf) {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(3200, now);
      filter.frequency.exponentialRampToValueAtTime(420, now + 0.36);
      filter.Q.value = 1.6;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.42, now);
      ng.gain.exponentialRampToValueAtTime(1e-3, now + 0.36);
      src.connect(filter).connect(ng).connect(this.sfxGain);
      src.start(now, 0, 0.38);
    }
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.28);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(1e-3, now + 0.3);
    osc.connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.32);
  }
  playShieldDeflect() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    [880, 1318.5, 1760].forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx === 0 ? "triangle" : "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.02);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.25, now + idx * 0.02 + 0.14);
      g.gain.setValueAtTime(0.2 - idx * 0.04, now + idx * 0.02);
      g.gain.exponentialRampToValueAtTime(1e-3, now + idx * 0.02 + 0.22);
      osc.connect(g).connect(this.sfxGain);
      osc.start(now + idx * 0.02);
      osc.stop(now + idx * 0.02 + 0.24);
    });
  }
  playArmorDeflect() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastArmorDeflectSfxTime < 0.065) return;
    this.lastArmorDeflectSfxTime = now;
    const partials = [
      { f0: 1420, f1: 1180, type: "triangle", gain: 0.22, dur: 0.17 },
      { f0: 2340, f1: 1960, type: "square", gain: 0.11, dur: 0.13 },
      { f0: 3680, f1: 2920, type: "sine", gain: 0.09, dur: 0.19 }
    ];
    for (const p of partials) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = p.type;
      osc.frequency.setValueAtTime(p.f0, now);
      osc.frequency.exponentialRampToValueAtTime(p.f1, now + p.dur);
      g.gain.setValueAtTime(p.gain, now);
      g.gain.exponentialRampToValueAtTime(1e-3, now + p.dur);
      osc.connect(g).connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + p.dur + 0.02);
    }
  }
  /**
   * Prompt e: Rich, punchy crystalline shatter-boom whenever a shot strikes a backward-tilted glowing amber weak point!
   */
  playWeakPointCritical() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = "sine";
    sub.frequency.setValueAtTime(148, now);
    sub.frequency.exponentialRampToValueAtTime(36, now + 0.34);
    sg.gain.setValueAtTime(0.36, now);
    sg.gain.exponentialRampToValueAtTime(1e-3, now + 0.36);
    sub.connect(sg).connect(this.sfxGain);
    sub.start(now);
    sub.stop(now + 0.38);
    [2240, 2980, 3860, 4920].forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx % 2 === 0 ? "sine" : "triangle";
      const t0 = now + idx * 0.015;
      osc.frequency.setValueAtTime(freq, t0);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.18, t0 + 0.24);
      g.gain.setValueAtTime(0.14 - idx * 0.02, t0);
      g.gain.exponentialRampToValueAtTime(1e-3, t0 + 0.28);
      osc.connect(g).connect(this.sfxGain);
      osc.start(t0);
      osc.stop(t0 + 0.3);
    });
  }
  playUpgradeSelect() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now + idx * 0.055);
      g.gain.setValueAtTime(0.18, now + idx * 0.055);
      g.gain.exponentialRampToValueAtTime(1e-3, now + idx * 0.055 + 0.22);
      osc.connect(g).connect(this.sfxGain);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 0.24);
    });
  }
  /**
   * Prompt b: Continuous harmonic Flight Suit hover-turbine hum that smoothly shifts pitch with speed
   * and swells into an aerodynamic plasma-whoosh during Kinetic Drift.
   */
  updateHoverTurbine(speedNorm, drifting) {
    if (!this.ctx || !this.sfxGain || this.muted) {
      this.stopHoverTurbine();
      return;
    }
    const now = this.ctx.currentTime;
    if (!this.hoverOsc1) {
      const o1 = this.ctx.createOscillator();
      const o2 = this.ctx.createOscillator();
      const flt = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      o1.type = "triangle";
      o2.type = "sine";
      flt.type = "bandpass";
      flt.Q.setValueAtTime(2.4, now);
      flt.frequency.setValueAtTime(220, now);
      g.gain.setValueAtTime(1e-3, now);
      o1.connect(flt);
      o2.connect(flt);
      flt.connect(g).connect(this.sfxGain);
      o1.start(now);
      o2.start(now);
      this.hoverOsc1 = o1;
      this.hoverOsc2 = o2;
      this.hoverFilter = flt;
      this.hoverGain = g;
    }
    const s = Math.max(0, Math.min(1.5, speedNorm));
    const baseHz = 92 + s * 68 + (drifting ? 65 : 0);
    this.hoverOsc1.frequency.setTargetAtTime(baseHz, now, 0.06);
    this.hoverOsc2?.frequency.setTargetAtTime(baseHz * 2.01, now, 0.06);
    this.hoverFilter?.frequency.setTargetAtTime(drifting ? 920 : 240 + s * 320, now, 0.06);
    this.hoverGain?.gain.setTargetAtTime(drifting ? 0.14 : 0.045 + s * 0.035, now, 0.06);
  }
  stopHoverTurbine() {
    if (this.hoverGain && this.ctx) {
      try {
        this.hoverGain.gain.setTargetAtTime(1e-4, this.ctx.currentTime, 0.05);
      } catch {
      }
    }
  }
  playKineticDriftWhoosh(dirSign = 0) {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const dur = 0.45;
    const panner = this.ctx.createStereoPanner();
    const startPan = Math.max(-0.75, Math.min(0.75, -dirSign * 0.65));
    const endPan = Math.max(-0.75, Math.min(0.75, dirSign * 0.65));
    panner.pan.setValueAtTime(startPan, now);
    panner.pan.linearRampToValueAtTime(endPan, now + dur);
    panner.connect(this.sfxGain);
    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = "sine";
    sub.frequency.setValueAtTime(165, now);
    sub.frequency.exponentialRampToValueAtTime(48, now + 0.16);
    sg.gain.setValueAtTime(0.32, now);
    sg.gain.exponentialRampToValueAtTime(1e-3, now + 0.18);
    sub.connect(sg).connect(panner);
    sub.start(now);
    sub.stop(now + 0.2);
    [320, 642].forEach((baseHz, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx === 0 ? "sawtooth" : "triangle";
      osc.frequency.setValueAtTime(baseHz, now);
      osc.frequency.exponentialRampToValueAtTime(baseHz * 2.15, now + 0.14);
      osc.frequency.exponentialRampToValueAtTime(baseHz * 0.78, now + dur);
      const flt = this.ctx.createBiquadFilter();
      flt.type = "bandpass";
      flt.Q.setValueAtTime(3.2, now);
      flt.frequency.setValueAtTime(baseHz * 2.4, now);
      flt.frequency.exponentialRampToValueAtTime(baseHz * 4.5, now + 0.18);
      flt.frequency.exponentialRampToValueAtTime(baseHz * 1.4, now + dur);
      g.gain.setValueAtTime(0.01, now);
      g.gain.linearRampToValueAtTime(idx === 0 ? 0.15 : 0.11, now + 0.06);
      g.gain.exponentialRampToValueAtTime(1e-3, now + dur);
      osc.connect(flt).connect(g).connect(panner);
      osc.start(now);
      osc.stop(now + dur + 0.03);
    });
    const buf = this.getNoiseBuffer(dur);
    if (buf) {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.Q.setValueAtTime(2.4, now);
      bp.frequency.setValueAtTime(480, now);
      bp.frequency.exponentialRampToValueAtTime(2400, now + 0.15);
      bp.frequency.exponentialRampToValueAtTime(420, now + dur);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.01, now);
      g.gain.linearRampToValueAtTime(0.3, now + 0.1);
      g.gain.exponentialRampToValueAtTime(1e-3, now + dur);
      src.connect(bp).connect(g).connect(panner);
      src.start(now, 0, dur + 0.02);
    }
    window.setTimeout(() => {
      try {
        panner.disconnect();
      } catch {
      }
    }, 620);
  }
  /**
   * Prompt a: Awesome high-reward Near-Miss Graze SFX —
   * crisp cyan electric spark snap + multiplier-scaled rising crystal chime (2x..24x)
   * + cryo-vent weapon cool hiss (-45% heat) + Rail Gun capacitor charge ping (+25%).
   */
  playNearMissGraze(combo = 2) {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const multRatio = Math.max(0, Math.min(1, (combo - 2) / 22));
    const pitchScale = Math.pow(2, multRatio * 0.75);
    [987.77, 1479.98, 1975.53].forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const t0 = now + idx * 0.022;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx === 0 ? "triangle" : "sine";
      osc.frequency.setValueAtTime(freq * pitchScale, t0);
      osc.frequency.exponentialRampToValueAtTime(freq * pitchScale * 1.16, t0 + 0.14);
      g.gain.setValueAtTime(0.24 - idx * 0.04, t0);
      g.gain.exponentialRampToValueAtTime(1e-3, t0 + 0.22);
      osc.connect(g).connect(this.sfxGain);
      osc.start(t0);
      osc.stop(t0 + 0.24);
    });
    const buf = this.getNoiseBuffer(0.24);
    if (buf) {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const hp = this.ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.setValueAtTime(2800, now);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.18, now);
      ng.gain.exponentialRampToValueAtTime(1e-3, now + 0.22);
      src.connect(hp).connect(ng).connect(this.sfxGain);
      src.start(now, 0, 0.24);
    }
    const cap = this.ctx.createOscillator();
    const cg = this.ctx.createGain();
    cap.type = "sawtooth";
    cap.frequency.setValueAtTime(340 * pitchScale, now + 0.03);
    cap.frequency.exponentialRampToValueAtTime(860 * pitchScale, now + 0.19);
    const lp = this.ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(2200, now + 0.03);
    cg.gain.setValueAtTime(0.12, now + 0.03);
    cg.gain.exponentialRampToValueAtTime(1e-3, now + 0.21);
    cap.connect(lp).connect(cg).connect(this.sfxGain);
    cap.start(now + 0.03);
    cap.stop(now + 0.23);
  }
  /**
   * Prompt h: 3D spatial positional Doppler "zzzhwoom" whoosh as laser hurdles & pinch gates whip past each ear.
   */
  playDopplerFlyBy(xRel = 0) {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const dur = 0.45;
    const panner = this.createSpatialPanner(xRel, 0.2, -9, dur) ?? this.sfxGain;
    if (panner instanceof PannerNode) {
      panner.positionZ.linearRampToValueAtTime(6, now + dur);
    }
    const buf = this.getNoiseBuffer(dur);
    if (buf) {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.Q.setValueAtTime(3, now);
      bp.frequency.setValueAtTime(1600, now);
      bp.frequency.exponentialRampToValueAtTime(220, now + dur);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.01, now);
      ng.gain.linearRampToValueAtTime(0.32, now + 0.14);
      ng.gain.exponentialRampToValueAtTime(1e-3, now + dur);
      src.connect(bp).connect(ng).connect(panner);
      src.start(now, 0, dur);
    }
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + dur);
    og.gain.setValueAtTime(0.01, now);
    og.gain.linearRampToValueAtTime(0.14, now + 0.12);
    og.gain.exponentialRampToValueAtTime(1e-3, now + dur);
    osc.connect(og).connect(panner);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }
  /**
   * Prompt h: Escalating HRTF-spatialized electric hum for incoming yellow Artillery / lane-strikes.
   */
  playArtilleryHum(xRel = 0) {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const dur = 1.05;
    const panner = this.createSpatialPanner(xRel, 0.5, -5, dur) ?? this.sfxGain;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(540, now + dur);
    const lp = this.ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(480, now);
    lp.frequency.exponentialRampToValueAtTime(2400, now + dur);
    g.gain.setValueAtTime(0.02, now);
    g.gain.linearRampToValueAtTime(0.22, now + dur * 0.85);
    g.gain.exponentialRampToValueAtTime(1e-3, now + dur);
    osc.connect(lp).connect(g).connect(panner);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }
  /**
   * Prompt h: Deep, heavy metallic structural groans whenever Dreadnought armor plates buckle and shear off.
   */
  playBossHullGroan(xRel = 0) {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const dur = 0.85;
    const panner = this.createSpatialPanner(xRel, 1.2, -10, dur) ?? this.sfxGain;
    [58, 88, 176].forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const bp = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = idx === 0 ? "sawtooth" : "triangle";
      osc.frequency.setValueAtTime(f * 1.15, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.56, now + dur);
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(f * 2.3, now);
      bp.Q.setValueAtTime(4.2, now);
      g.gain.setValueAtTime(idx === 0 ? 0.28 : 0.14, now);
      g.gain.exponentialRampToValueAtTime(1e-3, now + dur);
      osc.connect(bp).connect(g).connect(panner);
      osc.start(now);
      osc.stop(now + dur + 0.03);
    });
  }
  /**
   * Prompt d: Awesome sci-fi SFX suite for all 5 modular enemy archetypes!
   */
  playBastionShieldBlock() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    [540, 810, 1215].forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx === 0 ? "sawtooth" : "triangle";
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.52, now + 0.19);
      const bp = this.ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.Q.setValueAtTime(4.5, now);
      bp.frequency.setValueAtTime(freq * 1.4, now);
      g.gain.setValueAtTime(0.16 - idx * 0.03, now);
      g.gain.exponentialRampToValueAtTime(1e-3, now + 0.2);
      osc.connect(bp).connect(g).connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.22);
    });
  }
  playPrismVaporize() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    [1320, 1980, 2640, 3960].forEach((f, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const t0 = now + i * 0.025;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(f, t0);
      osc.frequency.exponentialRampToValueAtTime(f * 1.35, t0 + 0.22);
      g.gain.setValueAtTime(0.17 - i * 0.025, t0);
      g.gain.exponentialRampToValueAtTime(1e-3, t0 + 0.26);
      osc.connect(g).connect(this.sfxGain);
      osc.start(t0);
      osc.stop(t0 + 0.28);
    });
  }
  playPrismSplit() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    [1680, 2120, 2580].forEach((f, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const t0 = now + i * 0.04;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(f, t0);
      osc.frequency.exponentialRampToValueAtTime(f * 0.72, t0 + 0.14);
      g.gain.setValueAtTime(0.18, t0);
      g.gain.exponentialRampToValueAtTime(1e-3, t0 + 0.16);
      osc.connect(g).connect(this.sfxGain);
      osc.start(t0);
      osc.stop(t0 + 0.18);
    });
  }
  playWraithPhaseBlink(xRel = 0) {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const panner = this.createSpatialPanner(xRel, 0.4, -6, 0.4) ?? this.sfxGain;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(2400, now + 0.12);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.28);
    const bp = this.ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.setValueAtTime(3.8, now);
    bp.frequency.setValueAtTime(1400, now);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(1e-3, now + 0.3);
    osc.connect(bp).connect(g).connect(panner);
    osc.start(now);
    osc.stop(now + 0.32);
  }
  playWraithTetherSnap() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "square";
    osc.frequency.setValueAtTime(1920, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.2);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(1e-3, now + 0.22);
    osc.connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.24);
  }
  playOrbitalMortarDrop(xRel = 0) {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const panner = this.createSpatialPanner(xRel, 0.2, -6, 0.65) ?? this.sfxGain;
    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = "sawtooth";
    sub.frequency.setValueAtTime(220, now);
    sub.frequency.exponentialRampToValueAtTime(30, now + 0.52);
    sg.gain.setValueAtTime(0.42, now);
    sg.gain.exponentialRampToValueAtTime(1e-3, now + 0.55);
    sub.connect(sg).connect(panner);
    sub.start(now);
    sub.stop(now + 0.58);
    const buf = this.getNoiseBuffer(0.48);
    if (buf) {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const lp = this.ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(2600, now);
      lp.frequency.exponentialRampToValueAtTime(180, now + 0.46);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.32, now);
      ng.gain.exponentialRampToValueAtTime(1e-3, now + 0.46);
      src.connect(lp).connect(ng).connect(panner);
      src.start(now, 0, 0.48);
    }
  }
  /**
   * Prompts e-h: Sci-fi boss morphing, subsystem shatter, tether hum, and 3D Overclock card pickup SFX!
   */
  playBossSubsystemBreak(xRel = 0) {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const panner = this.createSpatialPanner(xRel, 1.5, -12, 0.7) ?? this.sfxGain;
    this.playBossHullGroan(xRel);
    [760, 1140, 1710].forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(f, now + idx * 0.03);
      osc.frequency.exponentialRampToValueAtTime(f * 0.35, now + idx * 0.03 + 0.32);
      g.gain.setValueAtTime(0.2 - idx * 0.04, now + idx * 0.03);
      g.gain.exponentialRampToValueAtTime(1e-3, now + idx * 0.03 + 0.34);
      osc.connect(g).connect(panner);
      osc.start(now + idx * 0.03);
      osc.stop(now + idx * 0.03 + 0.36);
    });
  }
  playBossFormMorph() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    [110, 165, 330, 660].forEach((f, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx < 2 ? "sawtooth" : "triangle";
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * (idx % 2 === 0 ? 1.5 : 0.75), now + 0.65);
      const lp = this.ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(600, now);
      lp.frequency.exponentialRampToValueAtTime(3200, now + 0.35);
      lp.frequency.exponentialRampToValueAtTime(800, now + 0.65);
      g.gain.setValueAtTime(0.02, now);
      g.gain.linearRampToValueAtTime(idx === 0 ? 0.24 : 0.14, now + 0.18);
      g.gain.exponentialRampToValueAtTime(1e-3, now + 0.68);
      osc.connect(lp).connect(g).connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.7);
    });
  }
  playOverclockCardDeploy() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const t0 = now + i * 0.055;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(f, t0);
      g.gain.setValueAtTime(0.18, t0);
      g.gain.exponentialRampToValueAtTime(1e-3, t0 + 0.35);
      osc.connect(g).connect(this.sfxGain);
      osc.start(t0);
      osc.stop(t0 + 0.38);
    });
  }
};

// src/game.ts
import * as THREE15 from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

// pools/index.ts
init_pool_sector1_desktop();
init_pool_sector2_desktop();
init_pool_sector3_desktop();
init_pool_sector4_desktop();
init_pool_sector5_desktop();
init_pool_sector1_mobile();
init_pool_sector2_mobile();
init_pool_sector3_mobile();
init_pool_sector4_mobile();
init_pool_sector5_mobile();
init_pool_sector1_vr();
init_pool_sector2_vr();
init_pool_sector3_vr();
init_pool_sector4_vr();
init_pool_sector5_vr();
init_pool_sector1_ar();
init_pool_sector2_ar();
init_pool_sector3_ar();
init_pool_sector4_ar();
init_pool_sector5_ar();
init_poolCore();

// pools/environmentPools.ts
init_poolCore();
import * as THREE8 from "three";
var EnvironmentPools = class {
  roadSectionPool;
  overheadArchPool;
  hazardEmitterPool;
  skylineSpireInstancedMesh;
  laneDividerInstancedMesh;
  roadCurbInstancedMesh;
  roadRibInstancedMesh;
  archOuterInstancedMesh;
  archInnerInstancedMesh;
  emitterBodyInstancedMesh;
  emitterLensInstancedMesh;
  activeRoadSections = [];
  activeArches = [];
  activeEmitters = [];
  spireSlots = [];
  dividerSlots = [];
  dummy = new THREE8.Object3D();
  testSphere = new THREE8.Sphere(new THREE8.Vector3(), 16);
  splineCurveX = 55e-5;
  // Subtle futuristic curved highway horizon bend
  splineTiltZ = 0;
  setSplineCurve(curveX, tiltZ = 0) {
    this.splineCurveX = curveX;
    this.splineTiltZ = tiltZ;
  }
  sampleCurveOffset(z) {
    const dist = Math.max(0, 12 - z);
    return this.splineCurveX * dist * dist;
  }
  constructor(scene, pbr, sectorAccentMats) {
    const roadMat = new THREE8.MeshStandardMaterial({
      color: 1450552,
      map: pbr.titaniumAlbedo,
      normalMap: pbr.titaniumNormal,
      roughnessMap: pbr.titaniumRoughness,
      metalness: 0.72,
      roughness: 0.36
    });
    const archFrameMat = new THREE8.MeshStandardMaterial({
      color: 1779261,
      metalness: 0.8,
      roughness: 0.3
    });
    const archGlowMat = new THREE8.MeshBasicMaterial({
      color: 61695,
      transparent: true,
      opacity: 0.72
    });
    const emitterAccentMat = new THREE8.MeshBasicMaterial({
      color: 16719502
    });
    sectorAccentMats.push(archGlowMat);
    const roadCap = 10;
    this.roadCurbInstancedMesh = new THREE8.InstancedMesh(new THREE8.BoxGeometry(0.42, 0.34, 18), roadMat, roadCap * 2);
    this.roadCurbInstancedMesh.frustumCulled = false;
    this.roadCurbInstancedMesh.instanceMatrix.setUsage(THREE8.DynamicDrawUsage);
    this.roadRibInstancedMesh = new THREE8.InstancedMesh(new THREE8.BoxGeometry(27.2, 0.08, 0.45), archGlowMat, roadCap);
    this.roadRibInstancedMesh.frustumCulled = false;
    this.roadRibInstancedMesh.instanceMatrix.setUsage(THREE8.DynamicDrawUsage);
    scene.add(this.roadCurbInstancedMesh, this.roadRibInstancedMesh);
    let roadIdx = 0;
    this.roadSectionPool = new ObjectPool(
      roadCap,
      () => {
        const idx = roadIdx++;
        const group = new THREE8.Object3D();
        return {
          active: false,
          physicsSuspended: true,
          movementEnabled: false,
          sfxEnabled: false,
          vfxEnabled: false,
          object3d: group,
          group,
          length: 18,
          instanceIdx: idx
        };
      },
      (item) => this.parkRoadInstance(item.instanceIdx)
    );
    const archCap = 8;
    this.archOuterInstancedMesh = new THREE8.InstancedMesh(
      new THREE8.TorusGeometry(15.6, 0.34, 6, 22, Math.PI),
      archFrameMat,
      archCap
    );
    this.archOuterInstancedMesh.frustumCulled = false;
    this.archOuterInstancedMesh.instanceMatrix.setUsage(THREE8.DynamicDrawUsage);
    this.archInnerInstancedMesh = new THREE8.InstancedMesh(
      new THREE8.TorusGeometry(15.05, 0.12, 6, 24, Math.PI),
      archGlowMat,
      archCap
    );
    this.archInnerInstancedMesh.frustumCulled = false;
    this.archInnerInstancedMesh.instanceMatrix.setUsage(THREE8.DynamicDrawUsage);
    scene.add(this.archOuterInstancedMesh, this.archInnerInstancedMesh);
    let archIdx = 0;
    this.overheadArchPool = new ObjectPool(
      archCap,
      () => {
        const idx = archIdx++;
        const group = new THREE8.Object3D();
        return {
          active: false,
          physicsSuspended: true,
          movementEnabled: false,
          sfxEnabled: false,
          vfxEnabled: false,
          object3d: group,
          group,
          instanceIdx: idx
        };
      },
      (item) => this.parkArchInstance(item.instanceIdx)
    );
    const emCap = 12;
    this.emitterBodyInstancedMesh = new THREE8.InstancedMesh(new THREE8.BoxGeometry(0.95, 2.4, 1.1), archFrameMat, emCap);
    this.emitterBodyInstancedMesh.frustumCulled = false;
    this.emitterBodyInstancedMesh.instanceMatrix.setUsage(THREE8.DynamicDrawUsage);
    this.emitterLensInstancedMesh = new THREE8.InstancedMesh(new THREE8.BoxGeometry(0.24, 1.6, 0.35), emitterAccentMat, emCap);
    this.emitterLensInstancedMesh.frustumCulled = false;
    this.emitterLensInstancedMesh.instanceMatrix.setUsage(THREE8.DynamicDrawUsage);
    scene.add(this.emitterBodyInstancedMesh, this.emitterLensInstancedMesh);
    let emIdx = 0;
    this.hazardEmitterPool = new ObjectPool(
      emCap,
      () => {
        const idx = emIdx++;
        const side = idx % 2 === 0 ? -1 : 1;
        const group = new THREE8.Object3D();
        return {
          active: false,
          physicsSuspended: true,
          movementEnabled: false,
          sfxEnabled: false,
          vfxEnabled: false,
          object3d: group,
          group,
          side,
          instanceIdx: idx
        };
      },
      (item) => this.parkEmitterInstance(item.instanceIdx)
    );
    const spireCount = 36;
    const spireGeo = new THREE8.BoxGeometry(1, 1, 1);
    const spireMat = new THREE8.MeshStandardMaterial({
      color: 1054763,
      map: pbr.arcologyWindows,
      emissive: new THREE8.Color(5626111),
      emissiveMap: pbr.arcologyWindows,
      emissiveIntensity: 0.72,
      metalness: 0.68,
      roughness: 0.42
    });
    this.skylineSpireInstancedMesh = new THREE8.InstancedMesh(spireGeo, spireMat, spireCount);
    this.skylineSpireInstancedMesh.frustumCulled = false;
    this.skylineSpireInstancedMesh.instanceMatrix.setUsage(THREE8.DynamicDrawUsage);
    for (let i = 0; i < spireCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const tier = Math.floor(i / 2);
      const layer = tier % 2;
      const sx = 6.5 + (tier * 3 + (side > 0 ? 1 : 0)) % 4 * 2.2;
      const sy = (layer === 0 ? 26 : 44) + (tier * 7 + (side > 0 ? 3 : 0)) % 5 * 8.5;
      const sz = 7.5 + tier % 3 * 2.4;
      const x = side * ((layer === 0 ? 28 : 48) + (tier * 5 + (side > 0 ? 2 : 0)) % 4 * 5.2);
      const z = 8 - tier * 10.5;
      this.spireSlots.push({ active: true, x, y: sy * 0.5 - 8, z, sx, sy, sz });
    }
    this.syncSpireMatrices();
    scene.add(this.skylineSpireInstancedMesh);
    const dividerCount = 48;
    const dividerGeo = new THREE8.BoxGeometry(0.16, 0.05, 4.2);
    const dividerMat = new THREE8.MeshBasicMaterial({
      color: 61695,
      transparent: true,
      opacity: 0.72
    });
    sectorAccentMats.push(dividerMat);
    this.laneDividerInstancedMesh = new THREE8.InstancedMesh(dividerGeo, dividerMat, dividerCount);
    this.laneDividerInstancedMesh.frustumCulled = false;
    this.laneDividerInstancedMesh.instanceMatrix.setUsage(THREE8.DynamicDrawUsage);
    for (let i = 0; i < dividerCount; i++) {
      const laneIdx = i % 2;
      const row = Math.floor(i / 2);
      const x = laneIdx === 0 ? -4.5 : 4.5;
      const z = 12 - row * 7.5;
      this.dividerSlots.push({ active: true, x, y: 0.035, z });
    }
    this.syncDividerMatrices();
    scene.add(this.laneDividerInstancedMesh);
    this.activateInitialLayout();
  }
  parkRoadInstance(idx) {
    this.dummy.position.set(0, POOL_PARK_Y, 0);
    this.dummy.rotation.set(0, 0, 0);
    this.dummy.scale.set(0, 0, 0);
    this.dummy.updateMatrix();
    this.roadCurbInstancedMesh.setMatrixAt(idx * 2, this.dummy.matrix);
    this.roadCurbInstancedMesh.setMatrixAt(idx * 2 + 1, this.dummy.matrix);
    this.roadRibInstancedMesh.setMatrixAt(idx, this.dummy.matrix);
  }
  syncRoadInstance(item, visible) {
    if (!visible) {
      this.parkRoadInstance(item.instanceIdx);
      return;
    }
    const z = item.group.position.z;
    const cx = this.sampleCurveOffset(z);
    this.dummy.scale.set(1, 1, 1);
    this.dummy.position.set(cx - 13.3, 0.18, z);
    this.dummy.rotation.set(0, 0, 0.18 + this.splineTiltZ);
    this.dummy.updateMatrix();
    this.roadCurbInstancedMesh.setMatrixAt(item.instanceIdx * 2, this.dummy.matrix);
    this.dummy.position.set(cx + 13.3, 0.18, z);
    this.dummy.rotation.set(0, 0, -0.18 + this.splineTiltZ);
    this.dummy.updateMatrix();
    this.roadCurbInstancedMesh.setMatrixAt(item.instanceIdx * 2 + 1, this.dummy.matrix);
    this.dummy.position.set(cx, 0.04, z);
    this.dummy.rotation.set(0, 0, this.splineTiltZ);
    this.dummy.updateMatrix();
    this.roadRibInstancedMesh.setMatrixAt(item.instanceIdx, this.dummy.matrix);
  }
  parkArchInstance(idx) {
    this.dummy.position.set(0, POOL_PARK_Y, 0);
    this.dummy.rotation.set(0, 0, 0);
    this.dummy.scale.set(0, 0, 0);
    this.dummy.updateMatrix();
    this.archOuterInstancedMesh.setMatrixAt(idx, this.dummy.matrix);
    this.archInnerInstancedMesh.setMatrixAt(idx, this.dummy.matrix);
  }
  syncArchInstance(item, visible) {
    if (!visible) {
      this.parkArchInstance(item.instanceIdx);
      return;
    }
    const z = item.group.position.z;
    const cx = this.sampleCurveOffset(z);
    this.dummy.rotation.set(0, 0, this.splineTiltZ);
    this.dummy.scale.set(1, 1, 1);
    this.dummy.position.set(cx, 0.4, z);
    this.dummy.updateMatrix();
    this.archOuterInstancedMesh.setMatrixAt(item.instanceIdx, this.dummy.matrix);
    this.dummy.position.set(cx, 0.4, z + 0.25);
    this.dummy.updateMatrix();
    this.archInnerInstancedMesh.setMatrixAt(item.instanceIdx, this.dummy.matrix);
  }
  parkEmitterInstance(idx) {
    this.dummy.position.set(0, POOL_PARK_Y, 0);
    this.dummy.rotation.set(0, 0, 0);
    this.dummy.scale.set(0, 0, 0);
    this.dummy.updateMatrix();
    this.emitterBodyInstancedMesh.setMatrixAt(idx, this.dummy.matrix);
    this.emitterLensInstancedMesh.setMatrixAt(idx, this.dummy.matrix);
  }
  syncEmitterInstance(item, visible) {
    if (!visible) {
      this.parkEmitterInstance(item.instanceIdx);
      return;
    }
    const x = item.group.position.x + this.sampleCurveOffset(item.group.position.z);
    const z = item.group.position.z;
    this.dummy.rotation.set(0, 0, this.splineTiltZ);
    this.dummy.scale.set(1, 1, 1);
    this.dummy.position.set(x, 1.2, z);
    this.dummy.updateMatrix();
    this.emitterBodyInstancedMesh.setMatrixAt(item.instanceIdx, this.dummy.matrix);
    this.dummy.position.set(x - item.side * 0.42, 1.25, z);
    this.dummy.updateMatrix();
    this.emitterLensInstancedMesh.setMatrixAt(item.instanceIdx, this.dummy.matrix);
  }
  activateInitialLayout() {
    this.releaseAllActive();
    for (let i = 0; i < 8; i++) {
      const sec = this.roadSectionPool.acquire();
      sec.group.position.set(0, 0, 12 - i * 18);
      this.activeRoadSections.push(sec);
      this.syncRoadInstance(sec, true);
    }
    for (let i = 0; i < 6; i++) {
      const arch = this.overheadArchPool.acquire();
      arch.group.position.set(0, 0, 6 - i * 24);
      this.activeArches.push(arch);
      this.syncArchInstance(arch, true);
    }
    for (let i = 0; i < 10; i++) {
      const em = this.hazardEmitterPool.acquire();
      const row = Math.floor(i / 2);
      em.group.position.set(em.side * 13.9, 0, 4 - row * 28);
      this.activeEmitters.push(em);
      this.syncEmitterInstance(em, true);
    }
    this.markAllDirty();
  }
  markAllDirty() {
    this.roadCurbInstancedMesh.instanceMatrix.needsUpdate = true;
    this.roadRibInstancedMesh.instanceMatrix.needsUpdate = true;
    this.archOuterInstancedMesh.instanceMatrix.needsUpdate = true;
    this.archInnerInstancedMesh.instanceMatrix.needsUpdate = true;
    this.emitterBodyInstancedMesh.instanceMatrix.needsUpdate = true;
    this.emitterLensInstancedMesh.instanceMatrix.needsUpdate = true;
  }
  releaseAllActive() {
    for (const s of this.activeRoadSections) this.roadSectionPool.release(s);
    this.activeRoadSections.length = 0;
    for (const a of this.activeArches) this.overheadArchPool.release(a);
    this.activeArches.length = 0;
    for (const e of this.activeEmitters) this.hazardEmitterPool.release(e);
    this.activeEmitters.length = 0;
  }
  syncSpireMatrices() {
    for (let i = 0; i < this.spireSlots.length; i++) {
      const s = this.spireSlots[i];
      if (!s.active) {
        this.dummy.position.set(0, POOL_PARK_Y, 0);
        this.dummy.scale.set(0, 0, 0);
      } else {
        this.dummy.position.set(s.x, s.y, s.z);
        this.dummy.scale.set(s.sx, s.sy, s.sz);
      }
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.updateMatrix();
      this.skylineSpireInstancedMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.skylineSpireInstancedMesh.instanceMatrix.needsUpdate = true;
  }
  syncDividerMatrices() {
    for (let i = 0; i < this.dividerSlots.length; i++) {
      const d = this.dividerSlots[i];
      if (!d.active) {
        this.dummy.position.set(0, POOL_PARK_Y, 0);
        this.dummy.scale.set(0, 0, 0);
      } else {
        this.dummy.position.set(d.x + this.sampleCurveOffset(d.z), d.y, d.z);
        this.dummy.scale.set(1, 1, 1);
      }
      this.dummy.rotation.set(0, 0, this.splineTiltZ);
      this.dummy.updateMatrix();
      this.laneDividerInstancedMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.laneDividerInstancedMesh.instanceMatrix.needsUpdate = true;
  }
  update(dt, scrollSpeed, cameraZ, frustum) {
    const cullZ = cameraZ + 4;
    const roadSpan = this.activeRoadSections.length * 18;
    for (let i = 0; i < this.activeRoadSections.length; i++) {
      const sec = this.activeRoadSections[i];
      if (!sec.active || sec.physicsSuspended) continue;
      sec.group.position.z += scrollSpeed * dt;
      if (sec.group.position.z > cullZ) {
        const nextZ = sec.group.position.z - roadSpan;
        this.roadSectionPool.release(sec);
        const fresh = this.roadSectionPool.acquire();
        fresh.group.position.set(0, 0, nextZ);
        this.activeRoadSections[i] = fresh;
        this.syncRoadInstance(fresh, true);
      } else {
        let inFov = true;
        if (frustum) {
          this.testSphere.center.set(0, 0.5, sec.group.position.z);
          this.testSphere.radius = 20;
          inFov = frustum.intersectsSphere(this.testSphere);
        }
        sec.sfxEnabled = inFov;
        this.syncRoadInstance(sec, inFov);
      }
    }
    const archSpan = this.activeArches.length * 24;
    for (let i = 0; i < this.activeArches.length; i++) {
      const arch = this.activeArches[i];
      if (!arch.active || arch.physicsSuspended) continue;
      arch.group.position.z += scrollSpeed * dt;
      if (arch.group.position.z > cullZ) {
        const nextZ = arch.group.position.z - archSpan;
        this.overheadArchPool.release(arch);
        const fresh = this.overheadArchPool.acquire();
        fresh.group.position.set(0, 0, nextZ);
        this.activeArches[i] = fresh;
        this.syncArchInstance(fresh, true);
      } else {
        let inFov = true;
        if (frustum) {
          this.testSphere.center.set(0, 6, arch.group.position.z);
          this.testSphere.radius = 18;
          inFov = frustum.intersectsSphere(this.testSphere);
        }
        arch.sfxEnabled = inFov;
        this.syncArchInstance(arch, inFov);
      }
    }
    const emitterSpan = Math.max(1, Math.floor(this.activeEmitters.length / 2)) * 28;
    for (let i = 0; i < this.activeEmitters.length; i++) {
      const em = this.activeEmitters[i];
      if (!em.active || em.physicsSuspended) continue;
      em.group.position.z += scrollSpeed * dt;
      if (em.group.position.z > cullZ) {
        const nextZ = em.group.position.z - emitterSpan;
        this.hazardEmitterPool.release(em);
        const fresh = this.hazardEmitterPool.acquire();
        fresh.group.position.set(fresh.side * 13.9, 0, nextZ);
        this.activeEmitters[i] = fresh;
        this.syncEmitterInstance(fresh, true);
      } else {
        let inFov = true;
        if (frustum) {
          this.testSphere.center.set(em.group.position.x, 1.5, em.group.position.z);
          this.testSphere.radius = 6;
          inFov = frustum.intersectsSphere(this.testSphere);
        }
        em.sfxEnabled = inFov;
        this.syncEmitterInstance(em, inFov);
      }
    }
    this.markAllDirty();
    const spireSpan = this.spireSlots.length / 2 * 10.5;
    for (let i = 0; i < this.spireSlots.length; i++) {
      const s = this.spireSlots[i];
      s.z += scrollSpeed * 0.45 * dt;
      if (s.z > cullZ + 6) {
        s.z -= spireSpan;
      }
    }
    this.syncSpireMatrices();
    const dividerSpan = this.dividerSlots.length / 2 * 7.5;
    for (let i = 0; i < this.dividerSlots.length; i++) {
      const d = this.dividerSlots[i];
      d.z += scrollSpeed * dt;
      if (d.z > cullZ) {
        d.z -= dividerSpan;
      }
    }
    this.syncDividerMatrices();
  }
  getStats() {
    const a = this.roadSectionPool.getStats();
    const b = this.overheadArchPool.getStats();
    const c = this.hazardEmitterPool.getStats();
    return {
      total: a.total + b.total + c.total,
      active: a.active + b.active + c.active,
      parked: a.parked + b.parked + c.parked,
      parkedAtYMinus10000: a.parkedAtYMinus10000 + b.parkedAtYMinus10000 + c.parkedAtYMinus10000
    };
  }
};

// pools/index.ts
init_hologramPool();

// pools/vfxAndUnitsPool.ts
import * as THREE10 from "three";

// src/proceduralCharacters.ts
import * as THREE9 from "three";
var obsidianArmorMat = new THREE9.MeshStandardMaterial({
  color: 1581104,
  metalness: 0.85,
  roughness: 0.28,
  emissive: 462104,
  emissiveIntensity: 0.28
});
var gunmetalMat = new THREE9.MeshStandardMaterial({
  color: 2371136,
  metalness: 0.86,
  roughness: 0.32
});
var treadMat = new THREE9.MeshStandardMaterial({
  color: 1053724,
  metalness: 0.72,
  roughness: 0.55
});
var cyanTrimHdr = new THREE9.MeshBasicMaterial({
  color: new THREE9.Color(61695).multiplyScalar(1.55),
  toneMapped: false
});
var emeraldTrimHdr = new THREE9.MeshBasicMaterial({
  color: new THREE9.Color(65450).multiplyScalar(1.55),
  toneMapped: false
});
var solarAmberHdr = new THREE9.MeshBasicMaterial({
  color: new THREE9.Color(16755200).multiplyScalar(1.6),
  toneMapped: false
});
var iceRimHdr = new THREE9.MeshBasicMaterial({
  color: new THREE9.Color(7531263).multiplyScalar(1.4),
  toneMapped: false
});
var magentaBeamHdr = new THREE9.MeshBasicMaterial({
  color: new THREE9.Color(16719482).multiplyScalar(1.8),
  toneMapped: false,
  transparent: true,
  opacity: 0.9,
  blending: THREE9.AdditiveBlending,
  depthWrite: false
});
function buildRailStriderSkimmer(side) {
  const group = new THREE9.Group();
  const hullGeo = new THREE9.ConeGeometry(0.92, 2.7, 5);
  hullGeo.rotateX(Math.PI / 2);
  const hull = new THREE9.Mesh(hullGeo, obsidianArmorMat);
  hull.add(new THREE9.LineSegments(new THREE9.EdgesGeometry(hullGeo), new THREE9.LineBasicMaterial({ color: 61695, transparent: true, opacity: 0.72 })));
  group.add(hull);
  const tail = new THREE9.Mesh(new THREE9.BoxGeometry(1.12, 0.56, 1), gunmetalMat);
  tail.position.set(0, 0.08, -1.05);
  const tailTrim = new THREE9.Mesh(new THREE9.BoxGeometry(1.16, 0.07, 0.7), cyanTrimHdr);
  tailTrim.position.set(0, 0.29, 0);
  tail.add(tailTrim);
  group.add(tail);
  const barrel = new THREE9.Mesh(new THREE9.CylinderGeometry(0.17, 0.23, 1.3, 6).rotateX(Math.PI / 2), gunmetalMat);
  barrel.position.set(0, -0.04, 1.3);
  const barrelGlow = new THREE9.Mesh(new THREE9.BoxGeometry(0.08, 0.13, 1), magentaBeamHdr);
  barrelGlow.position.set(0, 0.04, 0.05);
  barrel.add(barrelGlow);
  group.add(barrel);
  const legs = [];
  const legPositions = [
    [-0.72, -0.08, 0.52],
    [0.72, -0.08, 0.52],
    [-0.78, -0.08, -0.62],
    [0.78, -0.08, -0.62]
  ];
  for (const [lx, ly, lz] of legPositions) {
    const legPivot = new THREE9.Group();
    legPivot.position.set(lx, ly, lz);
    const s = Math.sign(lx);
    const upper = new THREE9.Mesh(new THREE9.BoxGeometry(0.82, 0.14, 0.17), gunmetalMat);
    upper.position.set(s * 0.4, 0.1, 0);
    upper.rotation.z = s * 0.35;
    const blade = new THREE9.Mesh(new THREE9.ConeGeometry(0.13, 1.15, 4), obsidianArmorMat);
    blade.position.set(s * 0.8, -0.42, 0);
    blade.rotation.z = s * -0.25;
    const trim = new THREE9.Mesh(new THREE9.BoxGeometry(0.55, 0.05, 0.05), cyanTrimHdr);
    trim.position.set(s * 0.38, 0.18, 0.08);
    legPivot.add(upper, blade, trim);
    group.add(legPivot);
    legs.push(legPivot);
  }
  const beamGeo = new THREE9.CylinderGeometry(0.13, 0.17, 13.5, 8);
  beamGeo.rotateZ(Math.PI / 2);
  const beamMesh = new THREE9.Mesh(beamGeo, magentaBeamHdr.clone());
  beamMesh.position.set(-side * 6.8, 0.1, 2);
  beamMesh.rotation.y = side * 0.3;
  beamMesh.visible = false;
  group.add(beamMesh);
  group.rotation.z = side * THREE9.MathUtils.degToRad(70);
  return {
    group,
    side,
    legs,
    beamMesh,
    hp: 6,
    maxHp: 6,
    z: -48,
    fireTimer: 1.35,
    beamActiveTimer: 0
  };
}
function buildObsidianTwinValkyriesBoss() {
  const root = new THREE9.Group();
  const buildValkyrie = (side) => {
    const g = new THREE9.Group();
    const fuseGeo = new THREE9.ConeGeometry(1.25, 4.8, 5);
    fuseGeo.rotateX(Math.PI / 2);
    const fuse = new THREE9.Mesh(fuseGeo, obsidianArmorMat);
    fuse.scale.set(1.15, 0.56, 1);
    fuse.add(new THREE9.LineSegments(new THREE9.EdgesGeometry(fuseGeo), new THREE9.LineBasicMaterial({ color: 7531263, transparent: true, opacity: 0.65 })));
    g.add(fuse);
    for (const wSide of [-1, 1]) {
      const wing = new THREE9.Mesh(new THREE9.BoxGeometry(2.4, 0.15, 1.7), gunmetalMat);
      wing.position.set(wSide * 1.8, 0, -0.32);
      wing.rotation.y = wSide * -0.32;
      wing.rotation.z = wSide * -0.06;
      const trim = new THREE9.Mesh(new THREE9.BoxGeometry(2.35, 0.05, 0.08), iceRimHdr);
      trim.position.set(0, 0.08, 0.8);
      wing.add(trim);
      g.add(wing);
      const fin = new THREE9.Mesh(new THREE9.BoxGeometry(0.11, 1.25, 1), obsidianArmorMat);
      fin.position.set(wSide * 0.88, 0.66, -1.5);
      fin.rotation.z = wSide * -0.36;
      const finTip = new THREE9.Mesh(new THREE9.BoxGeometry(0.13, 0.22, 0.16), iceRimHdr);
      finTip.position.set(0, 0.58, 0);
      fin.add(finTip);
      g.add(fin);
      const intake = new THREE9.Mesh(new THREE9.BoxGeometry(0.5, 0.24, 0.6), solarAmberHdr);
      intake.position.set(wSide * 0.66, 0.38, -0.32);
      g.add(intake);
    }
    const emitter = new THREE9.Mesh(new THREE9.CylinderGeometry(0.17, 0.22, 1.55, 6).rotateX(Math.PI / 2), gunmetalMat);
    emitter.position.set(-side * 2.8, -0.08, 0.72);
    const tipGlow = new THREE9.Mesh(new THREE9.OctahedronGeometry(0.3, 0), magentaBeamHdr);
    tipGlow.position.set(0, 0, 0.78);
    emitter.add(tipGlow);
    g.add(emitter);
    return g;
  };
  const leftShip = buildValkyrie(-1);
  const rightShip = buildValkyrie(1);
  leftShip.position.set(-6, 3.3, 0);
  rightShip.position.set(6, 3.3, 0);
  root.add(leftShip, rightShip);
  const tetherGeo = new THREE9.CylinderGeometry(0.2, 0.2, 1, 8);
  tetherGeo.rotateZ(Math.PI / 2);
  const tetherMesh = new THREE9.Mesh(tetherGeo, magentaBeamHdr.clone());
  const core = new THREE9.Mesh(
    new THREE9.CylinderGeometry(0.08, 0.08, 1, 6).rotateZ(Math.PI / 2),
    new THREE9.MeshBasicMaterial({ color: new THREE9.Color(16777215).multiplyScalar(2), toneMapped: false })
  );
  tetherMesh.add(core);
  root.add(tetherMesh);
  return { root, leftShip, rightShip, tetherMesh };
}
function buildAegis04GroundTank() {
  const group = new THREE9.Group();
  for (const side of [-1, 1]) {
    const tread = new THREE9.Mesh(new THREE9.BoxGeometry(0.78, 0.76, 4.4), treadMat);
    tread.position.set(side * 1.52, 0.4, 0);
    group.add(tread);
    const fender = new THREE9.Mesh(new THREE9.BoxGeometry(0.88, 0.72, 4.55), gunmetalMat);
    fender.position.set(side * 1.58, 0.92, 0);
    const rimFront = new THREE9.Mesh(new THREE9.BoxGeometry(0.12, 0.54, 0.14), emeraldTrimHdr);
    rimFront.position.set(side * 0.42, -0.02, 2.24);
    const rimSide = new THREE9.Mesh(new THREE9.BoxGeometry(0.08, 0.08, 3.6), emeraldTrimHdr);
    rimSide.position.set(side * 0.45, 0.24, 0);
    fender.add(rimFront, rimSide);
    group.add(fender);
  }
  const hull = new THREE9.Mesh(new THREE9.BoxGeometry(2.55, 0.88, 4.2), obsidianArmorMat);
  hull.position.set(0, 0.95, 0);
  const glacis = new THREE9.Mesh(new THREE9.BoxGeometry(2.4, 0.42, 1.55), gunmetalMat);
  glacis.position.set(0, 1.12, 1.85);
  glacis.rotation.x = 0.34;
  for (const side of [-1, 1]) {
    const hullStripe = new THREE9.Mesh(new THREE9.BoxGeometry(0.09, 0.08, 1.25), emeraldTrimHdr);
    hullStripe.position.set(side * 0.92, 1.42, 1.3);
    group.add(hullStripe);
  }
  group.add(hull, glacis);
  const turretPivot = new THREE9.Group();
  turretPivot.position.set(0, 1.55, -0.15);
  const turretGeo = new THREE9.CylinderGeometry(1.15, 1.48, 0.85, 6);
  const turretBody = new THREE9.Mesh(turretGeo, gunmetalMat);
  turretBody.position.y = 0.32;
  turretBody.add(new THREE9.LineSegments(new THREE9.EdgesGeometry(turretGeo), new THREE9.LineBasicMaterial({ color: 65450, transparent: true, opacity: 0.55 })));
  turretPivot.add(turretBody);
  const mainBarrel = new THREE9.Mesh(new THREE9.CylinderGeometry(0.18, 0.24, 3.1, 8).rotateX(Math.PI / 2), obsidianArmorMat);
  mainBarrel.position.set(0, 0.36, 2.2);
  const muzzleBrake = new THREE9.Mesh(new THREE9.BoxGeometry(0.42, 0.38, 0.55), gunmetalMat);
  muzzleBrake.position.set(0, 0.36, 3.65);
  turretPivot.add(mainBarrel, muzzleBrake);
  for (const side of [-1, 1]) {
    const emitter = new THREE9.Mesh(new THREE9.BoxGeometry(0.24, 0.24, 1.45), gunmetalMat);
    emitter.position.set(side * 0.65, 0.36, 1.55);
    const glow = new THREE9.Mesh(new THREE9.BoxGeometry(0.12, 0.12, 1.2), emeraldTrimHdr);
    glow.position.set(0, 0, 0.14);
    emitter.add(glow);
    turretPivot.add(emitter);
  }
  const floatingHexPlates = [];
  const hexGeo = new THREE9.CylinderGeometry(0.5, 0.5, 0.12, 6);
  hexGeo.rotateX(Math.PI / 2);
  const plateOffsets = [
    [-1.45, 1.22, -0.4],
    [-0.85, 1.65, -0.78],
    [0, 1.8, -0.95],
    [0.85, 1.65, -0.78],
    [1.45, 1.22, -0.4],
    [0, 1.3, -1.2]
  ];
  for (const [px, py, pz] of plateOffsets) {
    const plate = new THREE9.Mesh(hexGeo, obsidianArmorMat);
    plate.position.set(px, py, pz);
    plate.rotation.y = -px * 0.28;
    plate.rotation.x = -0.25;
    plate.add(new THREE9.LineSegments(new THREE9.EdgesGeometry(hexGeo), new THREE9.LineBasicMaterial({ color: 65450 })));
    turretPivot.add(plate);
    floatingHexPlates.push(plate);
  }
  const shieldArcMesh = new THREE9.Mesh(
    new THREE9.RingGeometry(1.9, 2.35, 6, 1, -Math.PI * 0.38, Math.PI * 0.76),
    new THREE9.MeshBasicMaterial({
      color: new THREE9.Color(65450).multiplyScalar(1.35),
      toneMapped: false,
      transparent: true,
      opacity: 0.45,
      side: THREE9.DoubleSide,
      blending: THREE9.AdditiveBlending,
      depthWrite: false
    })
  );
  shieldArcMesh.position.set(0, 0.45, 2.35);
  turretPivot.add(shieldArcMesh);
  group.add(turretPivot);
  return {
    group,
    turretPivot,
    floatingHexPlates,
    shieldArcMesh,
    hp: 9,
    maxHp: 9,
    shieldCharges: 3,
    // 3/3 Shield capacity
    targetZ: -17.5,
    laneX: 0,
    lateralDir: 1,
    fireTimer: 1.7,
    age: 0
  };
}
function buildHelios09ArtilleryPiece() {
  const group = new THREE9.Group();
  const baseLower = new THREE9.Mesh(new THREE9.CylinderGeometry(1.85, 2.15, 0.48, 10), gunmetalMat);
  baseLower.position.y = 0.26;
  const baseUpper = new THREE9.Mesh(new THREE9.CylinderGeometry(1.32, 1.65, 0.42, 8), obsidianArmorMat);
  baseUpper.position.y = 0.68;
  group.add(baseLower, baseUpper);
  for (let i = 0; i < 6; i++) {
    const ang = i / 6 * Math.PI * 2;
    const clamp = new THREE9.Mesh(new THREE9.BoxGeometry(0.38, 0.44, 0.52), obsidianArmorMat);
    clamp.position.set(Math.cos(ang) * 1.92, 0.24, Math.sin(ang) * 1.92);
    clamp.rotation.y = -ang;
    group.add(clamp);
  }
  const turretPivot = new THREE9.Group();
  turretPivot.position.set(0, 1.05, 0);
  for (const side of [-1, 1]) {
    const strut = new THREE9.Mesh(new THREE9.BoxGeometry(0.28, 1.15, 0.9), gunmetalMat);
    strut.position.set(side * 0.68, 0.55, -0.1);
    strut.rotation.x = 0.25;
    turretPivot.add(strut);
  }
  const housing = new THREE9.Mesh(new THREE9.BoxGeometry(1.55, 1.15, 2.3), obsidianArmorMat);
  housing.position.set(0, 1.28, -0.35);
  turretPivot.add(housing);
  for (const side of [-1, 1]) {
    const sideVent = new THREE9.Mesh(new THREE9.BoxGeometry(0.08, 0.52, 0.85), cyanTrimHdr);
    sideVent.position.set(side * 0.8, 1.28, -0.15);
    const rearVent = new THREE9.Mesh(new THREE9.BoxGeometry(0.08, 0.46, 0.72), cyanTrimHdr);
    rearVent.position.set(side * 0.72, 1.22, -1.25);
    const amberCheek = new THREE9.Mesh(new THREE9.BoxGeometry(0.14, 0.62, 0.14), solarAmberHdr);
    amberCheek.position.set(side * 0.82, 1.32, 0.76);
    turretPivot.add(sideVent, rearVent, amberCheek);
  }
  const topVent = new THREE9.Mesh(new THREE9.BoxGeometry(0.62, 0.1, 0.75), cyanTrimHdr);
  topVent.position.set(0, 1.88, -0.55);
  turretPivot.add(topVent);
  const twinBarrels = new THREE9.Group();
  twinBarrels.position.set(0, 1.38, 0.75);
  const chargeGlowMat = solarAmberHdr.clone();
  for (const yOff of [-0.3, 0.3]) {
    const barrel = new THREE9.Mesh(new THREE9.BoxGeometry(0.32, 0.26, 3.2), gunmetalMat);
    barrel.position.set(0, yOff, 1.55);
    const amberStrip = new THREE9.Mesh(new THREE9.BoxGeometry(0.36, 0.08, 2.2), chargeGlowMat);
    amberStrip.position.set(0, yOff, 1.85);
    const cyanCoil = new THREE9.Mesh(new THREE9.CylinderGeometry(0.18, 0.18, 0.58, 8).rotateX(Math.PI / 2), cyanTrimHdr);
    cyanCoil.position.set(0, yOff, 0.52);
    twinBarrels.add(barrel, amberStrip, cyanCoil);
  }
  turretPivot.add(twinBarrels);
  group.add(turretPivot);
  return {
    group,
    turretPivot,
    twinBarrels,
    chargeGlowMat,
    hp: 2,
    // Fragile 2 Hull segments (glass cannon!)
    maxHp: 2,
    z: -32,
    x: 0,
    chargeTimer: 1.5,
    // +40% faster charge rate -> fires twin-beam overdrive bursts!
    recoil: 0,
    age: 0
  };
}

// pools/vfxAndUnitsPool.ts
init_meshMerge();
init_poolCore();
var SPARK_POOL_CAPACITY = 144;
var HEX_SHARD_CAPACITY = 96;
var BOLT_INSTANCE_CAPACITY = 256;
var ENEMY_BOLT_INSTANCE_CAPACITY = 64;
var SHOCK_POOL_CAPACITY = 12;
var HEX_RING_POOL_CAPACITY = 24;
var DODGE_GHOST_CAPACITY = 10;
var RAIL_BEAM_CAPACITY = 4;
var VENT_CONE_CAPACITY = 3;
var HEX_BREACH_CAPACITY = 6;
var RIBBON_SEGMENTS = 30;
var RIBBON_HALF_WIDTH = 0.44;
var VfxPool = class {
  sparkMesh;
  sparkSlots = [];
  sparkCursor = 0;
  sparkActiveCount = 0;
  // Prompt c: Hexagonal Visual-Effect Explosion Shards (batched THREE.InstancedMesh -> 1 draw call!)
  hexShardMesh;
  hexShardSlots = [];
  hexShardCursor = 0;
  hexShardActiveCount = 0;
  // Batched THREE.InstancedMesh for Player (core + glowing plasma halo) & Enemy Projectile Bolts
  boltInstancedMesh;
  boltHaloInstancedMesh;
  boltInstancePrevCount = 0;
  enemyBoltInstancedMesh;
  enemyBoltRingInstancedMesh;
  enemyBoltInstancePrevCount = 0;
  shockSlots = [];
  hexRingSlots = [];
  dodgeGhostSlots = [];
  railBeamSlots = [];
  ventConeSlots = [];
  hexBreachSlots = [];
  // Prompt a: Twin Glowing Cyan Ion-Ribbon Trails (modeled from FLUX.2 plasma_drift_ion_ribbon_trails_0.png)
  // with subtle ~2px neon-white electricity arcs (never blowing out the rich cyan ribbon!)
  ribbonMeshes = [];
  ribbonPositions = [];
  ribbonCenters = [];
  ribbonArcLines = [];
  ribbonArcPositions = [];
  ribbonMat;
  ribbonArcMat;
  ribbonFade = 0;
  ribbonSeeded = false;
  ribbonElapsed = 0;
  sharedSparkGeo;
  sharedSparkMat;
  sharedShockGeo;
  sharedHexRingGeo;
  sharedDodgeGeo;
  sharedRailCoreGeo;
  sharedRailHaloGeo;
  sharedRailCoreMat;
  sharedRailHaloMat;
  sharedVentConeGeo;
  // Scratch math objects (zero per-frame GC allocations)
  dummyObj = new THREE10.Object3D();
  tmpColor = new THREE10.Color();
  tmpUp = new THREE10.Vector3(0, 1, 0);
  tmpMid = new THREE10.Vector3();
  constructor(scene) {
    this.sharedSparkGeo = new THREE10.OctahedronGeometry(0.26, 0);
    this.sharedSparkMat = new THREE10.MeshBasicMaterial({
      color: 16777215,
      transparent: true,
      opacity: 0.92,
      blending: THREE10.AdditiveBlending,
      depthWrite: false
    });
    this.sparkMesh = new THREE10.InstancedMesh(this.sharedSparkGeo, this.sharedSparkMat, SPARK_POOL_CAPACITY);
    this.sparkMesh.frustumCulled = false;
    this.sparkMesh.instanceMatrix.setUsage(THREE10.DynamicDrawUsage);
    this.dummyObj.position.set(0, POOL_PARK_Y, 0);
    this.dummyObj.scale.set(0, 0, 0);
    this.dummyObj.updateMatrix();
    for (let i = 0; i < SPARK_POOL_CAPACITY; i++) {
      this.sparkMesh.setMatrixAt(i, this.dummyObj.matrix);
      this.sparkMesh.setColorAt(i, this.tmpColor.setHex(62975));
      this.sparkSlots.push({
        active: false,
        pos: new THREE10.Vector3(0, POOL_PARK_Y, 0),
        vel: new THREE10.Vector3(),
        life: 0,
        maxLife: 0.3,
        scaleStart: 0.75,
        scaleEnd: 0.05
      });
    }
    this.sparkMesh.instanceMatrix.needsUpdate = true;
    if (this.sparkMesh.instanceColor) this.sparkMesh.instanceColor.needsUpdate = true;
    this.sparkMesh.visible = false;
    scene.add(this.sparkMesh);
    const hexShardGeo = new THREE10.CylinderGeometry(0.32, 0.32, 0.08, 6);
    const hexShardMat = new THREE10.MeshBasicMaterial({
      color: 16777215,
      transparent: true,
      opacity: 0.9,
      blending: THREE10.AdditiveBlending,
      depthWrite: false
    });
    this.hexShardMesh = new THREE10.InstancedMesh(hexShardGeo, hexShardMat, HEX_SHARD_CAPACITY);
    this.hexShardMesh.frustumCulled = false;
    this.hexShardMesh.instanceMatrix.setUsage(THREE10.DynamicDrawUsage);
    for (let i = 0; i < HEX_SHARD_CAPACITY; i++) {
      this.hexShardMesh.setMatrixAt(i, this.dummyObj.matrix);
      this.hexShardMesh.setColorAt(i, this.tmpColor.setHex(62975));
      this.hexShardSlots.push({
        active: false,
        pos: new THREE10.Vector3(0, POOL_PARK_Y, 0),
        vel: new THREE10.Vector3(),
        rot: new THREE10.Euler(),
        rotVel: new THREE10.Vector3(),
        life: 0,
        maxLife: 0.55,
        scale: 1
      });
    }
    this.hexShardMesh.instanceMatrix.needsUpdate = true;
    if (this.hexShardMesh.instanceColor) this.hexShardMesh.instanceColor.needsUpdate = true;
    this.hexShardMesh.visible = false;
    scene.add(this.hexShardMesh);
    const instBoltGeo = new THREE10.BoxGeometry(0.11, 0.09, 1.55);
    const instBoltMat = new THREE10.MeshBasicMaterial({
      color: new THREE10.Color(16777215).multiplyScalar(1.12),
      toneMapped: false
    });
    this.boltInstancedMesh = new THREE10.InstancedMesh(instBoltGeo, instBoltMat, BOLT_INSTANCE_CAPACITY);
    this.boltInstancedMesh.frustumCulled = false;
    this.boltInstancedMesh.instanceMatrix.setUsage(THREE10.DynamicDrawUsage);
    const haloBoltGeo = new THREE10.BoxGeometry(0.24, 0.2, 1.95);
    const haloBoltMat = new THREE10.MeshBasicMaterial({
      color: 16777215,
      toneMapped: false,
      transparent: true,
      opacity: 0.36,
      blending: THREE10.AdditiveBlending,
      depthWrite: false
    });
    this.boltHaloInstancedMesh = new THREE10.InstancedMesh(haloBoltGeo, haloBoltMat, BOLT_INSTANCE_CAPACITY);
    this.boltHaloInstancedMesh.frustumCulled = false;
    this.boltHaloInstancedMesh.instanceMatrix.setUsage(THREE10.DynamicDrawUsage);
    for (let i = 0; i < BOLT_INSTANCE_CAPACITY; i++) {
      this.boltInstancedMesh.setMatrixAt(i, this.dummyObj.matrix);
      this.boltInstancedMesh.setColorAt(i, this.tmpColor.setHex(15269887));
      this.boltHaloInstancedMesh.setMatrixAt(i, this.dummyObj.matrix);
      this.boltHaloInstancedMesh.setColorAt(i, this.tmpColor.setHex(62975));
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
    const eBoltGeo = new THREE10.ConeGeometry(0.28, 1.18, 4).rotateX(Math.PI / 2);
    const eBoltMat = new THREE10.MeshBasicMaterial({ color: 16719482, toneMapped: false });
    this.enemyBoltInstancedMesh = new THREE10.InstancedMesh(eBoltGeo, eBoltMat, ENEMY_BOLT_INSTANCE_CAPACITY);
    this.enemyBoltInstancedMesh.frustumCulled = false;
    this.enemyBoltInstancedMesh.instanceMatrix.setUsage(THREE10.DynamicDrawUsage);
    const eRingGeo = new THREE10.RingGeometry(0.42, 0.54, 4);
    const eRingMat = new THREE10.MeshBasicMaterial({ color: 16762916, side: THREE10.DoubleSide });
    this.enemyBoltRingInstancedMesh = new THREE10.InstancedMesh(eRingGeo, eRingMat, ENEMY_BOLT_INSTANCE_CAPACITY);
    this.enemyBoltRingInstancedMesh.frustumCulled = false;
    this.enemyBoltRingInstancedMesh.instanceMatrix.setUsage(THREE10.DynamicDrawUsage);
    for (let i = 0; i < ENEMY_BOLT_INSTANCE_CAPACITY; i++) {
      this.enemyBoltInstancedMesh.setMatrixAt(i, this.dummyObj.matrix);
      this.enemyBoltRingInstancedMesh.setMatrixAt(i, this.dummyObj.matrix);
    }
    this.enemyBoltInstancedMesh.instanceMatrix.needsUpdate = true;
    this.enemyBoltRingInstancedMesh.instanceMatrix.needsUpdate = true;
    this.enemyBoltInstancedMesh.visible = false;
    this.enemyBoltRingInstancedMesh.visible = false;
    scene.add(this.enemyBoltInstancedMesh, this.enemyBoltRingInstancedMesh);
    this.sharedShockGeo = new THREE10.SphereGeometry(1, 14, 10);
    for (let i = 0; i < SHOCK_POOL_CAPACITY; i++) {
      const mat = new THREE10.MeshBasicMaterial({
        color: 16752128,
        transparent: true,
        opacity: 0.85,
        wireframe: i % 3 === 0
      });
      const mesh = new THREE10.Mesh(this.sharedShockGeo, mat);
      mesh.position.set(0, POOL_PARK_Y, 0);
      mesh.visible = false;
      scene.add(mesh);
      this.shockSlots.push({
        active: false,
        mesh,
        mat,
        vel: new THREE10.Vector3(0, 0.6, 0),
        life: 0,
        maxLife: 0.36,
        scaleStart: 0.35,
        scaleEnd: 2.6
      });
    }
    this.sharedHexRingGeo = new THREE10.RingGeometry(0.65, 1, 6);
    for (let i = 0; i < HEX_RING_POOL_CAPACITY; i++) {
      const mat = new THREE10.MeshBasicMaterial({
        color: 61695,
        transparent: true,
        opacity: 0.85,
        side: THREE10.DoubleSide,
        blending: THREE10.AdditiveBlending,
        depthWrite: false
      });
      const mesh = new THREE10.Mesh(this.sharedHexRingGeo, mat);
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
        scaleEnd: 3.1
      });
    }
    this.sharedDodgeGeo = new THREE10.OctahedronGeometry(0.85, 0);
    for (let i = 0; i < DODGE_GHOST_CAPACITY; i++) {
      const mat = new THREE10.MeshBasicMaterial({
        color: 62975,
        wireframe: true,
        transparent: true,
        opacity: 0.6
      });
      const mesh = new THREE10.Mesh(this.sharedDodgeGeo, mat);
      mesh.position.set(0, POOL_PARK_Y, 0);
      mesh.visible = false;
      scene.add(mesh);
      this.dodgeGhostSlots.push({
        active: false,
        mesh,
        mat,
        life: 0,
        maxLife: 0.24
      });
    }
    const beamLen = 115;
    this.sharedRailCoreGeo = new THREE10.CylinderGeometry(0.32, 0.32, beamLen, 10);
    this.sharedRailHaloGeo = new THREE10.CylinderGeometry(0.92, 0.92, beamLen, 12);
    this.sharedRailCoreMat = new THREE10.MeshBasicMaterial({
      color: new THREE10.Color(15793919).multiplyScalar(2.35),
      toneMapped: false,
      transparent: true,
      opacity: 0.99
    });
    this.sharedRailHaloMat = new THREE10.MeshBasicMaterial({
      color: new THREE10.Color(62975).multiplyScalar(1.75),
      toneMapped: false,
      transparent: true,
      opacity: 0.62,
      blending: THREE10.AdditiveBlending,
      depthWrite: false
    });
    const shockRingGeo = new THREE10.TorusGeometry(1.15, 0.08, 6, 6);
    shockRingGeo.rotateX(Math.PI / 2);
    for (let i = 0; i < RAIL_BEAM_CAPACITY; i++) {
      const group = new THREE10.Group();
      const centerCore = new THREE10.Mesh(this.sharedRailCoreGeo, this.sharedRailCoreMat);
      const centerHalo = new THREE10.Mesh(this.sharedRailHaloGeo, this.sharedRailHaloMat);
      group.add(centerCore, centerHalo);
      for (const ry of [-44, -28, -12, 4, 20, 36]) {
        const ring = new THREE10.Mesh(shockRingGeo, this.sharedRailHaloMat);
        ring.position.y = ry;
        group.add(ring);
      }
      const sideCores = [];
      const sideHalos = [];
      for (const ox of [-1.15, 1.15]) {
        const sc = new THREE10.Mesh(this.sharedRailCoreGeo, this.sharedRailCoreMat);
        const sh = new THREE10.Mesh(this.sharedRailHaloGeo, this.sharedRailHaloMat);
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
        maxLife: 0.34
      });
    }
    this.sharedVentConeGeo = new THREE10.ConeGeometry(2.6, 8.5, 16, 1, true);
    this.sharedVentConeGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < VENT_CONE_CAPACITY; i++) {
      const mat = new THREE10.MeshBasicMaterial({
        color: 16757542,
        transparent: true,
        opacity: 0.65,
        side: THREE10.DoubleSide,
        blending: THREE10.AdditiveBlending,
        depthWrite: false
      });
      const mesh = new THREE10.Mesh(this.sharedVentConeGeo, mat);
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
        moveZ: -16
      });
    }
    this.ribbonMat = new THREE10.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE10.DoubleSide,
      blending: THREE10.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0 }
      },
      vertexShader: (
        /* glsl */
        `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `
      ),
      fragmentShader: (
        /* glsl */
        `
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
      `
      )
    });
    this.ribbonArcMat = new THREE10.LineBasicMaterial({
      color: 15399679,
      transparent: true,
      opacity: 0,
      blending: THREE10.AdditiveBlending,
      depthWrite: false
    });
    for (let r = 0; r < 2; r++) {
      const geo = new THREE10.BufferGeometry();
      const verts = new Float32Array(RIBBON_SEGMENTS * 2 * 3);
      const uvs = new Float32Array(RIBBON_SEGMENTS * 2 * 2);
      const indices = [];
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
      geo.setAttribute("position", new THREE10.BufferAttribute(verts, 3));
      geo.setAttribute("uv", new THREE10.BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      const mesh = new THREE10.Mesh(geo, this.ribbonMat);
      mesh.frustumCulled = false;
      mesh.visible = false;
      mesh.position.set(0, POOL_PARK_Y, 0);
      scene.add(mesh);
      const arcGeo = new THREE10.BufferGeometry();
      const arcVerts = new Float32Array(RIBBON_SEGMENTS * 3);
      arcGeo.setAttribute("position", new THREE10.BufferAttribute(arcVerts, 3));
      const arcLine = new THREE10.Line(arcGeo, this.ribbonArcMat);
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
    const breachOuterGeo = new THREE10.RingGeometry(1.85, 2.55, 6);
    const breachInnerGeo = new THREE10.CircleGeometry(1.85, 6);
    for (let i = 0; i < HEX_BREACH_CAPACITY; i++) {
      const group = new THREE10.Group();
      const outerMat = new THREE10.MeshBasicMaterial({
        color: new THREE10.Color(62975).multiplyScalar(1.8),
        toneMapped: false,
        transparent: true,
        opacity: 0.95,
        side: THREE10.DoubleSide,
        blending: THREE10.AdditiveBlending,
        depthWrite: false
      });
      const innerMat = new THREE10.MeshBasicMaterial({
        color: 334379,
        transparent: true,
        opacity: 0.65,
        side: THREE10.DoubleSide,
        depthWrite: false
      });
      const outerRing = new THREE10.Mesh(breachOuterGeo, outerMat);
      const innerCore = new THREE10.Mesh(breachInnerGeo, innerMat);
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
        followZSpeed: 0
      });
    }
  }
  spawnSpark(x, y, z, colorHex, life, speed) {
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
    s.vel.set(vx / len * mag, vy / len * mag, vz / len * mag);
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
  spawnBurst(x, y, z, colorHex, count, speed) {
    for (let i = 0; i < count; i++) {
      this.spawnSpark(x, y, z, colorHex, 0.28 + Math.random() * 0.25, speed);
    }
  }
  spawnExplosion(x, y, z, colorHex, radius) {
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
  spawnHexDisintegration(x, y, z, colorHex) {
    let spawned = 0;
    for (const r of this.hexRingSlots) {
      if (r.active) continue;
      r.active = true;
      r.life = 0.38;
      r.maxLife = 0.38;
      r.scaleStart = 0.4;
      r.scaleEnd = 3.1 + spawned * 0.8;
      r.mat.color.setHex(spawned === 0 ? colorHex : 61695);
      r.mat.opacity = 0.85;
      r.mesh.position.set(x, y, z);
      r.mesh.rotation.set(spawned * 0.7, spawned * 1.1, Math.random() * Math.PI);
      r.mesh.scale.setScalar(0.4);
      r.mesh.visible = true;
      spawned++;
      if (spawned >= 2) break;
    }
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
      const ang = k / 6 * Math.PI * 2 + Math.random() * 0.4;
      const spd = 6.5 + Math.random() * 7.5;
      sh.vel.set(Math.cos(ang) * spd, 2.5 + Math.random() * 5, Math.sin(ang) * spd);
      sh.rot.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
      sh.rotVel.set(5 + Math.random() * 6, 4 + Math.random() * 6, 5 + Math.random() * 6);
      sh.life = 0.52;
      sh.maxLife = 0.52;
      sh.scale = 0.85 + Math.random() * 0.55;
      this.tmpColor.setHex(k % 2 === 0 ? colorHex : 62975);
      this.hexShardMesh.setColorAt(idx, this.tmpColor);
      if (this.hexShardMesh.instanceColor) this.hexShardMesh.instanceColor.needsUpdate = true;
      this.hexShardActiveCount++;
      this.hexShardMesh.visible = true;
    }
  }
  syncInstancedBolts(bolts, spreadHexColor) {
    const count = Math.min(bolts.length, BOLT_INSTANCE_CAPACITY);
    for (let i = 0; i < count; i++) {
      const b = bolts[i];
      b.mesh.visible = false;
      this.dummyObj.position.copy(b.mesh.position);
      this.dummyObj.quaternion.copy(b.mesh.quaternion);
      if (b.isDeflectedLance) {
        this.dummyObj.scale.set(1.25, 1.25, 1.45);
        this.tmpColor.setHex(8978431);
      } else if (b.isSpread) {
        this.dummyObj.scale.set(0.92, 0.92, 0.95);
        this.tmpColor.setHex(spreadHexColor);
      } else {
        this.dummyObj.scale.set(0.95, 0.95, 0.92);
        this.tmpColor.setHex(59647);
      }
      this.dummyObj.updateMatrix();
      this.boltHaloInstancedMesh.setMatrixAt(i, this.dummyObj.matrix);
      this.boltHaloInstancedMesh.setColorAt(i, this.tmpColor);
      this.boltInstancedMesh.setMatrixAt(i, this.dummyObj.matrix);
      this.tmpColor.setHex(b.isSpread ? 16775382 : 15794175);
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
  syncInstancedEnemyBolts(bolts) {
    const count = Math.min(bolts.length, ENEMY_BOLT_INSTANCE_CAPACITY);
    for (let i = 0; i < count; i++) {
      const b = bolts[i];
      b.group.visible = false;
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
  spawnDodgeGhost(x, y, z) {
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
  spawnRailBeam(origin, end, dir, hasTriBeam) {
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
  spawnVentCone(x, y, z) {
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
  spawnHexBreachHole(x, y, z, followZSpeed = 0, orientVerticalLane = false) {
    let slot = this.hexBreachSlots.find((s) => !s.active);
    if (!slot) slot = this.hexBreachSlots[0];
    slot.active = true;
    slot.life = 2.8;
    slot.maxLife = 2.8;
    slot.followZSpeed = followZSpeed;
    slot.group.position.set(x, y, z);
    slot.group.rotation.set(0, orientVerticalLane ? Math.PI / 2 : 0, 0);
    slot.group.scale.setScalar(1);
    slot.outerMat.opacity = 0.95;
    slot.innerMat.opacity = 0.65;
    slot.group.visible = true;
    this.spawnBurst(x, y, z, 62975, 14, 14);
    this.spawnBurst(x, y, z, 16777215, 6, 11);
  }
  spawnGrazeFlash(x, y, z) {
    this.spawnBurst(x, y, z, 62975, 16, 15);
    this.spawnBurst(x, y, z, 15794175, 7, 11.5);
    this.spawnHexDisintegration(x, y, z, 62975);
    for (const ring of this.hexRingSlots) {
      if (!ring.active) {
        ring.active = true;
        ring.life = 0.26;
        ring.maxLife = 0.26;
        ring.scaleStart = 0.45;
        ring.scaleEnd = 2.6;
        ring.mat.color.setHex(6750207);
        ring.mat.opacity = 0.95;
        ring.mesh.position.set(x, y, z);
        ring.mesh.scale.setScalar(ring.scaleStart);
        ring.mesh.visible = true;
        break;
      }
    }
  }
  updatePlasmaDriftRibbons(dt, active, leftEmitter, rightEmitter, forwardScrollSpeed = 34) {
    this.ribbonElapsed += dt;
    if (active) {
      this.ribbonFade = Math.min(1, this.ribbonFade + dt * 11);
    } else {
      this.ribbonFade = Math.max(0, this.ribbonFade - dt * 4.5);
    }
    if (this.ribbonFade <= 5e-3) {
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
        const taper = 1 - i / (RIBBON_SEGMENTS - 1) * 0.65;
        const hw = RIBBON_HALF_WIDTH * taper;
        const vi = i * 6;
        verts[vi + 0] = cx - hw * 0.45;
        verts[vi + 1] = cy - hw;
        verts[vi + 2] = cz;
        verts[vi + 3] = cx + hw * 0.45;
        verts[vi + 4] = cy + hw;
        verts[vi + 5] = cz;
        const phase = this.ribbonElapsed * 36 + i * 1.9 + r * 4.3;
        const crackleX = Math.sin(phase) * 0.14 * taper;
        const crackleY = Math.cos(phase * 1.37) * 0.12 * taper;
        arcVerts[i * 3 + 0] = cx + crackleX;
        arcVerts[i * 3 + 1] = cy + crackleY;
        arcVerts[i * 3 + 2] = cz;
      }
      this.ribbonMeshes[r].position.set(0, 0, 0);
      this.ribbonMeshes[r].visible = true;
      this.ribbonMeshes[r].geometry.getAttribute("position").needsUpdate = true;
      this.ribbonArcLines[r].position.set(0, 0, 0);
      this.ribbonArcLines[r].visible = true;
      this.ribbonArcLines[r].geometry.getAttribute("position").needsUpdate = true;
    }
    this.ribbonSeeded = true;
  }
  update(dt) {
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
      const fade = ratio < 0.25 ? ratio / 0.25 : 1;
      hb.outerMat.opacity = 0.95 * fade;
      hb.innerMat.opacity = 0.65 * fade;
    }
  }
  clearAll() {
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
    this.syncInstancedBolts([], 62975);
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
};
var ProceduralUnitPool = class {
  railStriders = [];
  aegisTanks = [];
  heliosArtilleries = [];
  constructor(scene) {
    for (const side of [-1, 1]) {
      const rig = buildRailStriderSkimmer(side);
      mergeStaticMeshesByMaterial(rig.group, {
        keepObjects: /* @__PURE__ */ new Set([rig.beamMesh, ...rig.legs])
      });
      rig.group.position.set(0, POOL_PARK_Y, 0);
      rig.group.visible = false;
      scene.add(rig.group);
      this.railStriders.push({ ...rig, active: false });
    }
    for (let i = 0; i < 2; i++) {
      const rig = buildAegis04GroundTank();
      mergeStaticMeshesByMaterial(rig.group, {
        keepObjects: /* @__PURE__ */ new Set([rig.turretPivot])
      });
      mergeStaticMeshesByMaterial(rig.turretPivot, {
        keepObjects: /* @__PURE__ */ new Set([rig.shieldArcMesh, ...rig.floatingHexPlates])
      });
      rig.group.position.set(0, POOL_PARK_Y, 0);
      rig.group.visible = false;
      scene.add(rig.group);
      this.aegisTanks.push({ ...rig, active: false });
    }
    for (let i = 0; i < 2; i++) {
      const rig = buildHelios09ArtilleryPiece();
      mergeStaticMeshesByMaterial(rig.group, {
        keepObjects: /* @__PURE__ */ new Set([rig.turretPivot])
      });
      mergeStaticMeshesByMaterial(rig.turretPivot, {
        keepObjects: /* @__PURE__ */ new Set([rig.twinBarrels])
      });
      rig.group.position.set(0, POOL_PARK_Y, 0);
      rig.group.visible = false;
      scene.add(rig.group);
      this.heliosArtilleries.push({ ...rig, active: false });
    }
  }
  acquireRailStrider(side) {
    const slot = this.railStriders.find((r) => !r.active && r.side === side) ?? this.railStriders.find((r) => !r.active);
    if (!slot) return null;
    slot.active = true;
    slot.hp = slot.maxHp;
    slot.fireTimer = 1.35;
    slot.beamActiveTimer = 0;
    slot.beamMesh.visible = false;
    slot.group.visible = true;
    return slot;
  }
  releaseRailStrider(slot) {
    slot.active = false;
    slot.beamActiveTimer = 0;
    slot.beamMesh.visible = false;
    slot.group.visible = false;
    slot.group.position.set(0, POOL_PARK_Y, 0);
  }
  acquireAegisTank() {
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
  releaseAegisTank(slot) {
    slot.active = false;
    slot.group.visible = false;
    slot.group.position.set(0, POOL_PARK_Y, 0);
  }
  acquireHeliosArtillery() {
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
  releaseHeliosArtillery(slot) {
    slot.active = false;
    slot.group.visible = false;
    slot.group.position.set(0, POOL_PARK_Y, 0);
  }
  releaseAll() {
    for (const r of this.railStriders) this.releaseRailStrider(r);
    for (const t of this.aegisTanks) this.releaseAegisTank(t);
    for (const h of this.heliosArtilleries) this.releaseHeliosArtillery(h);
  }
};

// pools/index.ts
var POOL_FACTORIES = {
  "sector1_desktop": createPool_sector1_desktop,
  "sector2_desktop": createPool_sector2_desktop,
  "sector3_desktop": createPool_sector3_desktop,
  "sector4_desktop": createPool_sector4_desktop,
  "sector5_desktop": createPool_sector5_desktop,
  "sector1_mobile": createPool_sector1_mobile,
  "sector2_mobile": createPool_sector2_mobile,
  "sector3_mobile": createPool_sector3_mobile,
  "sector4_mobile": createPool_sector4_mobile,
  "sector5_mobile": createPool_sector5_mobile,
  "sector1_vr": createPool_sector1_vr,
  "sector2_vr": createPool_sector2_vr,
  "sector3_vr": createPool_sector3_vr,
  "sector4_vr": createPool_sector4_vr,
  "sector5_vr": createPool_sector5_vr,
  "sector1_ar": createPool_sector1_ar,
  "sector2_ar": createPool_sector2_ar,
  "sector3_ar": createPool_sector3_ar,
  "sector4_ar": createPool_sector4_ar,
  "sector5_ar": createPool_sector5_ar
};
function createLevelPoolForDevice(sectorIndex, deviceType, ctx) {
  const normalizedSector = (Math.max(1, sectorIndex) - 1) % 5 + 1;
  const key = `sector${normalizedSector}_${deviceType}`;
  const factory = POOL_FACTORIES[key] ?? createPool_sector1_desktop;
  return factory(ctx);
}

// src/game.ts
init_gunship();
init_meshMerge();
init_models();

// src/platform.ts
var STORAGE_KEY = "titan_drift_save_v1";
var DEFAULT_SAVE = {
  schemaVersion: 1,
  highScore: 0,
  bestWave: 1,
  muted: false
};
var memoryFallback = /* @__PURE__ */ new Map();
function readLocalFallback() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    const mem = memoryFallback.get(STORAGE_KEY);
    return mem ?? null;
  }
}
function writeLocalFallback(data) {
  memoryFallback.set(STORAGE_KEY, data);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
  }
}
function sanitizeSave(raw) {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_SAVE };
  }
  const obj = raw;
  return {
    schemaVersion: 1,
    highScore: Number.isFinite(obj.highScore) && obj.highScore >= 0 ? Math.floor(obj.highScore) : 0,
    bestWave: Number.isFinite(obj.bestWave) && obj.bestWave >= 1 ? Math.floor(obj.bestWave) : 1,
    muted: Boolean(obj.muted)
  };
}
async function loadSaveData() {
  const storage = window.pillowfort?.storage;
  if (storage) {
    try {
      const result = await Promise.race([
        storage.get(STORAGE_KEY, DEFAULT_SAVE),
        new Promise((resolve) => setTimeout(() => resolve(null), 1500))
      ]);
      return sanitizeSave(result);
    } catch {
      return { ...DEFAULT_SAVE };
    }
  }
  return sanitizeSave(readLocalFallback());
}
function persistSaveData(data) {
  const clean = sanitizeSave(data);
  const storage = window.pillowfort?.storage;
  if (storage) {
    storage.set(STORAGE_KEY, clean).catch(() => {
    });
  } else {
    writeLocalFallback(clean);
  }
}
function registerAutoSave(getSnapshot) {
  const storage = window.pillowfort?.storage;
  if (storage?.onAutoSave) {
    return storage.onAutoSave(
      () => ({ [STORAGE_KEY]: sanitizeSave(getSnapshot()) }),
      { intervalMs: 12e3 }
    );
  }
  return () => {
  };
}

// src/modularEnemyManager.ts
init_poolCore();
import * as THREE12 from "three";

// src/modularEnemies.ts
import * as THREE11 from "three";
var obsidianArmorMat2 = new THREE11.MeshStandardMaterial({
  color: 1580846,
  metalness: 0.88,
  roughness: 0.26,
  emissive: 462104,
  emissiveIntensity: 0.35
});
var gunmetalPlateMat = new THREE11.MeshStandardMaterial({
  color: 2502983,
  metalness: 0.84,
  roughness: 0.3
});
var violetObsidianMat = new THREE11.MeshStandardMaterial({
  color: 3020877,
  metalness: 0.82,
  roughness: 0.24,
  emissive: 1706038,
  emissiveIntensity: 0.45
});
var cyanThrusterMat = new THREE11.MeshBasicMaterial({
  color: new THREE11.Color(61695).multiplyScalar(1.65),
  toneMapped: false,
  transparent: true,
  opacity: 0.92
});
var blueEdgeMat = new THREE11.LineBasicMaterial({
  color: 3718648,
  transparent: true,
  opacity: 0.78
});
var cyanWireframeMat = new THREE11.LineBasicMaterial({
  color: 62975,
  transparent: true,
  opacity: 0.88
});
var magentaShieldMat = new THREE11.MeshBasicMaterial({
  color: new THREE11.Color(16722644).multiplyScalar(1.45),
  toneMapped: false,
  transparent: true,
  opacity: 0.46,
  side: THREE11.DoubleSide,
  blending: THREE11.AdditiveBlending,
  depthWrite: false
});
var violetBeamMat = new THREE11.MeshBasicMaterial({
  color: new THREE11.Color(12601599).multiplyScalar(1.75),
  toneMapped: false,
  transparent: true,
  opacity: 0.88,
  blending: THREE11.AdditiveBlending,
  depthWrite: false
});
var yellowMortarMat = new THREE11.MeshBasicMaterial({
  color: new THREE11.Color(16762911).multiplyScalar(1.75),
  toneMapped: false
});
function addEdgeHighlight(mesh, mat = blueEdgeMat) {
  const edges = new THREE11.EdgesGeometry(mesh.geometry, 26);
  mesh.add(new THREE11.LineSegments(edges, mat));
}
function buildThrusterPod(x, y, z, radius = 0.26, colorHex = 61695) {
  const pod = new THREE11.Group();
  pod.position.set(x, y, z);
  const housing = new THREE11.Mesh(
    new THREE11.CylinderGeometry(radius * 0.9, radius * 1.15, radius * 2.2, 6).rotateX(Math.PI / 2),
    gunmetalPlateMat
  );
  const ring = new THREE11.Mesh(
    new THREE11.TorusGeometry(radius * 0.92, radius * 0.14, 6, 12),
    new THREE11.MeshBasicMaterial({ color: new THREE11.Color(colorHex).multiplyScalar(1.5), toneMapped: false })
  );
  ring.position.z = -radius * 1.05;
  const flame = new THREE11.Mesh(
    new THREE11.ConeGeometry(radius * 0.78, radius * 2.8, 6).rotateX(-Math.PI / 2),
    colorHex === 61695 ? cyanThrusterMat : new THREE11.MeshBasicMaterial({
      color: new THREE11.Color(colorHex).multiplyScalar(1.65),
      toneMapped: false,
      transparent: true,
      opacity: 0.88
    })
  );
  flame.position.z = -radius * 2.2;
  pod.add(housing, ring, flame);
  return { pod, flame };
}
function buildModularEnemyKitbash(archetype) {
  const group = new THREE11.Group();
  const thrusterFlames = [];
  if (archetype === "vanguard_rusher") {
    const carapaceGeo = new THREE11.BoxGeometry(2.15, 0.92, 3.05);
    const carapace = new THREE11.Mesh(carapaceGeo, obsidianArmorMat2);
    carapace.position.set(0, 0.28, 0.2);
    addEdgeHighlight(carapace, blueEdgeMat);
    group.add(carapace);
    const browGeo = new THREE11.ConeGeometry(1.38, 1.85, 4);
    browGeo.rotateX(Math.PI / 2);
    browGeo.rotateZ(Math.PI / 4);
    const brow = new THREE11.Mesh(browGeo, gunmetalPlateMat);
    brow.scale.set(1.25, 0.56, 1);
    brow.position.set(0, 0.34, 1.65);
    addEdgeHighlight(brow, blueEdgeMat);
    group.add(brow);
    for (const s of [-1, 1]) {
      const fin = new THREE11.Mesh(new THREE11.BoxGeometry(0.42, 0.72, 1.85), gunmetalPlateMat);
      fin.position.set(s * 1.32, 0.08, -0.35);
      fin.rotation.z = s * -0.24;
      addEdgeHighlight(fin, blueEdgeMat);
      group.add(fin);
      const t = buildThrusterPod(s * 1.15, 0.16, -1.25, 0.32, 61695);
      group.add(t.pod);
      thrusterFlames.push(t.flame);
    }
    const coreMat2 = new THREE11.MeshBasicMaterial({
      color: new THREE11.Color(16757791).multiplyScalar(1.9),
      toneMapped: false
    });
    const coreMesh2 = new THREE11.Mesh(new THREE11.CylinderGeometry(0.58, 0.72, 0.42, 8), coreMat2);
    coreMesh2.position.set(0, -0.28, 0.42);
    const coreRing = new THREE11.Mesh(
      new THREE11.TorusGeometry(0.72, 0.09, 6, 16),
      new THREE11.MeshBasicMaterial({ color: new THREE11.Color(16765990).multiplyScalar(1.7), toneMapped: false })
    );
    coreRing.rotation.x = Math.PI / 2;
    coreMesh2.add(coreRing);
    group.add(coreMesh2);
    return { archetype, group, coreMesh: coreMesh2, coreMat: coreMat2, thrusterFlames };
  }
  if (archetype === "aegis_bastion") {
    const hullGeo = new THREE11.CylinderGeometry(1.48, 1.62, 2.8, 6);
    hullGeo.rotateX(Math.PI / 2);
    const hull = new THREE11.Mesh(hullGeo, obsidianArmorMat2);
    addEdgeHighlight(hull, blueEdgeMat);
    group.add(hull);
    for (const s of [-1, 1]) {
      const flankStrip = new THREE11.Mesh(new THREE11.BoxGeometry(0.16, 0.75, 1.65), cyanThrusterMat);
      flankStrip.position.set(s * 1.48, 0, 0.1);
      group.add(flankStrip);
      const t = buildThrusterPod(s * 0.72, -0.1, -1.55, 0.28, 61695);
      group.add(t.pod);
      thrusterFlames.push(t.flame);
    }
    const coreMat2 = new THREE11.MeshBasicMaterial({
      color: new THREE11.Color(16754202).multiplyScalar(1.85),
      toneMapped: false
    });
    const coreMesh2 = new THREE11.Mesh(new THREE11.CylinderGeometry(0.62, 0.75, 0.35, 8).rotateX(Math.PI / 2), coreMat2);
    coreMesh2.position.set(0, 0, 1.42);
    group.add(coreMesh2);
    const shieldPivot = new THREE11.Group();
    const shieldWings = [];
    const wingGeo = new THREE11.CircleGeometry(2.05, 6);
    const wingEdgeGeo = new THREE11.EdgesGeometry(wingGeo);
    const wingEdgeMat = new THREE11.LineBasicMaterial({ color: 16738032 });
    for (const s of [-1, 1]) {
      const arm = new THREE11.Mesh(new THREE11.CylinderGeometry(0.16, 0.2, 1.35, 6).rotateZ(Math.PI / 2), gunmetalPlateMat);
      arm.position.set(s * 2, 0, 0.15);
      shieldPivot.add(arm);
      const wing = new THREE11.Mesh(wingGeo, magentaShieldMat.clone());
      wing.position.set(s * 2.85, 0, 0.45);
      wing.rotation.y = s * -0.45;
      wing.add(new THREE11.LineSegments(wingEdgeGeo, wingEdgeMat));
      shieldPivot.add(wing);
      shieldWings.push(wing);
    }
    group.add(shieldPivot);
    return { archetype, group, coreMesh: coreMesh2, coreMat: coreMat2, thrusterFlames, shieldPivot, shieldWings };
  }
  if (archetype === "prism_splitter") {
    const coreMat2 = new THREE11.MeshBasicMaterial({
      color: new THREE11.Color(16751385).multiplyScalar(2),
      toneMapped: false
    });
    const coreMesh2 = new THREE11.Mesh(new THREE11.OctahedronGeometry(0.88, 1), coreMat2);
    group.add(coreMesh2);
    const shellPlates = [];
    const plateGeo = new THREE11.ConeGeometry(1.12, 1.25, 3);
    const dirs = [
      [1, 1, 1],
      [-1, 1, 1],
      [1, -1, 1],
      [-1, -1, 1],
      [1, 1, -1],
      [-1, 1, -1],
      [1, -1, -1],
      [-1, -1, -1]
    ];
    for (const [dx, dy, dz] of dirs) {
      const plate = new THREE11.Mesh(plateGeo, obsidianArmorMat2);
      const v = new THREE11.Vector3(dx, dy, dz).normalize();
      plate.position.copy(v).multiplyScalar(1.12);
      plate.quaternion.setFromUnitVectors(new THREE11.Vector3(0, 1, 0), v);
      addEdgeHighlight(plate, cyanWireframeMat);
      group.add(plate);
      shellPlates.push(plate);
    }
    return { archetype, group, coreMesh: coreMesh2, coreMat: coreMat2, thrusterFlames, shellPlates };
  }
  if (archetype === "siphon_wraith") {
    const noseGeo = new THREE11.ConeGeometry(0.86, 3.8, 4);
    noseGeo.rotateX(Math.PI / 2);
    noseGeo.rotateZ(Math.PI / 4);
    const nose = new THREE11.Mesh(noseGeo, violetObsidianMat);
    nose.scale.set(1.15, 0.54, 1);
    addEdgeHighlight(nose, cyanWireframeMat);
    group.add(nose);
    for (const s of [-1, 1]) {
      const wingGeo = new THREE11.BoxGeometry(2.35, 0.14, 1.55);
      const wing = new THREE11.Mesh(wingGeo, violetObsidianMat);
      wing.position.set(s * 1.45, 0.04, -0.55);
      wing.rotation.y = s * -0.46;
      wing.rotation.z = s * 0.12;
      addEdgeHighlight(wing, cyanWireframeMat);
      group.add(wing);
      const t = buildThrusterPod(s * 0.88, -0.02, -1.35, 0.28, 12078591);
      group.add(t.pod);
      thrusterFlames.push(t.flame);
    }
    const coreMat2 = new THREE11.MeshBasicMaterial({
      color: new THREE11.Color(14179583).multiplyScalar(2),
      toneMapped: false
    });
    const coreMesh2 = new THREE11.Mesh(new THREE11.OctahedronGeometry(0.42, 0), coreMat2);
    coreMesh2.position.set(0, 0.08, 1.45);
    group.add(coreMesh2);
    const beamGeo = new THREE11.CylinderGeometry(0.11, 0.16, 1, 6);
    beamGeo.rotateX(Math.PI / 2);
    beamGeo.translate(0, 0, 0.5);
    const tetherBeam = new THREE11.Mesh(beamGeo, violetBeamMat.clone());
    tetherBeam.visible = false;
    group.add(tetherBeam);
    const phaseGhost = new THREE11.Group();
    const ghostGeo = new THREE11.ConeGeometry(0.95, 3.8, 4);
    ghostGeo.rotateX(Math.PI / 2);
    ghostGeo.rotateZ(Math.PI / 4);
    const ghostWire = new THREE11.LineSegments(new THREE11.EdgesGeometry(ghostGeo), cyanWireframeMat.clone());
    ghostWire.scale.set(2.2, 0.65, 1);
    phaseGhost.add(ghostWire);
    phaseGhost.visible = false;
    return { archetype, group, coreMesh: coreMesh2, coreMat: coreMat2, thrusterFlames, tetherBeam, phaseGhost };
  }
  const bodyGeo = new THREE11.BoxGeometry(2.35, 1.15, 3.4);
  const body = new THREE11.Mesh(bodyGeo, obsidianArmorMat2);
  addEdgeHighlight(body, blueEdgeMat);
  group.add(body);
  for (const s of [-1, 1]) {
    const upperWing = new THREE11.Mesh(new THREE11.BoxGeometry(3.2, 0.16, 1.35), gunmetalPlateMat);
    upperWing.position.set(s * 2.1, 0.72, -0.35);
    upperWing.rotation.z = s * 0.42;
    upperWing.rotation.y = s * -0.22;
    addEdgeHighlight(upperWing, blueEdgeMat);
    group.add(upperWing);
    const lowerWing = new THREE11.Mesh(new THREE11.BoxGeometry(2.65, 0.14, 1.15), obsidianArmorMat2);
    lowerWing.position.set(s * 1.9, -0.08, -0.25);
    lowerWing.rotation.z = s * -0.14;
    addEdgeHighlight(lowerWing, blueEdgeMat);
    group.add(lowerWing);
    const t = buildThrusterPod(s * 1.32, -0.38, -0.65, 0.36, 61695);
    group.add(t.pod);
    thrusterFlames.push(t.flame);
  }
  const cannon = new THREE11.Mesh(new THREE11.CylinderGeometry(0.18, 0.24, 2.2, 8).rotateX(Math.PI / 2), gunmetalPlateMat);
  cannon.position.set(0, 0.1, 2.35);
  group.add(cannon);
  const coreMat = yellowMortarMat.clone();
  const mortarBays = [];
  for (const s of [-1, 1]) {
    const bay = new THREE11.Mesh(new THREE11.CylinderGeometry(0.42, 0.56, 0.85, 8), coreMat);
    bay.position.set(s * 0.62, -0.82, 0.65);
    group.add(bay);
    mortarBays.push(bay);
  }
  const coreMesh = mortarBays[0];
  return { archetype, group, coreMesh, coreMat, thrusterFlames, mortarBays };
}
function buildPrismMicroShard() {
  const geo = new THREE11.OctahedronGeometry(0.56, 0);
  const mat = new THREE11.MeshStandardMaterial({
    color: 1976635,
    emissive: 16752128,
    emissiveIntensity: 0.9,
    metalness: 0.85,
    roughness: 0.2
  });
  const mesh = new THREE11.Mesh(geo, mat);
  mesh.add(new THREE11.LineSegments(new THREE11.EdgesGeometry(geo), cyanWireframeMat));
  return mesh;
}

// src/modularEnemyManager.ts
var LANE_XS = [-6, 0, 6];
var ModularEnemyManager = class {
  scene;
  audio;
  cb;
  units = [];
  shards = [];
  nextId = 5e3;
  tmpVec = new THREE12.Vector3();
  tmpVec2 = new THREE12.Vector3();
  constructor(scene, audio, cb) {
    this.scene = scene;
    this.audio = audio;
    this.cb = cb;
    const counts = [
      ["vanguard_rusher", 3],
      ["aegis_bastion", 3],
      ["prism_splitter", 4],
      ["siphon_wraith", 3],
      ["artillery_mortar_cruiser", 2]
    ];
    const warnGeo = new THREE12.PlaneGeometry(3.4, 54);
    warnGeo.rotateX(-Math.PI / 2);
    const colGeo = new THREE12.CylinderGeometry(1.65, 1.85, 16, 12, 1, true);
    for (const [arch, count] of counts) {
      for (let i = 0; i < count; i++) {
        const rig = buildModularEnemyKitbash(arch);
        rig.group.position.set(0, POOL_PARK_Y, 0);
        rig.group.visible = false;
        scene.add(rig.group);
        if (rig.phaseGhost) {
          rig.phaseGhost.position.set(0, POOL_PARK_Y, 0);
          rig.phaseGhost.visible = false;
          scene.add(rig.phaseGhost);
        }
        let warnMesh;
        let columnMesh;
        if (arch === "artillery_mortar_cruiser") {
          warnMesh = new THREE12.Mesh(
            warnGeo,
            new THREE12.MeshBasicMaterial({
              color: 16766474,
              transparent: true,
              opacity: 0.45,
              side: THREE12.DoubleSide,
              blending: THREE12.AdditiveBlending,
              depthWrite: false
            })
          );
          warnMesh.position.set(0, POOL_PARK_Y, 0);
          warnMesh.visible = false;
          scene.add(warnMesh);
          columnMesh = new THREE12.Mesh(
            colGeo,
            new THREE12.MeshBasicMaterial({
              color: new THREE12.Color(16762911).multiplyScalar(1.8),
              toneMapped: false,
              transparent: true,
              opacity: 0.72,
              side: THREE12.DoubleSide,
              blending: THREE12.AdditiveBlending,
              depthWrite: false
            })
          );
          columnMesh.position.set(0, POOL_PARK_Y, 0);
          columnMesh.visible = false;
          scene.add(columnMesh);
        }
        this.units.push({
          active: false,
          id: 0,
          archetype: arch,
          rig,
          hp: 6,
          maxHp: 6,
          radius: arch === "aegis_bastion" ? 2.4 : arch === "artillery_mortar_cruiser" ? 2.2 : 1.55,
          age: 0,
          phase: Math.random() * Math.PI * 2,
          laneX: 0,
          targetZ: -20,
          fireTimer: 1.8,
          rusherStage: "rush",
          rusherTimer: 0,
          invulnerable: false,
          shieldAngle: 0,
          blinkCooldown: 2.2,
          blinkGhostTimer: 0,
          blinkTargetX: 0,
          tetherActive: false,
          tetherSeveredCooldown: 0,
          mortarCooldown: 1.4,
          mortarState: "idle",
          mortarTimer: 0,
          mortarLaneX: 0,
          warnMesh,
          columnMesh
        });
      }
    }
    for (let i = 0; i < 12; i++) {
      const mesh = buildPrismMicroShard();
      mesh.position.set(0, POOL_PARK_Y, 0);
      mesh.visible = false;
      scene.add(mesh);
      this.shards.push({
        active: false,
        mesh,
        vel: new THREE12.Vector3(),
        life: 0,
        hp: 1.5
      });
    }
  }
  spawn(archetype, laneIndex, zStart = -48, sector = 1) {
    const slot = this.units.find((u) => !u.active && u.archetype === archetype);
    if (!slot) return false;
    const lane = laneIndex !== void 0 ? LANE_XS[Math.max(0, Math.min(2, laneIndex))] : LANE_XS[Math.floor(Math.random() * 3)];
    slot.active = true;
    slot.id = this.nextId++;
    slot.age = 0;
    slot.laneX = lane;
    slot.invulnerable = archetype === "vanguard_rusher";
    slot.rusherStage = "rush";
    slot.rusherTimer = 0;
    slot.shieldAngle = 0;
    slot.blinkCooldown = 2;
    slot.blinkGhostTimer = 0;
    slot.tetherActive = false;
    slot.tetherSeveredCooldown = 0;
    slot.mortarCooldown = 0.85;
    slot.mortarState = "idle";
    slot.mortarTimer = 0;
    slot.fireTimer = 1.6;
    const hpScale = 1 + (sector - 1) * 0.22;
    if (archetype === "vanguard_rusher") {
      slot.hp = Math.round(5 * hpScale);
      slot.targetZ = -6.5;
      slot.rig.group.position.set(lane, 2.35, zStart);
      slot.rig.group.scale.setScalar(0.75);
    } else if (archetype === "aegis_bastion") {
      slot.hp = Math.round(10 * hpScale);
      slot.targetZ = -21.5;
      slot.rig.group.position.set(lane, 3.45, zStart);
      slot.rig.group.scale.setScalar(1);
    } else if (archetype === "prism_splitter") {
      slot.hp = Math.round(4 * hpScale);
      slot.targetZ = -18.5;
      slot.rig.group.position.set(lane, 3.1, zStart);
      slot.rig.group.scale.setScalar(1);
    } else if (archetype === "siphon_wraith") {
      slot.hp = Math.round(6 * hpScale);
      slot.targetZ = -20;
      slot.rig.group.position.set(lane, 3, zStart);
      slot.rig.group.scale.setScalar(1);
    } else {
      slot.hp = Math.round(9 * hpScale);
      slot.targetZ = -25;
      slot.rig.group.position.set(lane, 5.6, zStart);
      slot.rig.group.scale.setScalar(1);
    }
    slot.maxHp = slot.hp;
    slot.rig.group.rotation.set(0, 0, 0);
    slot.rig.group.visible = true;
    return true;
  }
  spawnShowcase(sector = 3) {
    this.spawn("vanguard_rusher", 1, -34, sector);
    if (sector >= 3) this.spawn("vanguard_rusher", 0, -44, sector);
    this.spawn("aegis_bastion", 0, -40, sector);
    this.spawn("prism_splitter", 2, -36, sector);
    this.spawn("siphon_wraith", 2, -46, sector);
    this.spawn("artillery_mortar_cruiser", 1, -48, sector);
  }
  onPlayerPlasmaDrift() {
    for (const u of this.units) {
      if (u.active && u.archetype === "siphon_wraith" && u.tetherActive) {
        u.tetherActive = false;
        u.tetherSeveredCooldown = 3.2;
        if (u.rig.tetherBeam) u.rig.tetherBeam.visible = false;
        this.audio.playWraithTetherSnap();
        this.cb.spawnBurst(u.rig.group.position.x, u.rig.group.position.y, u.rig.group.position.z, 62975, 12, 13);
      }
    }
  }
  parkUnit(u) {
    u.active = false;
    u.tetherActive = false;
    u.rig.group.visible = false;
    u.rig.group.position.set(0, POOL_PARK_Y, 0);
    if (u.rig.phaseGhost) {
      u.rig.phaseGhost.visible = false;
      u.rig.phaseGhost.position.set(0, POOL_PARK_Y, 0);
    }
    if (u.rig.tetherBeam) u.rig.tetherBeam.visible = false;
    if (u.warnMesh) {
      u.warnMesh.visible = false;
      u.warnMesh.position.set(0, POOL_PARK_Y, 0);
    }
    if (u.columnMesh) {
      u.columnMesh.visible = false;
      u.columnMesh.position.set(0, POOL_PARK_Y, 0);
    }
  }
  spawnMicroShards(x, y, z) {
    let spawned = 0;
    for (let i = 0; i < this.shards.length && spawned < 3; i++) {
      const sh = this.shards[i];
      if (sh.active) continue;
      const angle = spawned / 3 * Math.PI * 2 + Math.random() * 0.4;
      sh.active = true;
      sh.life = 3.6;
      sh.hp = 1.5;
      sh.mesh.position.set(x, y, z);
      sh.mesh.visible = true;
      sh.vel.set(Math.cos(angle) * 7.5, Math.sin(angle) * 2.6, 13.5);
      spawned++;
    }
    this.audio.playPrismSplit();
  }
  hitWithBolt(boltPos, damage, playerX, isRailPierce) {
    for (const sh of this.shards) {
      if (!sh.active) continue;
      if (boltPos.distanceTo(sh.mesh.position) <= 1.15) {
        sh.hp -= damage;
        if (sh.hp <= 0) {
          this.cb.spawnBurst(sh.mesh.position.x, sh.mesh.position.y, sh.mesh.position.z, 16755200, 8, 11);
          sh.active = false;
          sh.mesh.visible = false;
          sh.mesh.position.set(0, POOL_PARK_Y, 0);
          this.cb.addScore(220);
          this.audio.playEnemyDestroy(false);
        }
        return true;
      }
    }
    for (const u of this.units) {
      if (!u.active) continue;
      const pos = u.rig.group.position;
      const dist = boltPos.distanceTo(pos);
      if (dist > u.radius + (isRailPierce ? 1.8 : 0.7)) continue;
      if (u.archetype === "vanguard_rusher") {
        if (u.invulnerable && !isRailPierce) {
          this.cb.spawnBurst(pos.x, pos.y + 0.2, pos.z + 1.1, 5032447, 10, 12);
          this.audio.playArmorDeflect();
          return true;
        }
        u.hp -= isRailPierce ? damage : damage * 1.8;
        this.cb.spawnBurst(pos.x, pos.y - 0.2, pos.z, 16762916, 10, 12);
        if (u.hp <= 0) {
          this.destroyUnit(u, 1250, 16762916, true);
          this.audio.playWeakPointCritical();
        } else {
          this.audio.playWeakPointCritical();
        }
        return true;
      }
      if (u.archetype === "aegis_bastion") {
        const shieldBlocking = !isRailPierce && Math.abs(Math.sin(u.shieldAngle)) > 0.45 && Math.abs(playerX - pos.x) < 3.4;
        if (shieldBlocking) {
          this.cb.spawnBurst(boltPos.x, boltPos.y, boltPos.z, 16722644, 10, 11);
          this.audio.playBastionShieldBlock();
          return true;
        }
        u.hp -= damage;
        this.cb.spawnBurst(pos.x, pos.y, pos.z, 62975, 9, 11);
        if (u.hp <= 0) {
          this.destroyUnit(u, 1100, 16722644, true);
        } else {
          this.audio.playEnemyHit(false);
        }
        return true;
      }
      if (u.archetype === "prism_splitter") {
        const coreDist = Math.hypot(boltPos.x - pos.x, boltPos.y - pos.y);
        if (coreDist <= 0.85 || isRailPierce) {
          this.audio.playPrismVaporize();
          this.destroyUnit(u, 950, 16755200, true);
        } else {
          const sx = pos.x;
          const sy = pos.y;
          const sz = pos.z;
          this.parkUnit(u);
          this.cb.spawnHexDisintegration(sx, sy, sz, 16755200);
          this.spawnMicroShards(sx, sy, sz);
        }
        return true;
      }
      u.hp -= damage;
      this.cb.spawnBurst(pos.x, pos.y, pos.z, u.archetype === "siphon_wraith" ? 12601599 : 16762911, 8, 11);
      if (u.hp <= 0) {
        this.destroyUnit(
          u,
          u.archetype === "siphon_wraith" ? 1050 : 1150,
          u.archetype === "siphon_wraith" ? 12601599 : 16762911,
          true
        );
      } else {
        this.audio.playEnemyHit(false);
      }
      return true;
    }
    return false;
  }
  hitWithRailSegment(origin, end, beamRadius, damage) {
    let hits = 0;
    const ab = this.tmpVec.subVectors(end, origin);
    const lenSq = ab.lengthSq();
    if (lenSq < 1e-6) return 0;
    for (const u of this.units) {
      if (!u.active) continue;
      const p = u.rig.group.position;
      const t = THREE12.MathUtils.clamp(this.tmpVec2.subVectors(p, origin).dot(ab) / lenSq, 0, 1);
      const closest = this.tmpVec2.copy(origin).addScaledVector(ab, t);
      if (closest.distanceTo(p) <= u.radius + beamRadius) {
        hits++;
        if (u.archetype === "vanguard_rusher" && u.invulnerable) {
          this.cb.spawnBurst(p.x, p.y, p.z + 0.9, 5032447, 12, 14);
          this.audio.playArmorDeflect();
          continue;
        }
        u.hp -= damage;
        if (u.hp <= 0) {
          this.destroyUnit(u, 1100, 62975, true);
        }
      }
    }
    return hits;
  }
  destroyUnit(u, score, color, playSfx) {
    const { x, y, z } = u.rig.group.position;
    this.parkUnit(u);
    this.cb.spawnExplosion(x, y, z, color, 2.8);
    this.cb.spawnHexDisintegration(x, y, z, color);
    if (playSfx) this.audio.playEnemyDestroy(true);
    this.cb.onKill();
    this.cb.addScore(score);
  }
  update(dt, elapsed, playerPos, cameraZ, playerDodging) {
    const cullZ = cameraZ + 4;
    for (const sh of this.shards) {
      if (!sh.active) continue;
      sh.life -= dt;
      sh.mesh.position.addScaledVector(sh.vel, dt);
      sh.mesh.rotation.x += dt * 7;
      sh.mesh.rotation.y += dt * 9;
      if (sh.mesh.position.distanceTo(playerPos) < 1.35 && !playerDodging) {
        this.cb.damagePlayer(sh.mesh.position.clone(), "projectile");
        sh.life = 0;
      }
      if (sh.life <= 0 || sh.mesh.position.z > cullZ) {
        sh.active = false;
        sh.mesh.visible = false;
        sh.mesh.position.set(0, POOL_PARK_Y, 0);
      }
    }
    for (const u of this.units) {
      if (!u.active) continue;
      u.age += dt;
      const g = u.rig.group;
      for (let i = 0; i < u.rig.thrusterFlames.length; i++) {
        u.rig.thrusterFlames[i].scale.z = 0.85 + 0.35 * Math.sin(elapsed * 30 + i * 1.9);
      }
      if (u.archetype === "vanguard_rusher") {
        const rushStopZ = playerPos.z - 6.8;
        const retreatStopZ = playerPos.z - 10.5;
        if (u.rusherStage === "rush") {
          u.invulnerable = true;
          g.position.z = Math.min(rushStopZ, g.position.z + 30 * dt);
          g.position.x = THREE12.MathUtils.lerp(g.position.x, u.laneX, Math.min(1, dt * 6));
          g.position.y = THREE12.MathUtils.lerp(g.position.y, 2.25, Math.min(1, dt * 6));
          const progress = THREE12.MathUtils.clamp((g.position.z + 44) / (rushStopZ + 44), 0, 1);
          g.scale.setScalar(THREE12.MathUtils.lerp(0.75, 1.05, progress));
          g.rotation.x = THREE12.MathUtils.lerp(g.rotation.x, THREE12.MathUtils.degToRad(10), Math.min(1, dt * 10));
          if (g.position.z >= rushStopZ - 0.12) {
            u.rusherStage = "hover";
            u.rusherTimer = 1;
          }
        } else if (u.rusherStage === "hover") {
          u.invulnerable = true;
          g.position.z = rushStopZ;
          g.position.y = 2.25;
          g.rotation.x = THREE12.MathUtils.degToRad(10);
          u.rusherTimer -= dt;
          if (u.rusherTimer <= 0) {
            u.rusherStage = "retreat";
            u.invulnerable = false;
          }
        } else if (u.rusherStage === "retreat") {
          u.invulnerable = false;
          g.position.z = Math.max(retreatStopZ, g.position.z - 8 * dt);
          g.position.y = THREE12.MathUtils.lerp(g.position.y, 2.85, Math.min(1, dt * 8));
          g.rotation.x = THREE12.MathUtils.lerp(g.rotation.x, THREE12.MathUtils.degToRad(-18), Math.min(1, dt * 10));
          if (g.position.z <= retreatStopZ + 0.08) {
            u.rusherStage = "vulnerable";
            u.rusherTimer = 3.2;
          }
        } else {
          u.invulnerable = false;
          g.position.z = retreatStopZ;
          g.position.y = 2.85;
          g.rotation.x = THREE12.MathUtils.degToRad(-18);
          u.rig.coreMesh.scale.setScalar(1.15 + 0.25 * Math.sin(elapsed * 22));
          u.rusherTimer -= dt;
          if (u.rusherTimer <= 0) {
            g.position.y += 14 * dt;
            g.position.z -= 18 * dt;
            if (g.position.y > 14) {
              this.parkUnit(u);
              continue;
            }
          }
        }
      } else if (u.archetype === "aegis_bastion") {
        if (g.position.z < u.targetZ) g.position.z = Math.min(u.targetZ, g.position.z + 16 * dt);
        g.position.z = Math.min(g.position.z, playerPos.z - 15);
        g.position.x = THREE12.MathUtils.clamp(u.laneX + Math.sin(u.age * 1.1 + u.phase) * 3.2, -7.8, 7.8);
        g.position.y = 3.55 + Math.sin(u.age * 2.2 + u.phase) * 0.28;
        u.shieldAngle += dt * 1.75;
        if (u.rig.shieldPivot) {
          u.rig.shieldPivot.rotation.z = u.shieldAngle;
        }
        u.fireTimer -= dt;
        if (u.fireTimer <= 0 && g.position.z >= u.targetZ - 2) {
          u.fireTimer = 2.3;
          this.cb.fireEnemyBolt(g.position.clone().add(new THREE12.Vector3(0, 0, 1.8)), 22, 0.72);
        }
      } else if (u.archetype === "prism_splitter") {
        if (g.position.z < u.targetZ) g.position.z = Math.min(u.targetZ, g.position.z + 18 * dt);
        g.position.z = Math.min(g.position.z, playerPos.z - 13.5);
        g.position.x = THREE12.MathUtils.clamp(u.laneX + Math.cos(u.age * 1.6 + u.phase) * 3.8, -8, 8);
        g.position.y = 3.1 + Math.sin(u.age * 2.8 + u.phase) * 0.4;
        g.rotation.y += dt * 1.4;
        g.rotation.x = Math.sin(u.age * 1.8) * 0.25;
        u.rig.coreMesh.scale.setScalar(0.95 + 0.22 * Math.sin(elapsed * 14));
        u.fireTimer -= dt;
        if (u.fireTimer <= 0 && g.position.z >= u.targetZ - 2) {
          u.fireTimer = 2.5;
          this.cb.fireEnemyBolt(g.position.clone().add(new THREE12.Vector3(0, 0, 1.2)), 21, 0.65);
        }
      } else if (u.archetype === "siphon_wraith") {
        if (g.position.z < u.targetZ) g.position.z = Math.min(u.targetZ, g.position.z + 20 * dt);
        g.position.z = Math.min(g.position.z, playerPos.z - 14.5);
        g.position.y = 3 + Math.sin(u.age * 3.2 + u.phase) * 0.3;
        if (u.blinkGhostTimer > 0) {
          u.blinkGhostTimer -= dt;
          if (u.rig.phaseGhost) {
            u.rig.phaseGhost.visible = true;
            u.rig.phaseGhost.position.set(u.blinkTargetX, g.position.y, g.position.z);
          }
          if (u.blinkGhostTimer <= 0) {
            u.laneX = u.blinkTargetX;
            g.position.x = u.laneX;
            if (u.rig.phaseGhost) {
              u.rig.phaseGhost.visible = false;
              u.rig.phaseGhost.position.set(0, POOL_PARK_Y, 0);
            }
            this.cb.spawnBurst(g.position.x, g.position.y, g.position.z, 62975, 10, 11);
          }
        } else {
          u.blinkCooldown -= dt;
          if (u.blinkCooldown <= 0 && g.position.z >= u.targetZ - 2) {
            u.blinkCooldown = 3.4;
            const otherLanes = LANE_XS.filter((lx) => Math.abs(lx - u.laneX) > 1);
            u.blinkTargetX = otherLanes[Math.floor(Math.random() * otherLanes.length)];
            u.blinkGhostTimer = 0.35;
            this.audio.playWraithPhaseBlink(u.blinkTargetX - playerPos.x);
          }
        }
        if (u.tetherSeveredCooldown > 0) {
          u.tetherSeveredCooldown -= dt;
          u.tetherActive = false;
        } else if (g.position.z >= u.targetZ - 2 && !playerDodging) {
          u.tetherActive = true;
          this.cb.addSpreadHeat(0.24 * dt);
        } else if (playerDodging && u.tetherActive) {
          this.onPlayerPlasmaDrift();
        }
        if (u.rig.tetherBeam) {
          u.rig.tetherBeam.visible = u.tetherActive;
          if (u.tetherActive) {
            const target = this.tmpVec.set(playerPos.x, playerPos.y + 1.05, playerPos.z);
            const dist = g.position.distanceTo(target);
            u.rig.tetherBeam.position.set(0, 0.08, 1.4);
            u.rig.tetherBeam.scale.set(1, 1, Math.max(1, dist - 1.4));
            u.rig.tetherBeam.lookAt(target);
          }
        }
      } else {
        if (g.position.z < u.targetZ) g.position.z = Math.min(u.targetZ, g.position.z + 15 * dt);
        g.position.y = 5 + Math.sin(u.age * 2 + u.phase) * 0.22;
        g.position.x = THREE12.MathUtils.lerp(g.position.x, u.laneX, Math.min(1, dt * 2.5));
        if (u.mortarState === "idle") {
          u.mortarCooldown -= dt;
          if (u.mortarCooldown <= 0 && g.position.z >= u.targetZ - 3) {
            u.mortarState = "telegraph";
            u.mortarTimer = 1.2;
            u.mortarLaneX = LANE_XS.reduce((best, lx) => Math.abs(lx - playerPos.x) < Math.abs(best - playerPos.x) ? lx : best, 0);
            u.laneX = u.mortarLaneX;
            if (u.warnMesh) {
              u.warnMesh.position.set(u.mortarLaneX, 0.09, -8);
              u.warnMesh.visible = true;
            }
            this.audio.playArtilleryHum(u.mortarLaneX - playerPos.x);
          }
        } else if (u.mortarState === "telegraph") {
          u.mortarTimer -= dt;
          if (u.warnMesh) {
            u.warnMesh.material.opacity = 0.35 + 0.45 * Math.abs(Math.sin(elapsed * 22));
          }
          if (u.mortarTimer <= 0) {
            u.mortarState = "drop";
            u.mortarTimer = 0.85;
            if (u.warnMesh) u.warnMesh.visible = false;
            if (u.columnMesh) {
              u.columnMesh.position.set(u.mortarLaneX, 8, playerPos.z - 2);
              u.columnMesh.visible = true;
            }
            this.audio.playOrbitalMortarDrop(u.mortarLaneX - playerPos.x);
            this.cb.spawnBurst(u.mortarLaneX, 0.6, playerPos.z - 2, 16766474, 16, 15);
          }
        } else {
          u.mortarTimer -= dt;
          if (u.columnMesh) {
            const s = 0.65 + u.mortarTimer / 0.85 * 0.65;
            u.columnMesh.scale.set(s, 1, s);
          }
          if (Math.abs(playerPos.x - u.mortarLaneX) < 1.85 && !playerDodging) {
            this.cb.damagePlayer(new THREE12.Vector3(u.mortarLaneX, 1, playerPos.z), "obstacle");
          }
          if (u.mortarTimer <= 0) {
            u.mortarState = "idle";
            u.mortarCooldown = 2.6;
            if (u.columnMesh) {
              u.columnMesh.visible = false;
              u.columnMesh.position.set(0, POOL_PARK_Y, 0);
            }
          }
        }
      }
      if (g.position.z > cullZ || u.age > 34) {
        this.parkUnit(u);
      }
    }
  }
  getActiveTargets() {
    const out = [];
    for (const u of this.units) {
      if (!u.active) continue;
      out.push({
        id: u.id,
        kind: u.archetype,
        x: u.rig.group.position.x,
        y: u.rig.group.position.y,
        z: u.rig.group.position.z,
        radius: u.radius
      });
    }
    return out;
  }
  clearAll() {
    for (const u of this.units) this.parkUnit(u);
    for (const sh of this.shards) {
      sh.active = false;
      sh.mesh.visible = false;
      sh.mesh.position.set(0, POOL_PARK_Y, 0);
    }
  }
};

// src/floatingOverclockCards.ts
init_poolCore();
import * as THREE13 from "three";
var CARD_LANE_XS = [-6, 0, 6];
var CARD_COLORS = [62975, 16765990, 16722644];
var FloatingOverclockCards = class {
  slots = [];
  active = false;
  cardZ = -32;
  elapsed = 0;
  constructor(scene) {
    const planeGeo = new THREE13.PlaneGeometry(4.4, 5.4);
    const frameGeo = new THREE13.EdgesGeometry(new THREE13.BoxGeometry(4.65, 5.65, 0.18));
    const beaconGeo = new THREE13.CylinderGeometry(1.75, 2.05, 0.12, 6);
    for (let i = 0; i < 3; i++) {
      const group = new THREE13.Group();
      const canvas = document.createElement("canvas");
      canvas.width = 512;
      canvas.height = 640;
      const ctx = canvas.getContext("2d");
      const texture = new THREE13.CanvasTexture(canvas);
      texture.colorSpace = THREE13.SRGBColorSpace;
      const cardMat = new THREE13.MeshBasicMaterial({
        map: texture,
        transparent: true,
        opacity: 0.94,
        side: THREE13.DoubleSide,
        depthWrite: false
      });
      const cardMesh = new THREE13.Mesh(planeGeo, cardMat);
      group.add(cardMesh);
      const frameMat = new THREE13.MeshBasicMaterial({
        color: CARD_COLORS[i],
        transparent: true,
        opacity: 0.95
      });
      const frame = new THREE13.LineSegments(frameGeo, frameMat);
      group.add(frame);
      const beaconMat = new THREE13.MeshBasicMaterial({
        color: CARD_COLORS[i],
        transparent: true,
        opacity: 0.55,
        blending: THREE13.AdditiveBlending,
        depthWrite: false
      });
      const beacon = new THREE13.Mesh(beaconGeo, beaconMat);
      beacon.position.set(0, -2.55, 0);
      group.add(beacon);
      group.position.set(0, POOL_PARK_Y, 0);
      group.visible = false;
      scene.add(group);
      this.slots.push({
        group,
        laneX: CARD_LANE_XS[i],
        upgrade: null,
        canvas,
        ctx,
        texture,
        frameMat,
        beaconMat
      });
    }
  }
  isActive() {
    return this.active;
  }
  deploy(choices) {
    this.active = true;
    this.cardZ = -34;
    this.elapsed = 0;
    for (let i = 0; i < 3; i++) {
      const slot = this.slots[i];
      const upg = choices[i] ?? choices[0] ?? null;
      slot.upgrade = upg;
      if (upg) {
        this.drawCardFace(slot, upg, i);
        slot.group.position.set(slot.laneX, 2.75, this.cardZ);
        slot.group.rotation.set(0, 0, 0);
        slot.group.scale.setScalar(1);
        slot.group.visible = true;
      } else {
        slot.group.visible = false;
        slot.group.position.set(0, POOL_PARK_Y, 0);
      }
    }
  }
  drawCardFace(slot, upg, idx) {
    const { ctx, canvas } = slot;
    const accent = idx === 0 ? "#00f5ff" : idx === 1 ? "#ffd426" : "#ff3ad4";
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    grad.addColorStop(0, "rgba(6, 18, 42, 0.92)");
    grad.addColorStop(1, "rgba(12, 8, 32, 0.88)");
    ctx.fillStyle = grad;
    ctx.fillRect(10, 10, canvas.width - 20, canvas.height - 20);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 8;
    ctx.strokeRect(14, 14, canvas.width - 28, canvas.height - 28);
    ctx.fillStyle = accent;
    ctx.fillRect(36, 38, canvas.width - 72, 54);
    ctx.fillStyle = "#071022";
    ctx.font = 'bold 30px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = "center";
    ctx.fillText(`LANE ${idx + 1} // OVERCLOCK`, canvas.width / 2, 75);
    ctx.fillStyle = accent;
    ctx.font = 'bold 26px "Segoe UI", Arial, sans-serif';
    ctx.fillText(upg.tag.toUpperCase(), canvas.width / 2, 145);
    ctx.fillStyle = "#ffffff";
    ctx.font = 'bold 42px "Segoe UI", Arial, sans-serif';
    const nameWords = upg.name.toUpperCase().split(" ");
    let line = "";
    let y = 215;
    for (const w of nameWords) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > 420 && line) {
        ctx.fillText(line, canvas.width / 2, y);
        line = w;
        y += 50;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, canvas.width / 2, y);
    ctx.fillStyle = "#d8f3ff";
    ctx.font = '600 28px "Segoe UI", Arial, sans-serif';
    const descWords = upg.description.split(" ");
    line = "";
    y = 355;
    for (const w of descWords) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > 420 && line) {
        ctx.fillText(line, canvas.width / 2, y);
        line = w;
        y += 38;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, canvas.width / 2, y);
    ctx.fillStyle = accent;
    ctx.font = 'bold 26px "Segoe UI", Arial, sans-serif';
    ctx.fillText("DRIFT INTO LANE TO CLAIM", canvas.width / 2, 585);
    slot.texture.needsUpdate = true;
  }
  /**
   * Advances the 3 floating 3D holographic cards smoothly down the highway lanes.
   * Returns the selected OverclockUpgradeId when the player drifts through a card!
   */
  update(dt, playerX, playerZ) {
    if (!this.active) return null;
    this.elapsed += dt;
    this.cardZ += 7.8 * dt;
    let closestSlot = null;
    let closestDx = Infinity;
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (!slot.upgrade) continue;
      const dx = Math.abs(playerX - slot.laneX);
      const isHighlighted = dx < 2.8;
      const bob = Math.sin(this.elapsed * 3.6 + i * 1.4) * 0.22;
      slot.group.position.set(slot.laneX, 2.75 + bob, this.cardZ);
      slot.group.rotation.y = Math.sin(this.elapsed * 1.5 + i) * 0.14;
      const targetScale = isHighlighted ? 1.14 : 0.96;
      slot.group.scale.lerp(new THREE13.Vector3(targetScale, targetScale, targetScale), Math.min(1, dt * 10));
      slot.beaconMat.opacity = isHighlighted ? 0.9 : 0.42;
      if (dx < closestDx) {
        closestDx = dx;
        closestSlot = slot;
      }
    }
    if (this.cardZ >= playerZ - 2 && closestSlot && closestSlot.upgrade) {
      const pickedId = closestSlot.upgrade.id;
      const laneX = closestSlot.laneX;
      this.clear();
      return { pickedId, laneX };
    }
    return null;
  }
  clear() {
    this.active = false;
    for (const slot of this.slots) {
      slot.upgrade = null;
      slot.group.visible = false;
      slot.group.position.set(0, POOL_PARK_Y, 0);
    }
  }
};

// src/sectorBossRigs.ts
import * as THREE14 from "three";
var bossObsidianMat = new THREE14.MeshStandardMaterial({
  color: 1449262,
  metalness: 0.88,
  roughness: 0.26,
  emissive: 396054,
  emissiveIntensity: 0.32
});
var bossTitaniumMat = new THREE14.MeshStandardMaterial({
  color: 2766413,
  metalness: 0.86,
  roughness: 0.28
});
var rimCyanEdgeMat = new THREE14.LineBasicMaterial({
  color: 6090495,
  transparent: true,
  opacity: 0.8
});
var attackMagentaMat = new THREE14.MeshBasicMaterial({
  color: new THREE14.Color(16719502).multiplyScalar(1.8),
  toneMapped: false,
  transparent: true,
  opacity: 0.88,
  blending: THREE14.AdditiveBlending,
  depthWrite: false
});
var weakAmberMat = new THREE14.MeshBasicMaterial({
  color: new THREE14.Color(16752152).multiplyScalar(2),
  toneMapped: false
});
function addRimEdges(mesh, colorHex = 6090495) {
  const mat = colorHex === 6090495 ? rimCyanEdgeMat : new THREE14.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.85 });
  mesh.add(new THREE14.LineSegments(new THREE14.EdgesGeometry(mesh.geometry, 26), mat));
}
function buildBossRimLightRig(scene) {
  const group = new THREE14.Group();
  const target = new THREE14.Object3D();
  target.position.set(0, 4.5, -22);
  scene.add(target);
  const leftRim = new THREE14.PointLight(8975615, 0, 46, 1.2);
  leftRim.position.set(-14, 10, -14);
  const rightRim = new THREE14.PointLight(16731558, 0, 46, 1.2);
  rightRim.position.set(14, 9, -14);
  group.add(leftRim, rightRim);
  scene.add(group);
  return { group, leftRim, rightRim, target };
}
function buildDreadnoughtMk1Rig() {
  const root = new THREE14.Group();
  const spine = new THREE14.Mesh(new THREE14.BoxGeometry(5.6, 2.8, 7.6), bossObsidianMat);
  spine.position.set(0, 4.6, 0);
  addRimEdges(spine, 6090495);
  root.add(spine);
  const bridge = new THREE14.Mesh(new THREE14.BoxGeometry(3.2, 1.6, 3), bossTitaniumMat);
  bridge.position.set(0, 6.6, -1.2);
  addRimEdges(bridge, 6090495);
  root.add(bridge);
  for (const s of [-1, 1]) {
    const wing = new THREE14.Mesh(new THREE14.BoxGeometry(4.8, 1.25, 4.4), bossTitaniumMat);
    wing.position.set(s * 4.9, 4.2, -0.3);
    wing.rotation.z = s * -0.08;
    addRimEdges(wing, 6090495);
    root.add(wing);
    const emitter = new THREE14.Mesh(new THREE14.BoxGeometry(0.95, 0.45, 1.6), attackMagentaMat);
    emitter.position.set(s * 6.6, 3.7, 1.5);
    root.add(emitter);
  }
  const leftBowPlate = new THREE14.Group();
  const lMesh = new THREE14.Mesh(new THREE14.BoxGeometry(3.1, 2.6, 2.2), bossObsidianMat);
  lMesh.position.set(-1.6, 4.5, 3.4);
  addRimEdges(lMesh, 3718648);
  leftBowPlate.add(lMesh);
  const rightBowPlate = new THREE14.Group();
  const rMesh = new THREE14.Mesh(new THREE14.BoxGeometry(3.1, 2.6, 2.2), bossObsidianMat);
  rMesh.position.set(1.6, 4.5, 3.4);
  addRimEdges(rMesh, 3718648);
  rightBowPlate.add(rMesh);
  root.add(leftBowPlate, rightBowPlate);
  const centralCore = new THREE14.Mesh(new THREE14.OctahedronGeometry(1.55, 1), weakAmberMat.clone());
  centralCore.position.set(0, 4.4, 2.45);
  centralCore.visible = false;
  root.add(centralCore);
  const sweepingLances = [];
  const lanceGeo = new THREE14.CylinderGeometry(0.18, 0.24, 34, 8);
  lanceGeo.rotateX(Math.PI / 2);
  for (const s of [-1, 1]) {
    const beam = new THREE14.Mesh(lanceGeo, attackMagentaMat.clone());
    beam.position.set(s * 6.2, 3.6, 17.5);
    beam.visible = false;
    root.add(beam);
    sweepingLances.push(beam);
  }
  const hullSlabs = [];
  const slabGeo = new THREE14.BoxGeometry(2.4, 0.55, 2.8);
  for (let i = 0; i < 8; i++) {
    const slab = new THREE14.Mesh(slabGeo, i % 2 === 0 ? bossObsidianMat : bossTitaniumMat);
    addRimEdges(slab, 16755224);
    slab.visible = false;
    root.add(slab);
    hullSlabs.push({
      mesh: slab,
      vel: new THREE14.Vector3((i - 3.5) * 3.8, 3.5 + i % 3 * 2.4, 4.5 + i % 2 * 3),
      rotVel: new THREE14.Vector3(2.8 + i * 0.4, 3.4 - i * 0.3, 2.1 + i * 0.2)
    });
  }
  return { root, leftBowPlate, rightBowPlate, centralCore, sweepingLances, hullSlabs, shattered: false };
}
function buildLeviathanSerpentRig() {
  const root = new THREE14.Group();
  const segments = [];
  const dorsalNodes = [];
  const dorsalMats = [];
  const segGeo = new THREE14.CylinderGeometry(1.55, 1.72, 2.45, 6);
  segGeo.rotateX(Math.PI / 2);
  for (let i = 0; i < 12; i++) {
    const segGroup = new THREE14.Group();
    const scale = i === 0 ? 1.28 : 1.08 - i * 0.035;
    const armor = new THREE14.Mesh(segGeo, i % 2 === 0 ? bossObsidianMat : bossTitaniumMat);
    armor.scale.setScalar(scale);
    addRimEdges(armor, i === 0 ? 16719502 : 6090495);
    segGroup.add(armor);
    if (i === 0) {
      for (const s of [-1, 1]) {
        const jaw = new THREE14.Mesh(new THREE14.ConeGeometry(0.48, 2.8, 4).rotateX(Math.PI / 2), bossTitaniumMat);
        jaw.position.set(s * 1.15, -0.1, 2.1);
        jaw.rotation.y = s * -0.22;
        addRimEdges(jaw, 16719502);
        segGroup.add(jaw);
      }
    }
    const dMat = new THREE14.MeshBasicMaterial({
      color: new THREE14.Color(16749586).multiplyScalar(1.9),
      toneMapped: false,
      transparent: true,
      opacity: 0.25
    });
    const dorsal = new THREE14.Mesh(new THREE14.OctahedronGeometry(0.75 * scale, 0), dMat);
    dorsal.position.set(0, 1.55 * scale, 0);
    segGroup.add(dorsal);
    root.add(segGroup);
    segments.push(segGroup);
    dorsalNodes.push(dorsal);
    dorsalMats.push(dMat);
  }
  return { root, segments, dorsalNodes, dorsalMats };
}
function buildHyperionCitadelRig() {
  const root = new THREE14.Group();
  const outerRing = new THREE14.Group();
  outerRing.position.set(0, 11.4, 0);
  const outerTorus = new THREE14.Mesh(new THREE14.TorusGeometry(9.6, 1.05, 6, 18), bossObsidianMat);
  addRimEdges(outerTorus, 6090495);
  outerRing.add(outerTorus);
  const outerLocks = [];
  for (let i = 0; i < 6; i++) {
    const ang = i / 6 * Math.PI * 2;
    const pylon = new THREE14.Mesh(new THREE14.BoxGeometry(2.2, 2.4, 3), bossTitaniumMat);
    pylon.position.set(Math.cos(ang) * 9.6, Math.sin(ang) * 9.6, 0);
    pylon.rotation.z = ang;
    addRimEdges(pylon, 6090495);
    outerRing.add(pylon);
    if (i < 3) {
      const lock = new THREE14.Mesh(new THREE14.OctahedronGeometry(1.15, 0), weakAmberMat.clone());
      lock.position.set(Math.cos(ang) * 8.4, Math.sin(ang) * 8.4, 1.4);
      outerRing.add(lock);
      outerLocks.push(lock);
    }
  }
  root.add(outerRing);
  const midRing = new THREE14.Group();
  midRing.position.set(0, 11.4, 0.8);
  const midTorus = new THREE14.Mesh(new THREE14.TorusGeometry(6.2, 0.8, 6, 12), bossTitaniumMat);
  addRimEdges(midTorus, 16719502);
  midRing.add(midTorus);
  const shutters = [];
  for (let i = 0; i < 5; i++) {
    const ang = i / 5 * Math.PI * 2;
    const shutter = new THREE14.Mesh(new THREE14.BoxGeometry(2.2, 1.3, 0.9), bossObsidianMat);
    shutter.position.set(Math.cos(ang) * 6.2, Math.sin(ang) * 6.2, 1.1);
    shutter.rotation.z = ang;
    addRimEdges(shutter, 16755224);
    midRing.add(shutter);
    shutters.push(shutter);
  }
  root.add(midRing);
  const canyonWalls = new THREE14.Group();
  canyonWalls.position.set(0, 6.2, 2.2);
  for (const s of [-1, 1]) {
    const wall = new THREE14.Mesh(new THREE14.BoxGeometry(1.8, 5.8, 7.2), bossObsidianMat);
    wall.position.set(s * 3.8, 0, 0);
    addRimEdges(wall, 16719502);
    canyonWalls.add(wall);
  }
  root.add(canyonWalls);
  const coreMesh = new THREE14.Mesh(new THREE14.IcosahedronGeometry(2.4, 1), weakAmberMat.clone());
  coreMesh.position.set(0, 10.6, -0.5);
  root.add(coreMesh);
  return { root, outerRing, midRing, shutters, outerLocks, coreMesh, canyonWalls, rotationHalted: false };
}
function buildSingularityOmegaRig() {
  const root = new THREE14.Group();
  const facets = [];
  const facetGeo = new THREE14.BoxGeometry(2.3, 2.3, 2.3);
  for (let i = 0; i < 12; i++) {
    const m = new THREE14.Mesh(facetGeo, i % 2 === 0 ? bossObsidianMat : bossTitaniumMat);
    addRimEdges(m, i % 3 === 0 ? 16719502 : 6090495);
    m.position.set(0, 6.5, 0);
    root.add(m);
    facets.push(m);
  }
  const starCore = new THREE14.Mesh(new THREE14.IcosahedronGeometry(2.6, 1), weakAmberMat.clone());
  starCore.position.set(0, 6.5, 0);
  const starHalo = new THREE14.Mesh(
    new THREE14.TorusGeometry(4.2, 0.22, 6, 24),
    new THREE14.MeshBasicMaterial({ color: new THREE14.Color(62975).multiplyScalar(1.8), toneMapped: false })
  );
  starCore.add(starHalo);
  root.add(starCore);
  const pinchGridLasers = [];
  const hBeamGeo = new THREE14.CylinderGeometry(0.14, 0.14, 24, 6).rotateZ(Math.PI / 2);
  for (let i = 0; i < 3; i++) {
    const beam = new THREE14.Mesh(hBeamGeo, attackMagentaMat.clone());
    beam.position.set(0, 1.4 + i * 2.2, 9.5);
    beam.visible = false;
    root.add(beam);
    pinchGridLasers.push(beam);
  }
  return {
    root,
    facets,
    starCore,
    pinchGridLasers,
    currentForm: "cube_fortress",
    formTimer: 7.5
  };
}

// src/game.ts
init_sectors();
init_sectorHologram();
var DECK_HALF_WIDTH = 9.2;
var PLAYER_Y_MIN = 0.22;
var PLAYER_Y_MAX = 4.4;
var PLAYER_DEFAULT_Z = 8.4;
var PLAYER_Z_MIN = 1.8;
var PLAYER_Z_MAX = 12.2;
var PLAYER_HEIGHT_STANDING = 1.8;
var PLAYER_HEIGHT_DUCKING = 1.8 * 0.55;
var PLAYER_MOVE_SPEED = 18.5;
var PLAYER_VERTICAL_SPEED = 15;
var PLAYER_DEPTH_SPEED = 16;
var DODGE_SPEED = 36;
var DODGE_DURATION = 0.45;
var DODGE_COOLDOWN = 0.68;
var GRAZE_DISTANCE_METERS = 0.8;
var MAX_COMBO_MULTIPLIER = 24;
var SHIELD_RECHARGE_TIME = 5.5;
var SHIELD_BASE_MAX_CHARGES = 2;
var SHIELD_PULSE_DURATION = 0.28;
var SHIELD_PULSE_COOLDOWN = 1.15;
var RAIL_CHARGE_TIME = 0.92;
var RAIL_MIN_FIRE_CHARGE = 0.85;
var BLASTER_COOLDOWN = 0.155;
var SPREAD_COOLDOWN = 0.15;
var SPREAD_HEAT_DURATION = 5;
var SPREAD_COOLDOWN_DURATION = 10;
var SPREAD_PASSIVE_COOL_RATE = 0.35;
var SPREAD_VENT_MIN_HEAT = 0.8;
var SPREAD_VENT_MAX_HEAT = 0.99;
var SPREAD_BOLT_DAMAGE = 1.15;
var SPREAD_BOLT_HOMING_RATE = 3.8;
var MAX_LIVES = 3;
var BOSS_TIME_LIMIT = 45;
var ENEMY_PROXIMITY_BUFFER = 1.45;
var ENEMY_DETECT_EXTRA = 2;
var ENEMY_MIN_HARD_GAP = 0.75;
var ENEMY_BOLT_TURN_RATE = 0.92;
var ENEMY_BOLT_MAX_TURN_RATE = 1.12;
var ENEMY_BOLT_HOMING_CUTOFF_Z = 5.5;
var ENEMY_BOLT_HOMING_BREAK_DIST = 7.8;
var ENEMY_MISSILE_TURN_RATE = 1.05;
var ENEMY_MISSILE_BREAK_DIST = 7.5;
var ENEMY_MISSILE_CUTOFF_Z = 5.2;
var MAX_ENEMY_BOLTS = 24;
var WAVES_PER_SECTOR = 3;
var PITCH_TILT_TABLE = {
  neutral: 8,
  duck: 24,
  jumpLaunch: -14,
  apex: 0,
  diveTouchdown: 10,
  railRecoilKick: -12
  // Sharp -12° pitch kickback on Rail Gun fire
};
var BANK_TILT_TABLE = {
  strafeMaxDeg: 22,
  driftDeg: 24
};
var RAIL_RECOIL_DURATION = 0.25;
var ChromaticAberrationShader = {
  uniforms: {
    tDiffuse: { value: null },
    uAmount: { value: 0 }
  },
  vertexShader: (
    /* glsl */
    `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `
  ),
  fragmentShader: (
    /* glsl */
    `
    uniform sampler2D tDiffuse;
    uniform float uAmount;
    varying vec2 vUv;
    void main() {
      if (uAmount <= 0.0001) {
        gl_FragColor = texture2D(tDiffuse, vUv);
        return;
      }
      vec2 dir = vUv - vec2(0.5);
      vec2 off = dir * uAmount;
      float r = texture2D(tDiffuse, vUv + off).r;
      float g = texture2D(tDiffuse, vUv).g;
      float b = texture2D(tDiffuse, vUv - off).b;
      gl_FragColor = vec4(r, g, b, 1.0);
    }
  `
  )
};
var TitanDriftGame = class {
  canvas;
  renderer;
  scene;
  camera;
  composer;
  bloomPass;
  chromaPass;
  chromaTimer = 0;
  timer = new THREE15.Timer();
  assets;
  audio;
  onStateChange;
  deviceLevelPack;
  activeLevelDef;
  levelPools;
  environmentPools;
  vfxPool;
  unitPool;
  modularEnemies;
  floatingOverclockCards;
  modularSpawnTimer = 2.6;
  modularCycleIdx = 0;
  // World environment
  deckMesh;
  deckColorTex;
  deckNormalTex;
  deckRoughTex;
  hexCircuitTex;
  flankProps = [];
  midgroundTowers = [];
  cargoBarges = [];
  dysonRings = [];
  sectorAccentMats = [];
  hologramPool;
  skyDomeMat;
  starfield;
  ionStreaks;
  ionStreakData = new Float32Array(0);
  dirLight;
  playerSpotLight;
  playerSpotTarget;
  hoverBounceLight;
  closeRangeRimLight;
  bossRimLights;
  bossRecoilTilt = 0;
  // Player rig & visual FX
  playerGroup;
  playerModel;
  shieldBubble;
  shieldMaterial;
  shieldRippleTimer = 0;
  shieldRippleDuration = 0.85;
  railChargeRing;
  altitudeRing;
  altitudeTether;
  aimReticleGroup;
  aimReticleOuter;
  aimLine;
  thrusterFlames = [];
  lateralThrusterFlares = [];
  dorsalHeatVents = [];
  wingmanGroups = [];
  wingmanFireTimer = 0;
  // Shared geometries & materials for projectiles/VFX
  boltGeo = new THREE15.BoxGeometry(0.18, 0.18, 1.55);
  boltMat = new THREE15.MeshBasicMaterial({ color: 62975 });
  lanceGeo = new THREE15.BoxGeometry(0.28, 0.28, 2.8);
  lanceMat = new THREE15.MeshBasicMaterial({ color: 10288383 });
  spreadBoltGeo = new THREE15.BoxGeometry(0.22, 0.18, 1.85);
  spreadBoltMat = new THREE15.MeshBasicMaterial({ color: 62975 });
  enemyBoltCoreGeo = new THREE15.ConeGeometry(0.28, 1.18, 4).rotateX(Math.PI / 2);
  enemyBoltCoreMat = new THREE15.MeshBasicMaterial({ color: 16719482 });
  enemyBoltInnerGeo = new THREE15.OctahedronGeometry(0.2, 0);
  enemyBoltInnerMat = new THREE15.MeshBasicMaterial({ color: 16773370 });
  enemyBoltRingGeo = new THREE15.RingGeometry(0.42, 0.54, 4);
  enemyBoltRingMat = new THREE15.MeshBasicMaterial({ color: 16762916, side: THREE15.DoubleSide });
  sparkGeo = new THREE15.OctahedronGeometry(0.26, 0);
  shockGeo = new THREE15.SphereGeometry(1, 14, 10);
  hexRingGeo = new THREE15.RingGeometry(0.65, 1, 6);
  // Simulation & 5-Sector progression state
  screen = "title";
  score = 0;
  highScore = 0;
  bestWave = 1;
  lives = MAX_LIVES;
  wave = 1;
  sector = 1;
  waveInSector = 1;
  sectorBannerTimer = 0;
  currentSectorCfg;
  rusherSpawnedThisWave = false;
  waveElapsed = 0;
  activeUpgrades = /* @__PURE__ */ new Set();
  pendingUpgrades = [];
  combo = 1;
  comboTimer = 0;
  waveKillsRequired = 10;
  waveKills = 0;
  spawnTimer = 0.25;
  laserHazardTimer = 4.2;
  lastHazardKind = null;
  nextEntityId = 1;
  // Player state
  playerPos = new THREE15.Vector3(0, 0, PLAYER_DEFAULT_Z);
  playerVel = new THREE15.Vector3();
  playerPitchRad = -THREE15.MathUtils.degToRad(8);
  railRecoilTimer = 0;
  playerTargetQuat = new THREE15.Quaternion();
  playerTargetEuler = new THREE15.Euler(0, 0, 0, "YXZ");
  ducking = false;
  dodgeTimer = 0;
  dodgeCooldown = 0;
  grazeWindowTimer = 0;
  grazedObjects = /* @__PURE__ */ new WeakSet();
  railCapacitor = 0;
  driftLeftEmitterWorld = new THREE15.Vector3();
  driftRightEmitterWorld = new THREE15.Vector3();
  dodgeVec = new THREE15.Vector3(1, 0, 0);
  // Zero-GC scratch objects for FOV frustum culling & rapid-fire weapon spread
  cameraFrustum = new THREE15.Frustum();
  projScreenMatrix = new THREE15.Matrix4();
  spreadOrigin = new THREE15.Vector3();
  spreadDir = new THREE15.Vector3();
  spreadWorldUp = new THREE15.Vector3(0, 1, 0);
  spreadRight = new THREE15.Vector3();
  spreadUp = new THREE15.Vector3();
  spreadFanDir = new THREE15.Vector3();
  spreadToTarget = new THREE15.Vector3();
  spreadConeTargets = [];
  invulnTimer = 0;
  shieldReady = true;
  shieldMaxCharges = SHIELD_BASE_MAX_CHARGES;
  shieldCharges = SHIELD_BASE_MAX_CHARGES;
  shieldRechargeTimer = 0;
  shieldPulseTimer = 0;
  shieldPulseCooldown = 0;
  blasterTimer = 0;
  spreadHeat = 0;
  spreadOverheated = false;
  spreadCooldownTimer = 0;
  railCharging = false;
  railCharge = 0;
  autoFire = true;
  aimWorld = new THREE15.Vector3(0, 1.5, -24);
  aimNdc = new THREE15.Vector2(0, 0.08);
  pointerActive = false;
  projectilesDestroyed = 0;
  deflectedBoltsCount = 0;
  thermalVentsTriggered = 0;
  isMobileViewport = false;
  // Juice: hitstop, shake
  hitstopTimer = 0;
  shakeIntensity = 0;
  gameOverReason = "";
  elapsed = 0;
  // Active entities (all backed by LevelPoolBundle / VfxPool / ProceduralUnitPool and parked at y = -10000 when inactive)
  playerBolts = [];
  enemyBolts = [];
  enemies = [];
  laserHazards = [];
  boss = null;
  // Prompt d: Pooled procedural units modeled directly from Nano Banana 3 concept PNGs (zero clipping, zero runtime allocs)
  railStriders = [];
  aegisTanks = [];
  heliosArtilleries = [];
  twinValkyriesRig = null;
  dreadnoughtMk1Rig = null;
  leviathanRig = null;
  hyperionRig = null;
  omegaRig = null;
  dreadnoughtPhase = 1;
  bossHiddenChildren = [];
  unitShowcaseTimer = 1.2;
  unitCycleIdx = 0;
  valkyrieSweepZ = -14;
  valkyrieSweepY = 1.3;
  dopplerPlayedHazards = /* @__PURE__ */ new WeakSet();
  // Input state
  keys = /* @__PURE__ */ new Set();
  mouseLeftDown = false;
  mouseRightDown = false;
  touchMoveVec = new THREE15.Vector2(0, 0);
  touchAimInput = new THREE15.Vector2(0, 0);
  touchAimActive = false;
  aimFineOffset = new THREE15.Vector2(0, 0);
  gamepadMoveVec = new THREE15.Vector2(0, 0);
  gamepadMoveZ = 0;
  touchRailHeld = false;
  touchFireHeld = false;
  gamepadPrevDodge = false;
  gamepadPrevPulse = false;
  // Lifecycle
  disposed = false;
  unsubAutoSave = () => {
  };
  hudEmitAccum = 0;
  resizeHandler;
  // Reusable scratch math objects (zero per-frame GC allocations)
  raycaster = new THREE15.Raycaster();
  aimPlane = new THREE15.Plane(new THREE15.Vector3(0, 0, 1), 24);
  tmpVec = new THREE15.Vector3();
  tmpVec2 = new THREE15.Vector3();
  tmpVec3 = new THREE15.Vector3();
  tmpVec4 = new THREE15.Vector3();
  tmpVec5 = new THREE15.Vector3();
  tmpVec6 = new THREE15.Vector3();
  tmpVec7 = new THREE15.Vector3();
  tmpWorldUp = new THREE15.Vector3(0, 1, 0);
  tmpQuatInv = new THREE15.Quaternion();
  sepTargetsPool = Array.from({ length: 24 }, () => new THREE15.Vector3());
  constructor(canvas, assets, audio, onStateChange, deviceLevelPack) {
    this.canvas = canvas;
    this.assets = assets;
    this.audio = audio;
    this.onStateChange = onStateChange;
    this.deviceLevelPack = deviceLevelPack;
    this.activeLevelDef = deviceLevelPack.getLevel(1);
    this.currentSectorCfg = this.activeLevelDef.sector;
    this.deckColorTex = assets.deckColor;
    this.deckNormalTex = assets.deckNormal;
    this.deckRoughTex = assets.deckRoughness;
    this.hexCircuitTex = assets.pbr.hexCircuitEmissive;
    this.renderer = new THREE15.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: "high-performance"
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.activeLevelDef.tuning.dprCap));
    this.renderer.outputColorSpace = THREE15.SRGBColorSpace;
    this.renderer.toneMapping = THREE15.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.14;
    const enableShadows = this.deviceLevelPack.deviceType === "desktop";
    this.renderer.shadowMap.enabled = enableShadows;
    this.renderer.shadowMap.type = THREE15.PCFShadowMap;
    this.scene = new THREE15.Scene();
    this.scene.background = new THREE15.Color(this.currentSectorCfg.bgColor);
    this.scene.fog = new THREE15.FogExp2(this.currentSectorCfg.fogColor, this.currentSectorCfg.fogDensity);
    this.camera = new THREE15.PerspectiveCamera(this.activeLevelDef.tuning.cameraFovLandscape, 16 / 9, 0.4, 280);
    this.camera.position.set(
      0,
      this.activeLevelDef.tuning.cameraBaseHeight,
      PLAYER_DEFAULT_Z + this.activeLevelDef.tuning.cameraBehindDist
    );
    this.camera.lookAt(0, 0.2, -14);
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE15.Vector2(960, 540),
      Math.min(0.68, this.activeLevelDef.tuning.bloomStrength),
      0.28,
      1.18
      // Strict luminance threshold > 1.15 keeps PBR surfaces, HUD, and starfield razor-sharp!
    );
    this.composer.addPass(this.bloomPass);
    this.chromaPass = new ShaderPass(ChromaticAberrationShader);
    this.chromaPass.enabled = false;
    this.composer.addPass(this.chromaPass);
    this.composer.addPass(new OutputPass());
    this.buildLights();
    this.bossRimLights = buildBossRimLightRig(this.scene);
    this.bossRimLights.leftRim.intensity = 0;
    this.bossRimLights.rightRim.intensity = 0;
    this.buildEnvironment();
    this.activateLevelPool(1);
    this.vfxPool = new VfxPool(this.scene);
    this.unitPool = new ProceduralUnitPool(this.scene);
    this.modularEnemies = new ModularEnemyManager(this.scene, this.audio, {
      spawnBurst: (x, y, z, color, count, speed) => this.vfxPool.spawnBurst(x, y, z, color, count, speed),
      spawnExplosion: (x, y, z, color, radius) => this.vfxPool.spawnExplosion(x, y, z, color, radius),
      spawnHexDisintegration: (x, y, z, color) => this.vfxPool.spawnHexDisintegration(x, y, z, color),
      addScore: (base) => this.addScore(base),
      onKill: () => {
        this.waveKills++;
        this.incrementCombo();
      },
      damagePlayer: (pos, source) => this.hitPlayer(pos, source),
      addSpreadHeat: (amount) => {
        if (!this.spreadOverheated) {
          this.spreadHeat = Math.min(0.98, this.spreadHeat + amount);
        }
      },
      fireEnemyBolt: (origin, speed, turnRate) => this.fireEnemyBolt(origin, speed, turnRate)
    });
    this.floatingOverclockCards = new FloatingOverclockCards(this.scene);
    this.buildHologramPool();
    this.buildPlayer();
    try {
      this.renderer.compile(this.scene, this.camera);
    } catch {
    }
    this.resizeHandler = () => this.handleResize();
    window.addEventListener("resize", this.resizeHandler);
    this.canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
    });
    this.handleResize();
    this.hydrateSave();
    this.emitState();
    this.startLoop();
  }
  createPoolBuildContext() {
    return {
      scene: this.scene,
      assets: this.assets,
      boltGeo: this.boltGeo,
      boltMat: this.boltMat,
      spreadBoltGeo: this.spreadBoltGeo,
      spreadBoltMat: this.spreadBoltMat,
      lanceGeo: this.lanceGeo,
      lanceMat: this.lanceMat,
      enemyBoltCoreGeo: this.enemyBoltCoreGeo,
      enemyBoltCoreMat: this.enemyBoltCoreMat,
      enemyBoltInnerGeo: this.enemyBoltInnerGeo,
      enemyBoltInnerMat: this.enemyBoltInnerMat,
      enemyBoltRingGeo: this.enemyBoltRingGeo,
      enemyBoltRingMat: this.enemyBoltRingMat,
      sectorAccentMats: this.sectorAccentMats
    };
  }
  activateLevelPool(sectorNumber) {
    const levelDef = this.deviceLevelPack.getLevel(Math.max(1, sectorNumber));
    if (!this.levelPools) {
      this.levelPools = createLevelPoolForDevice(
        5,
        this.deviceLevelPack.deviceType,
        this.createPoolBuildContext()
      );
    } else {
      this.clearEntities();
      this.levelPools.parkAll();
      this.flankProps = [];
      this.midgroundTowers = [];
      this.cargoBarges = [];
    }
    this.levelPools.setActiveSector(levelDef.levelName, levelDef.poolFile);
    const envCfg = levelDef.images.proceduralEnvironment;
    const flankCap = this.deviceLevelPack.deviceType === "desktop" ? Math.min(envCfg.flankCount, 2) : 0;
    for (let i = 0; i < flankCap; i++) {
      const prop = this.levelPools.flankPropPool.acquire();
      prop.group.position.set(0, 0, 14 - i * 48);
      this.flankProps.push(prop);
    }
    const bargeCap = this.deviceLevelPack.deviceType === "mobile" ? 1 : Math.min(envCfg.bargeCount, 2);
    for (let i = 0; i < bargeCap; i++) {
      const barge = this.levelPools.bargePropPool.acquire();
      const side = i % 2 === 0 ? -1 : 1;
      barge.group.position.set(side * (23 + i * 3.5), 11 + i * 3.2, -25 - i * 32);
      this.cargoBarges.push(barge);
    }
  }
  /**
   * Instantiates the dedicated HologramAnimationPool completely separately from the
   * gameplay graphics pools (characters, projectiles, environment) and pre-warms its GPU shaders.
   */
  buildHologramPool() {
    this.hologramPool = createHologramPoolForDevice(
      this.scene,
      this.deviceLevelPack.deviceType,
      this.activeLevelDef.hologramPool
    );
    this.hologramPool.prewarmGpu(this.renderer, this.camera);
  }
  async hydrateSave() {
    const data = await loadSaveData();
    this.highScore = Math.max(this.highScore, data.highScore);
    this.bestWave = Math.max(this.bestWave, data.bestWave);
    if (data.muted) {
      this.audio.setMuted(true);
    }
    this.unsubAutoSave = registerAutoSave(() => ({
      schemaVersion: 1,
      highScore: this.highScore,
      bestWave: this.bestWave,
      muted: this.audio.isMuted()
    }));
    this.emitState();
  }
  saveProgress() {
    persistSaveData({
      schemaVersion: 1,
      highScore: this.highScore,
      bestWave: this.bestWave,
      muted: this.audio.isMuted()
    });
  }
  buildLights() {
    const pmrem = new THREE15.PMREMGenerator(this.renderer);
    const envScene = new THREE15.Scene();
    envScene.background = new THREE15.Color(792107);
    const overheadStripMat = new THREE15.MeshBasicMaterial({ color: 15136511 });
    const cyanRimMat = new THREE15.MeshBasicMaterial({ color: 5433599 });
    const violetRimMat = new THREE15.MeshBasicMaterial({ color: 10906879 });
    const deckBounceMat = new THREE15.MeshBasicMaterial({ color: 2509688 });
    const topStrip1 = new THREE15.Mesh(new THREE15.PlaneGeometry(24, 6), overheadStripMat);
    topStrip1.position.set(0, 14, 4);
    topStrip1.rotation.x = Math.PI / 2;
    envScene.add(topStrip1);
    const topStrip2 = new THREE15.Mesh(new THREE15.PlaneGeometry(18, 4), cyanRimMat);
    topStrip2.position.set(-12, 10, 10);
    topStrip2.lookAt(0, 0, 0);
    envScene.add(topStrip2);
    const sideStripR = new THREE15.Mesh(new THREE15.PlaneGeometry(18, 4.5), overheadStripMat);
    sideStripR.position.set(14, 7, 8);
    sideStripR.lookAt(0, 0, 0);
    envScene.add(sideStripR);
    const sideStripL = new THREE15.Mesh(new THREE15.PlaneGeometry(16, 4), violetRimMat);
    sideStripL.position.set(-15, 5, -6);
    sideStripL.lookAt(0, 0, 0);
    envScene.add(sideStripL);
    const frontFill = new THREE15.Mesh(new THREE15.PlaneGeometry(20, 8), cyanRimMat);
    frontFill.position.set(0, 5, 16);
    frontFill.lookAt(0, 0, 0);
    envScene.add(frontFill);
    const floorBounce = new THREE15.Mesh(new THREE15.PlaneGeometry(30, 30), deckBounceMat);
    floorBounce.position.set(0, -10, 0);
    floorBounce.rotation.x = -Math.PI / 2;
    envScene.add(floorBounce);
    const envRT = pmrem.fromScene(envScene, 0.035);
    setGunshipEnvMap(envRT.texture);
    pmrem.dispose();
    const hemi = new THREE15.HemisphereLight(9361151, 1450557, 1.85);
    this.scene.add(hemi);
    this.dirLight = new THREE15.DirectionalLight(15660799, 2.35);
    this.dirLight.position.set(12, 28, 18);
    this.dirLight.castShadow = this.deviceLevelPack.deviceType === "desktop";
    this.dirLight.shadow.mapSize.set(512, 512);
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 90;
    this.dirLight.shadow.camera.left = -22;
    this.dirLight.shadow.camera.right = 22;
    this.dirLight.shadow.camera.top = 24;
    this.dirLight.shadow.camera.bottom = -24;
    this.scene.add(this.dirLight);
    const rimLight = new THREE15.DirectionalLight(8378623, 0.72);
    rimLight.position.set(-14, 22, 16);
    this.scene.add(rimLight);
    this.playerSpotTarget = new THREE15.Object3D();
    this.playerSpotTarget.position.set(0, 1.05, PLAYER_DEFAULT_Z);
    this.scene.add(this.playerSpotTarget);
    this.playerSpotLight = new THREE15.SpotLight(14218239, 1.5, 22, THREE15.MathUtils.degToRad(28), 0.75, 0.35);
    this.playerSpotLight.position.set(1.5, 2.2, PLAYER_DEFAULT_Z + 1.8);
    this.playerSpotLight.target = this.playerSpotTarget;
    this.scene.add(this.playerSpotLight);
    this.hoverBounceLight = new THREE15.PointLight(55551, 0.45, 4, 1.2);
    this.hoverBounceLight.position.set(0, 0.14, PLAYER_DEFAULT_Z);
    this.scene.add(this.hoverBounceLight);
    this.closeRangeRimLight = new THREE15.PointLight(15660799, 0, 34, 0.6);
    this.closeRangeRimLight.position.set(0, 6.5, PLAYER_DEFAULT_Z - 12);
    this.scene.add(this.closeRangeRimLight);
  }
  buildEnvironment() {
    const pbr = this.assets.pbr;
    this.skyDomeMat = new THREE15.ShaderMaterial({
      side: THREE15.BackSide,
      depthWrite: false,
      uniforms: {
        uZenith: { value: new THREE15.Color(263956) },
        uHorizon: { value: new THREE15.Color(793402) },
        uAccent: { value: new THREE15.Color(61695) },
        uTime: { value: 0 }
      },
      vertexShader: (
        /* glsl */
        `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `
      ),
      fragmentShader: (
        /* glsl */
        `
        uniform vec3 uZenith;
        uniform vec3 uHorizon;
        uniform vec3 uAccent;
        uniform float uTime;
        varying vec3 vDir;
        void main() {
          float h = clamp(vDir.y, 0.0, 1.0);
          vec3 col = mix(uHorizon, uZenith, pow(h, 0.55));
          // Subtle cosmic nebula band sweeping across upper horizon
          float band = exp(-pow((vDir.y - 0.16 - 0.07 * sin(vDir.x * 3.2 + uTime * 0.08)) / 0.14, 2.0));
          float wisps = 0.55 + 0.45 * sin(vDir.x * 9.0 + vDir.z * 5.0 + uTime * 0.12);
          col += uAccent * band * wisps * 0.14;
          gl_FragColor = vec4(col, 1.0);
        }
      `
      )
    });
    const skyDome = new THREE15.Mesh(new THREE15.SphereGeometry(235, 24, 16), this.skyDomeMat);
    this.scene.add(skyDome);
    const deckGeo = new THREE15.PlaneGeometry(28, 170);
    const deckMat = new THREE15.MeshStandardMaterial({
      map: this.deckColorTex,
      normalMap: this.deckNormalTex,
      roughnessMap: this.deckRoughTex,
      emissive: new THREE15.Color(55551),
      emissiveMap: this.hexCircuitTex,
      emissiveIntensity: 0.36,
      color: 10139864,
      metalness: 0.62,
      roughness: 0.38
    });
    this.deckMesh = new THREE15.Mesh(deckGeo, deckMat);
    this.deckMesh.rotation.x = -Math.PI / 2;
    this.deckMesh.position.set(0, 0, -56);
    this.deckMesh.receiveShadow = true;
    this.scene.add(this.deckMesh);
    const railMatCyan = new THREE15.MeshBasicMaterial({ color: 61695 });
    const railMatAccent = new THREE15.MeshBasicMaterial({ color: 16719758 });
    this.sectorAccentMats.push(railMatCyan);
    const guardMat = new THREE15.MeshStandardMaterial({
      color: 1449e3,
      map: pbr.titaniumAlbedo,
      normalMap: pbr.titaniumNormal,
      roughnessMap: pbr.titaniumRoughness,
      metalness: 0.78,
      roughness: 0.32
    });
    const staticTrackGroup = new THREE15.Group();
    for (const side of [-1, 1]) {
      const outerRail = new THREE15.Mesh(new THREE15.BoxGeometry(0.24, 0.3, 170), railMatCyan);
      outerRail.position.set(side * 13.6, 0.16, -56);
      staticTrackGroup.add(outerRail);
      const guardWall = new THREE15.Mesh(new THREE15.BoxGeometry(1.1, 1.15, 170), guardMat);
      guardWall.position.set(side * 14.4, 0.58, -56);
      staticTrackGroup.add(guardWall);
      const innerStrip = new THREE15.Mesh(new THREE15.BoxGeometry(0.08, 0.04, 170), railMatAccent);
      innerStrip.position.set(side * 6.2, 0.03, -56);
      staticTrackGroup.add(innerStrip);
    }
    const centerStrip = new THREE15.Mesh(
      new THREE15.BoxGeometry(0.09, 0.03, 170),
      new THREE15.MeshBasicMaterial({ color: 51455, transparent: true, opacity: 0.45 })
    );
    centerStrip.position.set(0, 0.025, -56);
    staticTrackGroup.add(centerStrip);
    mergeStaticMeshesByMaterial(staticTrackGroup);
    this.scene.add(staticTrackGroup);
    const dysonMat1 = new THREE15.MeshBasicMaterial({ color: 58879, transparent: true, opacity: 0.42 });
    const dysonMat2 = new THREE15.MeshBasicMaterial({ color: 16752128, transparent: true, opacity: 0.28 });
    this.sectorAccentMats.push(dysonMat1);
    const dyson1 = new THREE15.Mesh(new THREE15.TorusGeometry(88, 0.65, 8, 72), dysonMat1);
    dyson1.position.set(0, 4, -148);
    dyson1.rotation.set(0.32, 0.18, 0);
    this.scene.add(dyson1);
    this.dysonRings.push(dyson1);
    const dyson2 = new THREE15.Mesh(new THREE15.TorusGeometry(112, 0.42, 8, 72), dysonMat2);
    dyson2.position.set(8, -8, -168);
    dyson2.rotation.set(-0.24, -0.28, 0.12);
    this.scene.add(dyson2);
    this.dysonRings.push(dyson2);
    const starCount = 720;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      starPos[i * 3] = (Math.random() - 0.5) * 240;
      starPos[i * 3 + 1] = 4 + Math.random() * 95;
      starPos[i * 3 + 2] = -25 - Math.random() * 195;
    }
    const starGeo = new THREE15.BufferGeometry();
    starGeo.setAttribute("position", new THREE15.BufferAttribute(starPos, 3));
    const starMat = new THREE15.PointsMaterial({ color: 13955327, size: 0.55, transparent: true, opacity: 0.85 });
    this.starfield = new THREE15.Points(starGeo, starMat);
    this.scene.add(this.starfield);
    const streakCount = 48;
    this.ionStreakData = new Float32Array(streakCount * 6);
    for (let i = 0; i < streakCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const sx = side * (9.5 + Math.random() * 14);
      const sy = 1.2 + Math.random() * 11;
      const sz = -Math.random() * 85;
      this.ionStreakData[i * 6] = sx;
      this.ionStreakData[i * 6 + 1] = sy;
      this.ionStreakData[i * 6 + 2] = sz;
      this.ionStreakData[i * 6 + 3] = sx;
      this.ionStreakData[i * 6 + 4] = sy;
      this.ionStreakData[i * 6 + 5] = sz - 3.8;
    }
    const streakGeo = new THREE15.BufferGeometry();
    streakGeo.setAttribute("position", new THREE15.BufferAttribute(this.ionStreakData, 3));
    const streakMat = new THREE15.LineBasicMaterial({
      color: 7534335,
      transparent: true,
      opacity: 0.34
    });
    this.ionStreaks = new THREE15.LineSegments(streakGeo, streakMat);
    this.scene.add(this.ionStreaks);
    this.environmentPools = new EnvironmentPools(this.scene, pbr, this.sectorAccentMats);
  }
  buildPlayer() {
    this.playerGroup = new THREE15.Group();
    this.playerGroup.position.copy(this.playerPos);
    this.playerModel = cloneAssetModel(this.assets, "mech");
    this.playerGroup.add(this.playerModel);
    const cyanTrimMat = new THREE15.MeshBasicMaterial({
      color: new THREE15.Color(61695).multiplyScalar(1.65),
      toneMapped: false
    });
    for (const side of [-1, 1]) {
      const wingEdge = new THREE15.Mesh(new THREE15.BoxGeometry(0.62, 0.045, 0.1), cyanTrimMat);
      wingEdge.position.set(side * 0.78, 1.18, 0.08);
      wingEdge.rotation.y = side * 0.28;
      wingEdge.rotation.z = -side * 0.14;
      this.playerGroup.add(wingEdge);
      const shoulderAccent = new THREE15.Mesh(new THREE15.BoxGeometry(0.06, 0.24, 0.28), cyanTrimMat);
      shoulderAccent.position.set(side * 0.44, 1.38, 0.12);
      this.playerGroup.add(shoulderAccent);
      const latFlareGeo = new THREE15.ConeGeometry(0.11, 0.75, 6);
      latFlareGeo.rotateZ(side * (Math.PI / 2));
      const latFlareMat = new THREE15.MeshBasicMaterial({
        color: 14221311,
        transparent: true,
        opacity: 0,
        blending: THREE15.AdditiveBlending,
        depthWrite: false
      });
      const latFlare = new THREE15.Mesh(latFlareGeo, latFlareMat);
      latFlare.position.set(side * 1.15, 1.12, 0.22);
      this.playerGroup.add(latFlare);
      this.lateralThrusterFlares.push(latFlare);
      const ventMat = new THREE15.MeshBasicMaterial({
        color: 16752128,
        transparent: true,
        opacity: 0.08
      });
      const vent = new THREE15.Mesh(new THREE15.BoxGeometry(0.12, 0.22, 0.08), ventMat);
      vent.position.set(side * 0.26, 0.92, 0.34);
      vent.rotation.z = side * 0.18;
      this.playerGroup.add(vent);
      this.dorsalHeatVents.push(vent);
    }
    this.playerModel.traverse((obj) => {
      const mesh = obj;
      if (!mesh.isMesh || !mesh.material) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        const std = m;
        if (std.emissiveIntensity !== void 0 && std.emissiveIntensity > 0.4) {
          std.emissiveIntensity *= 0.4;
        }
      }
    });
    const flameGeo = new THREE15.ConeGeometry(0.11, 0.78, 6);
    flameGeo.rotateX(Math.PI / 2);
    const flameMat = new THREE15.MeshBasicMaterial({ color: 46296, transparent: true, opacity: 0.34 });
    for (const side of [-1, 1]) {
      const f = new THREE15.Mesh(flameGeo, flameMat);
      f.position.set(side * 0.18, 1.06, 0.88);
      this.playerGroup.add(f);
      this.thrusterFlames.push(f);
    }
    const shieldGeo = new THREE15.SphereGeometry(1.65, 40, 28);
    this.shieldMaterial = this.createHexShieldMaterial();
    this.shieldBubble = new THREE15.Mesh(shieldGeo, this.shieldMaterial);
    this.shieldBubble.position.y = 0.95;
    this.shieldBubble.renderOrder = 3;
    this.shieldBubble.visible = false;
    this.playerGroup.add(this.shieldBubble);
    const ringGeo = new THREE15.TorusGeometry(1.18, 0.05, 8, 24);
    const ringMat = new THREE15.MeshBasicMaterial({
      color: 16765990,
      transparent: true,
      opacity: 0
    });
    this.railChargeRing = new THREE15.Mesh(ringGeo, ringMat);
    this.railChargeRing.position.set(0, 1.05, -0.82);
    this.playerGroup.add(this.railChargeRing);
    this.scene.add(this.playerGroup);
    const altRingGeo = new THREE15.RingGeometry(0.62, 0.8, 6);
    altRingGeo.rotateX(-Math.PI / 2);
    const altRingMat = new THREE15.MeshBasicMaterial({
      color: 61695,
      side: THREE15.DoubleSide,
      transparent: true,
      opacity: 0.45
    });
    this.altitudeRing = new THREE15.Mesh(altRingGeo, altRingMat);
    this.altitudeRing.position.set(0, 0.05, PLAYER_DEFAULT_Z);
    this.scene.add(this.altitudeRing);
    const tetherGeo = new THREE15.BufferGeometry().setFromPoints([
      new THREE15.Vector3(0, 0.05, PLAYER_DEFAULT_Z),
      new THREE15.Vector3(0, 0.05, PLAYER_DEFAULT_Z)
    ]);
    this.altitudeTether = new THREE15.Line(
      tetherGeo,
      new THREE15.LineBasicMaterial({ color: 61695, transparent: true, opacity: 0.32 })
    );
    this.altitudeTether.visible = false;
    this.scene.add(this.altitudeTether);
    this.aimReticleGroup = new THREE15.Group();
    this.aimReticleGroup.renderOrder = 999;
    this.aimReticleOuter = new THREE15.Mesh(
      new THREE15.RingGeometry(1.08, 1.32, 6),
      new THREE15.MeshBasicMaterial({
        color: 62975,
        side: THREE15.DoubleSide,
        transparent: true,
        opacity: 0.96,
        depthTest: false,
        depthWrite: false
      })
    );
    this.aimReticleOuter.renderOrder = 999;
    const innerR = new THREE15.Mesh(
      new THREE15.RingGeometry(0.24, 0.38, 4),
      new THREE15.MeshBasicMaterial({
        color: 16765990,
        side: THREE15.DoubleSide,
        transparent: true,
        opacity: 0.98,
        depthTest: false,
        depthWrite: false
      })
    );
    innerR.renderOrder = 1e3;
    const tickMat = new THREE15.MeshBasicMaterial({
      color: 16777215,
      transparent: true,
      opacity: 0.92,
      depthTest: false,
      depthWrite: false
    });
    const tickH = new THREE15.Mesh(new THREE15.PlaneGeometry(2.9, 0.08), tickMat);
    const tickV = new THREE15.Mesh(new THREE15.PlaneGeometry(0.08, 2.9), tickMat);
    tickH.renderOrder = 999;
    tickV.renderOrder = 999;
    this.aimReticleGroup.add(this.aimReticleOuter, innerR, tickH, tickV);
    this.aimReticleGroup.position.copy(this.aimWorld);
    this.scene.add(this.aimReticleGroup);
    const lineGeo = new THREE15.BufferGeometry().setFromPoints([
      new THREE15.Vector3(0, 1.1, PLAYER_DEFAULT_Z),
      new THREE15.Vector3(0, 1.5, -24)
    ]);
    this.aimLine = new THREE15.Line(
      lineGeo,
      new THREE15.LineBasicMaterial({
        color: 62975,
        transparent: true,
        opacity: 0.42,
        depthTest: false,
        depthWrite: false
      })
    );
    this.aimLine.renderOrder = 998;
    this.scene.add(this.aimLine);
  }
  createHexShieldMaterial() {
    return new THREE15.ShaderMaterial({
      uniforms: {
        uProgress: { value: 0 },
        uTime: { value: 0 },
        uHitDir: { value: new THREE15.Vector3(0, 0.25, -1).normalize() }
      },
      vertexShader: (
        /* glsl */
        `
        uniform float uProgress;
        uniform vec3 uHitDir;

        varying vec3 vLocalDir;
        varying vec3 vWorldNormal;
        varying vec3 vViewDir;

        void main() {
          vec3 localDir = normalize(position);
          vLocalDir = localDir;

          float cosA = clamp(dot(localDir, normalize(uHitDir)), -1.0, 1.0);
          float arc = acos(cosA) / 3.14159265;
          float wavePos = mix(-0.12, 1.25, pow(clamp(uProgress, 0.0, 1.0), 0.78));
          float primaryWave = exp(-pow((arc - wavePos) / 0.14, 2.0));
          float swell = primaryWave * 0.12 * (1.0 - uProgress);

          vec3 displaced = position + normal * swell;
          vec4 worldPos = modelMatrix * vec4(displaced, 1.0);
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          vViewDir = normalize(cameraPosition - worldPos.xyz);

          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `
      ),
      fragmentShader: (
        /* glsl */
        `
        uniform float uProgress;
        uniform float uTime;
        uniform vec3 uHitDir;

        varying vec3 vLocalDir;
        varying vec3 vWorldNormal;
        varying vec3 vViewDir;

        // Returns vec3(edgeDist, cellHash, centerDist) for a crisp flat-top hexagon tiling
        vec3 hexCell(vec2 uv) {
          vec2 r = vec2(1.0, 1.7320508);
          vec2 h = r * 0.5;
          vec2 a = mod(uv, r) - h;
          vec2 b = mod(uv - h, r) - h;
          vec2 gv = dot(a, a) < dot(b, b) ? a : b;
          vec2 id = uv - gv;
          vec2 p = abs(gv);
          float edgeDist = 0.5 - max(dot(p, normalize(r)), p.x);
          float hash = fract(sin(dot(id, vec2(127.1, 311.7))) * 43758.5453);
          return vec3(edgeDist, hash, length(gv));
        }

        void main() {
          float p = clamp(uProgress, 0.0, 1.0);
          vec3 n = normalize(vLocalDir);

          // Triplanar hex grid projection for distortion-free hexagons across the full 3D sphere
          vec3 w = pow(abs(n), vec3(7.0));
          w /= max(w.x + w.y + w.z, 0.0001);

          float hexScale = 5.4;
          vec3 hx = hexCell(n.yz * hexScale);
          vec3 hy = hexCell(n.xz * hexScale);
          vec3 hz = hexCell(n.xy * hexScale);

          float edgeX = 1.0 - smoothstep(0.022, 0.075, hx.x);
          float edgeY = 1.0 - smoothstep(0.022, 0.075, hy.x);
          float edgeZ = 1.0 - smoothstep(0.022, 0.075, hz.x);
          float hexEdge = edgeX * w.x + edgeY * w.y + edgeZ * w.z;

          float cellHash = hx.y * w.x + hy.y * w.y + hz.y * w.z;

          // Angular surface distance (0 at hit point -> 1 at opposite pole)
          float cosA = clamp(dot(n, normalize(uHitDir)), -1.0, 1.0);
          float arc = acos(cosA) / 3.14159265;

          // Propagating primary & secondary energy field ripples across the hex surface
          float wavePos = mix(-0.12, 1.25, pow(p, 0.78));
          float primaryWave = exp(-pow((arc - wavePos) / 0.13, 2.0));
          float secondaryWave = exp(-pow((arc - (wavePos - 0.25)) / 0.11, 2.0)) * 0.65;

          // Harmonic energy shimmer inside the swept wake
          float sweptWake = smoothstep(wavePos + 0.06, wavePos - 0.04, arc);
          float harmonic = 0.5 + 0.5 * sin(arc * 26.0 - p * 24.0 + cellHash * 6.2831);

          // Initial bright impact flash at hit site
          float impactFlash = exp(-arc * 3.4) * exp(-p * 5.8);

          // Per-hexagon cell illumination pulsing as the ripple sweeps across it
          float cellPulse = (0.35 + 0.65 * sin(cellHash * 6.2831 + uTime * 12.0 - arc * 10.0)) * 0.5 + 0.5;
          float cellFill = (primaryWave * 0.85 + secondaryWave * 0.45 + impactFlash * 0.9) * cellPulse;

          // Fresnel silhouette rim for crisp neon vector clarity
          float fresnel = pow(1.0 - abs(dot(normalize(vWorldNormal), normalize(vViewDir))), 2.1);

          // Snappy flash-in, smooth fade-out after ripple sweeps across surface
          float fadeIn = smoothstep(0.0, 0.045, p);
          float fadeOut = 1.0 - smoothstep(0.60, 1.0, p);
          float envelope = fadeIn * fadeOut;

          // Color palette: electric cyan hex lattice, crisp white-cyan wave crest, violet-blue trailing harmonic
          vec3 cyan = vec3(0.0, 0.88, 1.0);
          vec3 deepBlue = vec3(0.04, 0.34, 0.85);
          vec3 crestWhite = vec3(0.75, 0.97, 1.0);
          vec3 trailAccent = vec3(0.32, 0.25, 1.0);

          float faceWeight = gl_FrontFacing ? 1.0 : 0.28;
          float latticeGlow = hexEdge * (0.26 + 0.95 * primaryWave + 0.52 * secondaryWave + 0.38 * fresnel + 0.24 * sweptWake * harmonic);
          vec3 color =
            deepBlue * (fresnel * 0.42 + sweptWake * 0.14) +
            cyan * latticeGlow +
            crestWhite * (primaryWave * (0.28 + hexEdge * 0.72) + impactFlash * 0.68) +
            trailAccent * (secondaryWave * (0.26 + hexEdge * 0.45)) +
            cyan * cellFill * 0.24;

          float alpha = envelope * faceWeight * clamp(
            latticeGlow * 0.72 +
            fresnel * 0.34 +
            primaryWave * 0.38 +
            secondaryWave * 0.22 +
            impactFlash * 0.55 +
            cellFill * 0.18,
            0.0,
            0.88
          );

          if (alpha < 0.005) discard;
          gl_FragColor = vec4(color * envelope * faceWeight, alpha);
        }
      `
      ),
      transparent: true,
      depthWrite: false,
      side: THREE15.DoubleSide,
      blending: THREE15.AdditiveBlending
    });
  }
  handleResize() {
    if (this.disposed) return;
    const parent = this.canvas.parentElement;
    const w = Math.max(parent ? parent.clientWidth : window.innerWidth, 1);
    const h = Math.max(parent ? parent.clientHeight : window.innerHeight, 1);
    const aspect = w / h;
    this.isMobileViewport = this.deviceLevelPack.deviceType === "mobile" || w <= 900 || aspect < 1 || (window.matchMedia?.("(pointer: coarse)").matches ?? false);
    const tuning = this.activeLevelDef.tuning;
    this.camera.aspect = aspect;
    this.camera.fov = aspect < 1 ? tuning.cameraFovPortrait : aspect < 1.35 ? Math.max(60, tuning.cameraFovLandscape) : tuning.cameraFovLandscape;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, tuning.dprCap));
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.bloomPass.setSize(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5)));
    this.hologramPool?.setViewportFit(aspect, this.activeLevelDef.hologramPool);
  }
  applySectorAtmosphere(sectorNum) {
    const levelDef = this.deviceLevelPack.getLevel(sectorNum);
    this.activeLevelDef = levelDef;
    const cfg = levelDef.sector;
    this.currentSectorCfg = cfg;
    this.activateLevelPool(sectorNum);
    this.bloomPass.strength = levelDef.tuning.bloomStrength;
    this.scene.background = new THREE15.Color(cfg.bgColor);
    if (this.scene.fog instanceof THREE15.FogExp2) {
      this.scene.fog.color.setHex(cfg.fogColor);
      this.scene.fog.density = cfg.fogDensity;
    }
    this.skyDomeMat.uniforms.uZenith.value.setHex(cfg.bgColor);
    this.skyDomeMat.uniforms.uHorizon.value.setHex(cfg.fogColor).lerp(new THREE15.Color(cfg.accentColor), 0.16);
    this.skyDomeMat.uniforms.uAccent.value.setHex(cfg.accentColor);
    for (const m of this.sectorAccentMats) {
      m.color.setHex(cfg.accentColor);
    }
    this.deckMesh.material.emissive.setHex(cfg.accentColor);
    const holoCfg = levelDef.hologramPool;
    this.sectorBannerTimer = holoCfg.holdSeconds + holoCfg.fadeSeconds || HOLOGRAM_TOTAL_SECONDS;
    this.hologramPool.acquire(holoCfg.label || cfg.code, holoCfg);
    this.handleResize();
  }
  rebuildWingmen() {
    for (const wg of this.wingmanGroups) {
      this.playerGroup.remove(wg);
    }
    this.wingmanGroups = [];
    if (!this.activeUpgrades.has("twin_wingman")) return;
    const hullMat = new THREE15.MeshStandardMaterial({
      color: 1713466,
      metalness: 0.8,
      roughness: 0.25
    });
    const glowMat = new THREE15.MeshBasicMaterial({ color: 62975 });
    for (const side of [-1, 1]) {
      const wg = new THREE15.Group();
      const body = new THREE15.Mesh(new THREE15.OctahedronGeometry(0.32, 0), hullMat);
      body.scale.set(0.85, 0.55, 1.45);
      wg.add(body);
      const wing = new THREE15.Mesh(new THREE15.BoxGeometry(0.75, 0.05, 0.28), glowMat);
      wg.add(wing);
      wg.position.set(side * 2.05, 1.25, 0.25);
      this.playerGroup.add(wg);
      this.wingmanGroups.push(wg);
    }
  }
  // --- Public Control Hooks ---
  startGame() {
    this.audio.unlock();
    this.audio.playUiClick();
    this.audio.setBossIntensity(false);
    this.audio.startBgm();
    this.clearEntities();
    this.screen = "playing";
    this.score = 0;
    this.lives = MAX_LIVES;
    this.wave = 1;
    this.sector = 1;
    this.waveInSector = 1;
    this.rusherSpawnedThisWave = false;
    this.waveElapsed = 0;
    this.activeUpgrades.clear();
    this.pendingUpgrades = [];
    this.rebuildWingmen();
    this.applySectorAtmosphere(1);
    this.combo = 1;
    this.comboTimer = 0;
    this.waveKills = 0;
    this.waveKillsRequired = 10;
    this.spawnTimer = 0.25;
    this.laserHazardTimer = 3.2;
    this.lastHazardKind = null;
    this.playerPos.set(0, 0, PLAYER_DEFAULT_Z);
    this.playerVel.set(0, 0, 0);
    this.playerPitchRad = -THREE15.MathUtils.degToRad(8);
    this.ducking = false;
    this.dodgeTimer = 0;
    this.dodgeCooldown = 0;
    this.grazeWindowTimer = 0;
    this.grazedObjects = /* @__PURE__ */ new WeakSet();
    this.railCapacitor = 0;
    this.invulnTimer = 0.8;
    this.shieldMaxCharges = SHIELD_BASE_MAX_CHARGES;
    this.shieldReady = true;
    this.shieldCharges = this.shieldMaxCharges;
    this.shieldRechargeTimer = 0;
    this.shieldPulseTimer = 0;
    this.shieldPulseCooldown = 0;
    this.shieldRippleTimer = 0;
    this.shieldBubble.visible = false;
    this.blasterTimer = 0;
    this.spreadHeat = 0;
    this.spreadOverheated = false;
    this.spreadCooldownTimer = 0;
    this.railCharging = false;
    this.railCharge = 0;
    this.hitstopTimer = 0;
    this.shakeIntensity = 0;
    this.chromaTimer = 0;
    this.projectilesDestroyed = 0;
    this.deflectedBoltsCount = 0;
    this.thermalVentsTriggered = 0;
    this.touchAimInput.set(0, 0);
    this.touchAimActive = false;
    this.mouseLeftDown = false;
    this.mouseRightDown = false;
    this.aimFineOffset.set(0, 0);
    this.audio.stopRailCharge();
    this.gameOverReason = "";
    this.emitState();
  }
  selectUpgrade(id) {
    if (this.screen !== "upgrade" && !this.floatingOverclockCards?.isActive() && this.pendingUpgrades.length === 0) return;
    this.floatingOverclockCards?.clear();
    this.activeUpgrades.add(id);
    if (id === "ricochet_buckler") {
      this.shieldMaxCharges = SHIELD_BASE_MAX_CHARGES + 1;
      this.shieldCharges = this.shieldMaxCharges;
      this.shieldReady = true;
    } else if (id === "twin_wingman") {
      this.rebuildWingmen();
    }
    this.pendingUpgrades = [];
    this.audio.playUpgradeSelect();
    this.sector++;
    this.waveInSector = 1;
    this.wave++;
    if (this.wave > this.bestWave) {
      this.bestWave = this.wave;
      this.saveProgress();
    }
    this.waveKills = 0;
    this.waveKillsRequired = 10 + this.wave * 2;
    this.rusherSpawnedThisWave = false;
    this.waveElapsed = 0;
    this.spawnTimer = 0.35;
    this.applySectorAtmosphere(this.sector);
    this.screen = "playing";
    this.emitState();
  }
  pause() {
    if (this.screen === "playing") {
      this.screen = "paused";
      this.mouseLeftDown = false;
      this.mouseRightDown = false;
      this.audio.stopRailCharge();
      this.audio.pauseBgm();
      this.emitState();
    }
  }
  resume() {
    if (this.screen === "paused") {
      this.screen = "playing";
      this.audio.unlock();
      this.audio.resumeBgm();
      this.emitState();
    }
  }
  skipToBoss(targetSector) {
    if (this.screen !== "playing") {
      this.startGame();
    }
    if (targetSector !== void 0 && targetSector >= 1) {
      this.sector = Math.floor(targetSector);
      this.applySectorAtmosphere(this.sector);
    }
    this.clearEntities();
    this.waveInSector = WAVES_PER_SECTOR;
    this.wave = this.sector * WAVES_PER_SECTOR;
    this.spawnBoss(this.sector);
    this.emitState();
  }
  triggerShieldHit(source = "obstacle") {
    if (this.screen !== "playing") return;
    this.invulnTimer = 0;
    this.dodgeTimer = 0;
    if (this.shieldCharges <= 0) {
      this.shieldCharges = this.shieldMaxCharges;
      this.shieldReady = true;
      this.shieldRechargeTimer = 0;
    }
    this.hitPlayer(
      new THREE15.Vector3(this.playerPos.x + 1.3, this.playerPos.y + 1.4, this.playerPos.z - 2.4),
      source
    );
  }
  triggerShieldPulse() {
    if (this.screen !== "playing" || this.shieldPulseCooldown > 0 || !this.shieldReady) return;
    this.shieldPulseTimer = SHIELD_PULSE_DURATION;
    this.shieldPulseCooldown = SHIELD_PULSE_COOLDOWN;
    this.shieldMaterial.uniforms.uHitDir.value.set(0, 0.1, -1).normalize();
    this.shieldMaterial.uniforms.uProgress.value = 0.08;
    this.shieldMaterial.uniforms.uTime.value = this.elapsed;
    this.shieldRippleTimer = 0.42;
    this.shieldBubble.visible = true;
    this.shieldBubble.scale.setScalar(1.08);
    this.audio.playShieldDeflect();
    this.emitState();
  }
  triggerThermalVent() {
    if (this.screen !== "playing" || this.spreadOverheated) return false;
    if (this.spreadHeat < SPREAD_VENT_MIN_HEAT || this.spreadHeat > SPREAD_VENT_MAX_HEAT) return false;
    this.spreadHeat = 0;
    this.thermalVentsTriggered++;
    this.audio.playThermalVent();
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.35);
    this.vfxPool.spawnVentCone(this.playerPos.x, this.playerPos.y + 1, this.playerPos.z - 4.4);
    let cleared = 0;
    for (let i = this.enemyBolts.length - 1; i >= 0; i--) {
      const b = this.enemyBolts[i];
      const dz = this.playerPos.z - b.group.position.z;
      const dx = Math.abs(b.group.position.x - this.playerPos.x);
      if (dz >= -1.5 && dz <= 16 && dx <= 6.5) {
        this.spawnBurst(b.group.position.clone(), 16757542, 5, 9);
        this.levelPools.enemyBoltPool.release(b);
        this.enemyBolts.splice(i, 1);
        this.projectilesDestroyed++;
        cleared++;
      }
    }
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.kind !== "missile") continue;
      const dz = this.playerPos.z - e.group.position.z;
      const dx = Math.abs(e.group.position.x - this.playerPos.x);
      if (dz >= -1.5 && dz <= 16 && dx <= 6.5) {
        this.destroyEnemy(i, true);
        cleared++;
      }
    }
    if (cleared > 0) {
      this.addScore(cleared * 150);
    }
    this.spawnBurst(this.playerPos.clone().add(new THREE15.Vector3(0, 1, -1.6)), 16755224, 12, 12);
    if (navigator.vibrate) navigator.vibrate(20);
    this.emitState();
    return true;
  }
  spawnHazard(kind) {
    if (this.screen !== "playing") return;
    this.spawnLaserGrid(kind);
    this.emitState();
  }
  toggleAutoFire() {
    this.autoFire = !this.autoFire;
    this.audio.playUiClick();
    this.emitState();
    return this.autoFire;
  }
  toggleMute() {
    const m = this.audio.toggleMute();
    this.saveProgress();
    this.emitState();
    return m;
  }
  setKey(code, down) {
    if (down) {
      this.keys.add(code);
      if (this.screen === "playing") {
        if (code === "ShiftLeft" || code === "ShiftRight" || code === "Space") {
          this.triggerDodge();
        }
        if (code === "KeyV" || code === "KeyR") {
          this.triggerThermalVent();
        }
        if (code === "KeyC" || code === "KeyG") {
          this.triggerShieldPulse();
        }
        if (code === "KeyP" || code === "Escape") {
          this.pause();
        }
      } else if (this.screen === "paused" && (code === "KeyP" || code === "Escape")) {
        this.resume();
      }
    } else {
      this.keys.delete(code);
    }
  }
  setPointerAim(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    this.aimNdc.x = (clientX - rect.left) / rect.width * 2 - 1;
    this.aimNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.pointerActive = true;
  }
  setMouseButton(button, down) {
    if (button === 0) this.mouseLeftDown = down;
    if (button === 2) this.mouseRightDown = down;
  }
  setTouchMove(nx, ny) {
    this.touchMoveVec.set(THREE15.MathUtils.clamp(nx, -1, 1), THREE15.MathUtils.clamp(ny, -1, 1));
  }
  setTouchAimOffset(nx, ny, active) {
    this.touchAimInput.set(THREE15.MathUtils.clamp(nx, -1, 1), THREE15.MathUtils.clamp(ny, -1, 1));
    this.touchAimActive = active;
    if (active) {
      this.pointerActive = false;
    }
  }
  setTouchRail(held) {
    this.touchRailHeld = held;
  }
  cancelTouchRailCharge() {
    this.touchRailHeld = false;
    this.railCharging = false;
    this.railCharge = this.railCapacitor;
    this.audio.stopRailCharge();
    this.railChargeRing.material.opacity = 0;
  }
  setTouchFire(held) {
    this.touchFireHeld = held;
  }
  triggerDodge(explicitDir) {
    if (this.screen !== "playing") return;
    if (!this.spreadOverheated && this.spreadHeat >= SPREAD_VENT_MIN_HEAT && this.spreadHeat <= SPREAD_VENT_MAX_HEAT) {
      this.triggerThermalVent();
    }
    if (this.dodgeCooldown > 0 || this.dodgeTimer > 0) return;
    if (explicitDir !== void 0 && explicitDir !== 0) {
      this.dodgeVec.set(Math.sign(explicitDir), 0, 0);
    } else {
      const ix = this.getMoveInputX();
      const iy = this.getMoveInputY();
      const iz = this.getMoveInputZ();
      if (ix * ix + iy * iy + iz * iz > 0.02) {
        this.dodgeVec.set(ix, iy, iz).normalize();
      } else {
        this.dodgeVec.set(this.playerPos.x > 0 ? -1 : 1, 0, 0);
      }
    }
    this.dodgeTimer = DODGE_DURATION;
    this.dodgeCooldown = DODGE_COOLDOWN;
    this.grazeWindowTimer = DODGE_DURATION + 0.16;
    this.invulnTimer = Math.max(this.invulnTimer, DODGE_DURATION + 0.08);
    if (this.activeUpgrades.has("cryo_drift") && !this.spreadOverheated && this.spreadHeat > 0) {
      this.spreadHeat = Math.max(0, this.spreadHeat * 0.25);
    }
    this.audio.playDodge();
    this.audio.playKineticDriftWhoosh(this.dodgeVec.x);
    this.modularEnemies?.onPlayerPlasmaDrift();
    this.spawnBurst(this.playerPos.clone().add(new THREE15.Vector3(0, 1, 0)), 62975, 8, 9);
    if (navigator.vibrate) navigator.vibrate(15);
  }
  getMoveInputX() {
    let x = this.touchMoveVec.x + this.gamepadMoveVec.x;
    if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) x -= 1;
    if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) x += 1;
    return THREE15.MathUtils.clamp(x, -1, 1);
  }
  getMoveInputY() {
    let y = this.touchMoveVec.y + this.gamepadMoveVec.y;
    if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) y += 1;
    if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) y -= 1;
    return THREE15.MathUtils.clamp(y, -1, 1);
  }
  getMoveInputZ() {
    let z = this.gamepadMoveZ;
    if (this.keys.has("KeyQ") || this.keys.has("PageUp")) z -= 1;
    if (this.keys.has("KeyX") || this.keys.has("PageDown")) z += 1;
    return THREE15.MathUtils.clamp(z, -1, 1);
  }
  // --- Deterministic Simulation Step ---
  sim(seconds) {
    const step = 1 / 60;
    let remaining = Math.max(0, seconds);
    while (remaining > 1e-6) {
      const dt = Math.min(step, remaining);
      this.update(dt);
      remaining -= dt;
    }
  }
  startLoop() {
    this.renderer.setAnimationLoop((time) => {
      if (this.disposed) return;
      this.timer.update(time);
      const dt = Math.min(this.timer.getDelta(), 0.05);
      this.update(dt);
      if (this.deviceLevelPack.deviceType === "mobile" && this.chromaTimer <= 0) {
        this.renderer.render(this.scene, this.camera);
      } else {
        this.composer.render();
      }
    });
  }
  update(dt) {
    this.elapsed += dt;
    this.skyDomeMat.uniforms.uTime.value = this.elapsed;
    if (this.chromaTimer > 0) {
      this.chromaTimer = Math.max(0, this.chromaTimer - dt);
      const amt = this.chromaTimer / 0.08 * 7e-3 * this.activeLevelDef.tuning.chromaScale;
      this.chromaPass.uniforms.uAmount.value = amt;
      this.chromaPass.enabled = amt > 1e-4;
    } else if (this.chromaPass.enabled) {
      this.chromaPass.uniforms.uAmount.value = 0;
      this.chromaPass.enabled = false;
    }
    const speedMult = this.screen === "playing" ? this.currentSectorCfg.speedMult : 0.5;
    const scrollSpeed = 32 * speedMult * (this.dodgeTimer > 0 ? 1.32 : 1);
    if (this.screen !== "paused" && this.screen !== "upgrade") {
      this.deckColorTex.offset.y += scrollSpeed * dt / 14;
      this.deckNormalTex.offset.y = this.deckColorTex.offset.y;
      this.deckRoughTex.offset.y = this.deckColorTex.offset.y;
      this.hexCircuitTex.offset.y = this.deckColorTex.offset.y;
      const camCullZ = this.camera.position.z + 4;
      this.camera.updateMatrixWorld();
      this.projScreenMatrix.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse);
      this.cameraFrustum.setFromProjectionMatrix(this.projScreenMatrix);
      this.environmentPools.update(dt, scrollSpeed, this.camera.position.z, this.cameraFrustum);
      const flankSpan = Math.max(1, this.flankProps.length) * 24;
      for (let i = 0; i < this.flankProps.length; i++) {
        const prop = this.flankProps[i];
        if (!prop.active || prop.physicsSuspended) continue;
        prop.group.position.z += scrollSpeed * dt;
        if (prop.group.position.z > camCullZ) {
          const nextZ = prop.group.position.z - flankSpan;
          this.levelPools.flankPropPool.release(prop);
          const fresh = this.levelPools.flankPropPool.acquire();
          fresh.group.position.set(0, 0, nextZ);
          this.flankProps[i] = fresh;
        }
      }
      for (let i = 0; i < this.cargoBarges.length; i++) {
        const barge = this.cargoBarges[i];
        if (!barge.active || barge.physicsSuspended) continue;
        barge.group.position.z += scrollSpeed * (0.22 + i % 2 * 0.08) * dt;
        barge.group.position.y += Math.sin(this.elapsed * 0.8 + i) * dt * 0.25;
        if (barge.group.position.z > camCullZ) {
          const nextX = barge.group.position.x;
          const nextY = 11 + i * 3.2;
          this.levelPools.bargePropPool.release(barge);
          const fresh = this.levelPools.bargePropPool.acquire();
          fresh.group.position.set(nextX, nextY, -145 - Math.random() * 25);
          this.cargoBarges[i] = fresh;
        }
      }
      if (this.dysonRings[0]) this.dysonRings[0].rotation.z += dt * 0.035;
      if (this.dysonRings[1]) this.dysonRings[1].rotation.z -= dt * 0.022;
      const streakAttr = this.ionStreaks.geometry.getAttribute("position");
      const streakSpeed = scrollSpeed * 2.1;
      const streakLen = 2.8 + speedMult * 2.2 + (this.dodgeTimer > 0 ? 3.5 : 0);
      for (let i = 0; i < this.ionStreakData.length; i += 6) {
        let z = this.ionStreakData[i + 2] + streakSpeed * dt;
        if (z > 18) z -= 105;
        this.ionStreakData[i + 2] = z;
        this.ionStreakData[i + 5] = z - streakLen;
      }
      streakAttr.needsUpdate = true;
    }
    if (this.screen !== "playing") {
      this.hologramPool.suspendVisual();
    }
    if (this.screen === "title") {
      this.playerPos.x = Math.sin(this.elapsed * 0.9) * 3.2;
      this.playerPos.y = 0.65 + Math.sin(this.elapsed * 1.1) * 0.45;
      this.playerPos.z = PLAYER_DEFAULT_Z + Math.cos(this.elapsed * 0.6) * 0.6;
      this.playerGroup.position.copy(this.playerPos);
      this.playerGroup.rotation.z = -Math.cos(this.elapsed * 0.9) * 0.16;
      this.playerGroup.rotation.x = -THREE15.MathUtils.degToRad(8) + Math.cos(this.elapsed * 1.1) * 0.06;
      this.playerSpotTarget.position.set(this.playerPos.x, this.playerPos.y + 0.9, this.playerPos.z);
      this.playerSpotLight.position.set(this.playerPos.x, this.playerPos.y + 4.8, this.playerPos.z + 4);
      this.shieldBubble.visible = false;
      this.aimReticleGroup.visible = false;
      this.aimLine.visible = false;
      this.altitudeRing.visible = false;
      this.altitudeTether.visible = false;
      this.camera.position.set(Math.sin(this.elapsed * 0.35) * 1.8, 3.2, PLAYER_DEFAULT_Z + 7.2);
      this.camera.lookAt(0, 1.3, -10);
      return;
    }
    if (this.screen === "paused" || this.screen === "upgrade" || this.screen === "gameover") {
      this.audio.stopHoverTurbine();
      this.vfxPool.update(dt * 0.4);
      return;
    }
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.updateCamera(dt);
      this.hologramPool.update(0, this.camera, Boolean(this.boss));
      return;
    }
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 1;
    }
    this.pollGamepad(dt);
    this.updatePlayer(dt);
    this.updateAiming(dt);
    this.updateWeapons(dt);
    this.updateWaveSpawner(dt);
    this.updateEnemies(dt);
    this.updateProceduralUnits(dt);
    this.modularEnemies?.update(dt, this.elapsed, this.playerPos, this.camera.position.z, this.dodgeTimer > 0);
    const pickedCard = this.floatingOverclockCards?.update(dt, this.playerPos.x, this.playerPos.z);
    if (pickedCard) {
      const fxPos = new THREE15.Vector3(pickedCard.laneX, 2.2, this.playerPos.z);
      this.spawnBurst(fxPos, 62975, 18, 16);
      this.spawnHexDisintegration(fxPos, 16765990);
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.35);
      this.selectUpgrade(pickedCard.pickedId);
    }
    this.updateLaserHazards(dt);
    this.updateBoss(dt);
    this.updateProjectiles(dt);
    this.vfxPool.update(dt);
    this.updateCamera(dt);
    this.hologramPool.update(dt, this.camera, Boolean(this.boss));
    this.sectorBannerTimer = this.hologramPool.getRemainingSeconds();
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.033) {
      this.hudEmitAccum = 0;
      this.emitState();
    }
  }
  pollGamepad(dt) {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads[0];
    if (!pad) {
      this.gamepadMoveVec.set(0, 0);
      this.gamepadMoveZ = 0;
      return;
    }
    const lx = Math.abs(pad.axes[0] || 0) > 0.16 ? pad.axes[0] : 0;
    const ly = Math.abs(pad.axes[1] || 0) > 0.16 ? pad.axes[1] : 0;
    this.gamepadMoveVec.set(lx, -ly);
    this.gamepadMoveZ = (pad.buttons[13]?.pressed ? 1 : 0) - (pad.buttons[12]?.pressed ? 1 : 0);
    const rx = Math.abs(pad.axes[2] || 0) > 0.16 ? pad.axes[2] : 0;
    const ry = Math.abs(pad.axes[3] || 0) > 0.16 ? pad.axes[3] : 0;
    if (rx !== 0 || ry !== 0) {
      this.pointerActive = true;
      this.aimNdc.x = THREE15.MathUtils.clamp(this.aimNdc.x + rx * dt * 2.2, -0.92, 0.92);
      this.aimNdc.y = THREE15.MathUtils.clamp(this.aimNdc.y - ry * dt * 2.2, -0.75, 0.85);
    }
    const dodgeBtn = Boolean(pad.buttons[0]?.pressed || pad.buttons[4]?.pressed);
    if (dodgeBtn && !this.gamepadPrevDodge) {
      this.triggerDodge();
    }
    this.gamepadPrevDodge = dodgeBtn;
    const pulseBtn = Boolean(pad.buttons[1]?.pressed || pad.buttons[3]?.pressed);
    if (pulseBtn && !this.gamepadPrevPulse) {
      this.triggerShieldPulse();
    }
    this.gamepadPrevPulse = pulseBtn;
    this.touchFireHeld = Boolean(pad.buttons[5]?.pressed || pad.buttons[7]?.pressed);
    this.touchRailHeld = Boolean(pad.buttons[6]?.pressed || pad.buttons[2]?.pressed);
  }
  updatePlayer(dt) {
    if (this.dodgeCooldown > 0) this.dodgeCooldown = Math.max(0, this.dodgeCooldown - dt);
    if (this.grazeWindowTimer > 0) this.grazeWindowTimer = Math.max(0, this.grazeWindowTimer - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.shieldPulseTimer > 0) this.shieldPulseTimer = Math.max(0, this.shieldPulseTimer - dt);
    if (this.shieldPulseCooldown > 0) this.shieldPulseCooldown = Math.max(0, this.shieldPulseCooldown - dt);
    if (!this.shieldReady) {
      this.shieldRechargeTimer -= dt;
      if (this.shieldRechargeTimer <= 0) {
        this.shieldReady = true;
        this.shieldCharges = this.shieldMaxCharges;
        this.shieldRechargeTimer = 0;
        this.audio.playShieldRecharge();
        this.spawnBurst(this.playerPos.clone().add(new THREE15.Vector3(0, 1, 0)), 62975, 10, 7);
      }
    }
    const ix = this.getMoveInputX();
    const iy = this.getMoveInputY();
    const iz = this.getMoveInputZ();
    if (this.dodgeTimer > 0) {
      this.dodgeTimer -= dt;
      this.playerVel.x = this.dodgeVec.x * DODGE_SPEED;
      this.playerVel.y = this.dodgeVec.y * (DODGE_SPEED * 0.72);
      this.playerVel.z = this.dodgeVec.z * (DODGE_SPEED * 0.78);
      this.playerPos.addScaledVector(this.playerVel, dt);
      if (Math.random() < 0.72) {
        this.spawnDodgeGhost();
      }
    } else {
      const targetVx = ix * PLAYER_MOVE_SPEED;
      const targetVy = iy * PLAYER_VERTICAL_SPEED;
      const targetVz = iz * PLAYER_DEPTH_SPEED;
      this.playerVel.x = THREE15.MathUtils.lerp(this.playerVel.x, targetVx, Math.min(1, dt * 16));
      this.playerVel.y = THREE15.MathUtils.lerp(this.playerVel.y, targetVy, Math.min(1, dt * 15));
      this.playerVel.z = THREE15.MathUtils.lerp(this.playerVel.z, targetVz, Math.min(1, dt * 15));
      this.playerPos.addScaledVector(this.playerVel, dt);
    }
    this.playerPos.x = THREE15.MathUtils.clamp(this.playerPos.x, -DECK_HALF_WIDTH, DECK_HALF_WIDTH);
    this.playerPos.y = THREE15.MathUtils.clamp(this.playerPos.y, PLAYER_Y_MIN, PLAYER_Y_MAX);
    this.playerPos.z = THREE15.MathUtils.clamp(this.playerPos.z, PLAYER_Z_MIN, PLAYER_Z_MAX);
    this.ducking = this.playerPos.y <= 0.35 && (iy < -0.35 || this.keys.has("ControlLeft") || this.keys.has("ControlRight"));
    if (this.railRecoilTimer > 0) {
      this.railRecoilTimer = Math.max(0, this.railRecoilTimer - dt);
    }
    const recoilT = this.railRecoilTimer / RAIL_RECOIL_DURATION;
    const recoilKickDeg = recoilT > 0 ? PITCH_TILT_TABLE.railRecoilKick * (recoilT * recoilT) : 0;
    let desiredForwardTiltDeg = PITCH_TILT_TABLE.neutral;
    if (this.ducking) {
      desiredForwardTiltDeg = PITCH_TILT_TABLE.duck;
    } else if (this.playerVel.y > 1.2) {
      desiredForwardTiltDeg = PITCH_TILT_TABLE.jumpLaunch;
    } else if (this.playerPos.y > 0.6 && Math.abs(this.playerVel.y) <= 1.2) {
      desiredForwardTiltDeg = PITCH_TILT_TABLE.apex;
    } else if (this.playerVel.y < -1.2) {
      desiredForwardTiltDeg = PITCH_TILT_TABLE.diveTouchdown;
    }
    const totalPitchRad = -THREE15.MathUtils.degToRad(desiredForwardTiltDeg + recoilKickDeg);
    this.playerPitchRad = totalPitchRad;
    const duckSink = this.ducking ? -0.18 : 0;
    const hoverBob = Math.sin(this.elapsed * 9) * 0.04;
    this.playerGroup.position.set(
      this.playerPos.x,
      Math.max(PLAYER_Y_MIN, this.playerPos.y + hoverBob + duckSink),
      this.playerPos.z
    );
    const bankDeg = this.dodgeTimer > 0 ? -Math.sign(this.dodgeVec.x || this.playerVel.x || 1) * BANK_TILT_TABLE.driftDeg : THREE15.MathUtils.clamp(-this.playerVel.x / PLAYER_MOVE_SPEED * BANK_TILT_TABLE.strafeMaxDeg, -BANK_TILT_TABLE.strafeMaxDeg, BANK_TILT_TABLE.strafeMaxDeg);
    const targetRollRad = THREE15.MathUtils.degToRad(bankDeg);
    this.playerTargetEuler.set(totalPitchRad, 0, targetRollRad, "YXZ");
    this.playerTargetQuat.setFromEuler(this.playerTargetEuler);
    const slerpAlpha = 1 - Math.exp(-(recoilT > 0.72 ? 28 : 14) * dt);
    this.playerGroup.quaternion.slerp(this.playerTargetQuat, slerpAlpha);
    this.driftLeftEmitterWorld.set(-1.12, 0.72, 0.55).applyQuaternion(this.playerGroup.quaternion).add(this.playerGroup.position);
    this.driftRightEmitterWorld.set(1.12, 0.72, 0.55).applyQuaternion(this.playerGroup.quaternion).add(this.playerGroup.position);
    this.vfxPool.updatePlasmaDriftRibbons(
      dt,
      this.dodgeTimer > 0,
      this.driftLeftEmitterWorld,
      this.driftRightEmitterWorld,
      36
    );
    const latSpeed = this.playerVel.x;
    if (this.lateralThrusterFlares.length === 2) {
      const leftMat = this.lateralThrusterFlares[0].material;
      const rightMat = this.lateralThrusterFlares[1].material;
      const leftIntensity = THREE15.MathUtils.clamp(latSpeed / 14, 0, 1) * (this.dodgeTimer > 0 ? 1.4 : 0.95);
      const rightIntensity = THREE15.MathUtils.clamp(-latSpeed / 14, 0, 1) * (this.dodgeTimer > 0 ? 1.4 : 0.95);
      leftMat.opacity = Math.min(1, leftIntensity);
      rightMat.opacity = Math.min(1, rightIntensity);
      this.lateralThrusterFlares[0].scale.setScalar(0.6 + leftIntensity * 0.9);
      this.lateralThrusterFlares[1].scale.setScalar(0.6 + rightIntensity * 0.9);
    }
    const heatGlowT = this.spreadOverheated ? 1 : THREE15.MathUtils.clamp((this.spreadHeat - 0.6) / 0.4, 0, 1);
    const ventBlink = this.spreadHeat >= SPREAD_VENT_MIN_HEAT && !this.spreadOverheated ? 0.7 + 0.3 * Math.sin(this.elapsed * 26) : 1;
    for (const v of this.dorsalHeatVents) {
      const vm = v.material;
      vm.opacity = 0.08 + heatGlowT * 0.92 * ventBlink;
      vm.color.setHex(this.spreadOverheated ? 16720456 : heatGlowT > 0.5 ? 16752128 : 16755234);
      v.scale.set(1 + heatGlowT * 0.35, 1 + heatGlowT * 0.45, 1);
    }
    if (this.wingmanGroups.length > 0) {
      for (let i = 0; i < this.wingmanGroups.length; i++) {
        const side = i === 0 ? -1 : 1;
        this.wingmanGroups[i].position.y = 1.2 + Math.sin(this.elapsed * 6 + i * Math.PI) * 0.14;
        this.wingmanGroups[i].position.x = side * 2.05;
        this.wingmanGroups[i].rotation.z = Math.sin(this.elapsed * 4 + i) * 0.12;
      }
      this.wingmanFireTimer -= dt;
      if (this.wingmanFireTimer <= 0 && (this.enemies.length > 0 || this.boss && !this.boss.dying)) {
        this.wingmanFireTimer = 0.44;
        for (const wg of this.wingmanGroups) {
          const origin = wg.getWorldPosition(new THREE15.Vector3());
          const dir = this.aimWorld.clone().sub(origin).normalize();
          const bolt = this.levelPools.blasterBoltPool.acquire();
          bolt.mesh.position.copy(origin);
          bolt.mesh.lookAt(origin.clone().add(dir));
          bolt.vel.copy(dir).multiplyScalar(88);
          bolt.life = 1.35;
          bolt.damage = 1;
          bolt.isSpread = false;
          bolt.isDeflectedLance = false;
          this.playerBolts.push(bolt);
        }
      }
    }
    this.altitudeRing.visible = true;
    this.altitudeRing.position.set(this.playerPos.x, 0.05, this.playerPos.z);
    const altNorm = this.playerPos.y / PLAYER_Y_MAX;
    this.altitudeRing.scale.setScalar(1 - altNorm * 0.32);
    this.altitudeRing.material.opacity = 0.55 - altNorm * 0.25;
    if (this.playerPos.y > 0.28) {
      this.altitudeTether.visible = true;
      const tetherPos = this.altitudeTether.geometry.getAttribute("position");
      tetherPos.setXYZ(0, this.playerPos.x, 0.05, this.playerPos.z);
      tetherPos.setXYZ(1, this.playerPos.x, this.playerPos.y + 0.15, this.playerPos.z);
      tetherPos.needsUpdate = true;
    } else {
      this.altitudeTether.visible = false;
    }
    if (this.invulnTimer > 0 && this.dodgeTimer <= 0) {
      this.playerModel.visible = Math.floor(this.elapsed * 24) % 2 === 0;
    } else {
      this.playerModel.visible = true;
    }
    if (this.shieldRippleTimer > 0) {
      this.shieldRippleTimer = Math.max(0, this.shieldRippleTimer - dt);
      const progress = 1 - this.shieldRippleTimer / this.shieldRippleDuration;
      this.shieldBubble.visible = this.shieldRippleTimer > 0;
      this.shieldMaterial.uniforms.uProgress.value = progress;
      this.shieldMaterial.uniforms.uTime.value = this.elapsed;
      const pop = 1 + Math.sin(progress * Math.PI) * 0.055;
      this.shieldBubble.scale.setScalar(pop);
    } else {
      this.shieldBubble.visible = false;
    }
    const speedNorm = Math.hypot(this.playerVel.x, this.playerVel.y, this.playerVel.z) / PLAYER_MOVE_SPEED;
    this.audio.updateHoverTurbine(speedNorm, this.dodgeTimer > 0);
    this.audio.updateMusicState(this.combo, Boolean(this.boss && !this.boss.dying), this.lives <= 1 || this.spreadOverheated);
    const climbBoost = this.playerVel.y > 1.5 ? 0.55 : this.playerPos.y > 0.6 ? 0.25 : 0;
    const flameScale = (this.dodgeTimer > 0 ? 2.2 : 1 + climbBoost) + Math.sin(this.elapsed * 32) * 0.18;
    for (const f of this.thrusterFlames) {
      f.scale.set(1, 1, flameScale);
    }
    this.playerSpotTarget.position.set(this.playerPos.x, this.playerPos.y + 1.05, this.playerPos.z);
    this.playerSpotLight.position.set(this.playerPos.x + 1.5, this.playerPos.y + 2.2, this.playerPos.z + 1.8);
    this.hoverBounceLight.position.set(this.playerPos.x, Math.max(0.12, this.playerPos.y + 0.08), this.playerPos.z);
    let closestTargetPos = null;
    let closestDist = 30;
    if (this.boss && !this.boss.dying) {
      const bd = Math.abs(this.playerPos.z - this.boss.group.position.z);
      if (bd < closestDist) {
        closestDist = bd;
        closestTargetPos = this.boss.group.position.clone().add(new THREE15.Vector3(0, 5.2, 4.5));
      }
    }
    for (const e of this.enemies) {
      const ed = this.playerPos.distanceTo(e.group.position);
      if (ed < closestDist) {
        closestDist = ed;
        closestTargetPos = e.group.position.clone().add(new THREE15.Vector3(0, 2.4, 2.8));
      }
    }
    if (closestTargetPos) {
      const fade = THREE15.MathUtils.clamp((30 - closestDist) / 14, 0, 1);
      this.closeRangeRimLight.intensity = 0.8 * fade;
      this.closeRangeRimLight.position.lerp(closestTargetPos, Math.min(1, dt * 8));
    } else {
      this.closeRangeRimLight.intensity = THREE15.MathUtils.lerp(this.closeRangeRimLight.intensity, 0, Math.min(1, dt * 6));
    }
  }
  getSpreadHeatColorHex(heat) {
    const t = THREE15.MathUtils.clamp(heat, 0, 1);
    let r;
    let g;
    let b;
    if (t < 0.5) {
      const u = t / 0.5;
      r = Math.round(0 + 255 * u);
      g = Math.round(245 + (154 - 245) * u);
      b = Math.round(255 + (31 - 255) * u);
    } else {
      const u = (t - 0.5) / 0.5;
      r = 255;
      g = Math.round(154 + (34 - 154) * u);
      b = Math.round(31 + (72 - 31) * u);
    }
    return r << 16 | g << 8 | b;
  }
  updateAiming(dt) {
    this.aimReticleGroup.visible = true;
    this.aimLine.visible = true;
    const aimPadActive = this.touchAimActive && !this.spreadOverheated;
    const mouseSpreadActive = this.mouseLeftDown && !this.spreadOverheated && !this.railCharging;
    const maxOffsetX = 4.2;
    const maxOffsetY = 2.4;
    const curvedX = Math.sign(this.touchAimInput.x) * Math.pow(Math.abs(this.touchAimInput.x), 1.35);
    const curvedY = Math.sign(this.touchAimInput.y) * Math.pow(Math.abs(this.touchAimInput.y), 1.35);
    const targetOffsetX = aimPadActive ? curvedX * maxOffsetX : 0;
    const targetOffsetY = aimPadActive ? curvedY * maxOffsetY : 0;
    const offsetLerp = Math.min(1, dt * (aimPadActive ? 16 : 9));
    this.aimFineOffset.x = THREE15.MathUtils.lerp(this.aimFineOffset.x, targetOffsetX, offsetLerp);
    this.aimFineOffset.y = THREE15.MathUtils.lerp(this.aimFineOffset.y, targetOffsetY, offsetLerp);
    if (!aimPadActive && this.aimFineOffset.lengthSq() < 1e-4) {
      this.aimFineOffset.set(0, 0);
    }
    if (this.isMobileViewport) {
      this.pointerActive = false;
    }
    if (this.pointerActive && !mouseSpreadActive) {
      this.raycaster.setFromCamera(this.aimNdc, this.camera);
      if (this.raycaster.ray.intersectPlane(this.aimPlane, this.tmpVec3)) {
        this.tmpVec3.x = THREE15.MathUtils.clamp(this.tmpVec3.x, -15, 15);
        this.tmpVec3.y = THREE15.MathUtils.clamp(this.tmpVec3.y, 0.8, 11.5);
        this.aimWorld.lerp(this.tmpVec3, 0.42);
      }
    } else {
      let hasBestTarget = false;
      let bestDist = Infinity;
      const searchX = this.playerPos.x + this.aimFineOffset.x * 1.65;
      const searchY = this.playerPos.y + 1.5 + this.aimFineOffset.y * 0.9;
      const maxSearchDx = aimPadActive || mouseSpreadActive ? 18 : 14.5;
      if (this.boss && !this.boss.dying) {
        for (const p of this.boss.ports) {
          if (p.destroyed) continue;
          const wp = p.group.getWorldPosition(this.tmpVec);
          const dx = Math.abs(wp.x - searchX);
          const dy = Math.abs(wp.y - searchY) * 0.55;
          const score = dx + dy;
          if (score < bestDist) {
            bestDist = score;
            this.tmpVec3.copy(wp);
            hasBestTarget = true;
          }
        }
      }
      if (!hasBestTarget) {
        const considerTarget = (tx, ty, tz) => {
          if (tz >= this.playerPos.z - 2.5) return;
          const dx = Math.abs(tx - searchX);
          if (dx >= maxSearchDx) return;
          const dy = Math.abs(ty - searchY) * 0.45;
          const score = dx + dy + Math.abs(tz - this.playerPos.z) * 0.12;
          if (score < bestDist) {
            bestDist = score;
            this.tmpVec3.set(tx, ty, tz);
            hasBestTarget = true;
          }
        };
        for (const e of this.enemies) {
          if (e.kind === "missile" || !e.active || e.physicsSuspended) continue;
          considerTarget(e.group.position.x, e.group.position.y + 1.1, e.group.position.z);
        }
        if (this.modularEnemies) {
          for (const m of this.modularEnemies.getActiveTargets()) {
            considerTarget(m.x, m.y, m.z);
          }
        }
        for (const rs of this.railStriders) {
          considerTarget(rs.group.position.x, rs.group.position.y, rs.group.position.z);
        }
        for (const tk of this.aegisTanks) {
          considerTarget(tk.group.position.x, tk.group.position.y + 1.35, tk.group.position.z);
        }
        for (const ha of this.heliosArtilleries) {
          considerTarget(ha.group.position.x, ha.group.position.y + 1.55, ha.group.position.z);
        }
      }
      if (!hasBestTarget) {
        this.tmpVec3.set(this.playerPos.x, this.playerPos.y + 1.9, -22);
      }
      const offsetScale = hasBestTarget ? 0.42 : 1;
      this.tmpVec3.x = THREE15.MathUtils.clamp(this.tmpVec3.x + this.aimFineOffset.x * offsetScale, -15.5, 15.5);
      this.tmpVec3.y = THREE15.MathUtils.clamp(this.tmpVec3.y + this.aimFineOffset.y * offsetScale, 0.7, 11.5);
      const aimBlend = Math.min(1, dt * (aimPadActive || mouseSpreadActive ? 18 : 14));
      this.aimWorld.lerp(this.tmpVec3, aimBlend);
    }
    const spreadActiveVis = (aimPadActive || mouseSpreadActive) && !this.railCharging;
    const fineTuningVis = aimPadActive || this.aimFineOffset.lengthSq() > 0.04;
    this.aimReticleGroup.position.copy(this.aimWorld);
    this.aimReticleGroup.rotation.z = this.elapsed * (this.railCharging ? 5.5 : spreadActiveVis ? 3.2 : 1.4);
    const reticleScale = this.railCharging ? 1.15 - this.railCharge * 0.45 : spreadActiveVis ? 1.42 + Math.sin(this.elapsed * 14) * 0.06 : fineTuningVis ? 0.92 + Math.sin(this.elapsed * 12) * 0.04 : 1;
    this.aimReticleGroup.scale.setScalar(reticleScale);
    const heatColor = this.getSpreadHeatColorHex(this.spreadHeat);
    const outerMat = this.aimReticleOuter.material;
    outerMat.color.setHex(
      this.railCharge >= RAIL_MIN_FIRE_CHARGE ? 16765990 : spreadActiveVis ? heatColor : 62975
    );
    outerMat.opacity = spreadActiveVis ? 0.96 : fineTuningVis ? 0.92 : 0.85;
    const posAttr = this.aimLine.geometry.getAttribute("position");
    posAttr.setXYZ(0, this.playerPos.x, this.playerPos.y + 1.38, this.playerPos.z - 0.8);
    posAttr.setXYZ(1, this.aimWorld.x, this.aimWorld.y, this.aimWorld.z);
    posAttr.needsUpdate = true;
    const lineMat = this.aimLine.material;
    lineMat.color.setHex(
      this.railCharge >= RAIL_MIN_FIRE_CHARGE ? 16765990 : spreadActiveVis ? heatColor : 61695
    );
    lineMat.opacity = this.railCharging ? 0.55 : spreadActiveVis ? 0.42 : 0.22;
  }
  updateWeapons(dt) {
    const fromTouchAimPad = this.touchAimActive;
    const wantRail = this.mouseRightDown || this.keys.has("KeyE") || this.keys.has("KeyF") || this.touchRailHeld || fromTouchAimPad;
    if (wantRail) {
      this.railCharging = true;
      this.railCharge = Math.min(1, Math.max(this.railCharge, this.railCapacitor) + dt / RAIL_CHARGE_TIME);
      this.audio.updateRailCharge(this.railCharge);
      const mat = this.railChargeRing.material;
      mat.opacity = 0.25 + this.railCharge * 0.75;
      mat.color.setHex(this.railCharge >= RAIL_MIN_FIRE_CHARGE ? 16765990 : 62975);
      this.railChargeRing.scale.setScalar(1.45 - this.railCharge * 0.75);
      this.railChargeRing.rotation.z += dt * (4 + this.railCharge * 10);
    } else if (this.railCharging) {
      if (this.railCharge >= 0.35) {
        this.fireRailGun();
        this.railCapacitor = 0;
      } else {
        this.audio.stopRailCharge();
      }
      this.railCharging = false;
      this.railCharge = this.railCapacitor;
      this.railChargeRing.material.opacity = 0;
    } else {
      this.railCharge = this.railCapacitor;
    }
    const spreadInputHeld = this.touchAimActive || this.mouseLeftDown;
    const pureDesktopRailHold = this.railCharging && !this.touchAimActive;
    if (this.spreadOverheated) {
      this.spreadCooldownTimer = Math.max(0, this.spreadCooldownTimer - dt);
      this.spreadHeat = THREE15.MathUtils.clamp(this.spreadCooldownTimer / SPREAD_COOLDOWN_DURATION, 0, 1);
      if (this.spreadCooldownTimer <= 0) {
        this.spreadOverheated = false;
        this.spreadCooldownTimer = 0;
        this.spreadHeat = 0;
        this.audio.playSpreadReady();
        this.emitState();
      }
    } else if (spreadInputHeld && !pureDesktopRailHold) {
      this.spreadHeat = Math.min(1, this.spreadHeat + dt / SPREAD_HEAT_DURATION);
      if (this.spreadHeat >= 1) {
        this.spreadHeat = 1;
        this.spreadOverheated = true;
        this.spreadCooldownTimer = SPREAD_COOLDOWN_DURATION;
        this.audio.playSpreadOverheat();
        this.spawnBurst(this.playerPos.clone().add(new THREE15.Vector3(0, 1.4, -0.4)), 16729122, 10, 9);
        if (navigator.vibrate) navigator.vibrate([30, 20, 40]);
        this.emitState();
      }
    } else if (this.spreadHeat > 0) {
      const coolMult = this.activeUpgrades.has("cryo_drift") ? 1.35 : 1;
      this.spreadHeat = Math.max(0, this.spreadHeat - dt * SPREAD_PASSIVE_COOL_RATE * coolMult);
    }
    const spreadActive = spreadInputHeld && !this.spreadOverheated && !pureDesktopRailHold;
    if (this.blasterTimer > 0) this.blasterTimer -= dt;
    const wantFire = spreadActive || !pureDesktopRailHold && (this.mouseLeftDown || this.keys.has("KeyJ") || this.keys.has("KeyZ") || this.touchFireHeld || this.autoFire);
    if (wantFire && this.blasterTimer <= 0) {
      if (spreadActive) {
        this.fireWideSpread();
        this.blasterTimer = SPREAD_COOLDOWN;
      } else {
        this.fireBlaster();
        this.blasterTimer = BLASTER_COOLDOWN;
      }
    }
  }
  fireBlaster() {
    const origin = this.tmpVec3.set(this.playerPos.x, this.playerPos.y + 1.25, this.playerPos.z - 1.35);
    const dir = this.tmpVec4.subVectors(this.aimWorld, origin).normalize();
    for (const side of [-1, 1]) {
      const bolt = this.levelPools.blasterBoltPool.acquire();
      const mx = origin.x + side * 1.32;
      const my = origin.y;
      const mz = origin.z;
      bolt.mesh.position.set(mx, my, mz);
      bolt.mesh.lookAt(mx + dir.x, my + dir.y, mz + dir.z);
      bolt.vel.copy(dir).multiplyScalar(78);
      bolt.life = 1.5;
      bolt.damage = 1;
      bolt.isSpread = false;
      bolt.isDeflectedLance = false;
      this.playerBolts.push(bolt);
      this.vfxPool.spawnSpark(mx, my, mz - 0.25, 7405567, 0.06, 2.2);
    }
    this.audio.playBlaster();
  }
  fireWideSpread() {
    const origin = this.spreadOrigin.set(this.playerPos.x, this.playerPos.y + 1.28, this.playerPos.z - 1.35);
    const dir = this.spreadDir.subVectors(this.aimWorld, origin).normalize();
    const right = this.spreadRight.crossVectors(dir, this.spreadWorldUp);
    if (right.lengthSq() < 1e-5) {
      right.set(1, 0, 0);
    } else {
      right.normalize();
    }
    const up = this.spreadUp.crossVectors(right, dir).normalize();
    const coneTargets = this.spreadConeTargets;
    coneTargets.length = 0;
    if (this.boss && !this.boss.dying) {
      for (const port of this.boss.ports) {
        if (port.destroyed) continue;
        port.group.getWorldPosition(this.tmpVec);
        if (this.tmpVec.z >= this.playerPos.z - 1.5) continue;
        this.spreadToTarget.subVectors(this.tmpVec, origin);
        const dist = this.spreadToTarget.length();
        if (dist < 0.5) continue;
        const dot = this.spreadToTarget.dot(dir) / dist;
        if (dot > 0.52) {
          coneTargets.push({
            x: this.tmpVec.x,
            y: this.tmpVec.y,
            z: this.tmpVec.z,
            bossPortIdx: port.index,
            score: (1 - dot) * 40 + dist * 0.12
          });
        }
      }
    }
    for (const e of this.enemies) {
      if (e.kind === "missile" || !e.active || e.physicsSuspended) continue;
      if (e.group.position.z >= this.playerPos.z - 0.5) continue;
      const ex = e.group.position.x;
      const ey = e.group.position.y + 0.95;
      const ez = e.group.position.z;
      this.spreadToTarget.set(ex - origin.x, ey - origin.y, ez - origin.z);
      const dist = this.spreadToTarget.length();
      if (dist < 0.5) continue;
      const dot = this.spreadToTarget.dot(dir) / dist;
      if (dot > 0.52) {
        coneTargets.push({ x: ex, y: ey, z: ez, enemyId: e.id, score: (1 - dot) * 40 + dist * 0.14 });
      }
    }
    if (this.modularEnemies) {
      for (const m of this.modularEnemies.getActiveTargets()) {
        if (m.z >= this.playerPos.z - 0.5) continue;
        this.spreadToTarget.set(m.x - origin.x, m.y - origin.y, m.z - origin.z);
        const dist = this.spreadToTarget.length();
        if (dist < 0.5) continue;
        const dot = this.spreadToTarget.dot(dir) / dist;
        if (dot > 0.45) {
          coneTargets.push({ x: m.x, y: m.y, z: m.z, score: (1 - dot) * 40 + dist * 0.14 });
        }
      }
    }
    if (coneTargets.length > 1) {
      coneTargets.sort((a, b) => a.score - b.score);
    }
    this.spreadBoltMat.color.setHex(this.getSpreadHeatColorHex(this.spreadHeat));
    const spreadPattern = [
      [0, 0],
      [-0.08, 0],
      [0.08, 0],
      [-0.2, 0],
      [0.2, 0],
      [-0.12, 0.08],
      [0.12, 0.08],
      [-0.12, -0.07],
      [0.12, -0.07]
    ];
    for (let k = 0; k < spreadPattern.length; k++) {
      const [yawOff, pitchOff] = spreadPattern[k];
      const boltDir = this.spreadFanDir.copy(dir).addScaledVector(right, yawOff).addScaledVector(up, pitchOff).normalize();
      const assigned = coneTargets.length > 0 ? coneTargets[k % coneTargets.length] : null;
      if (assigned) {
        this.spreadToTarget.set(assigned.x - origin.x, assigned.y - origin.y, assigned.z - origin.z).normalize();
        boltDir.lerp(this.spreadToTarget, k === 0 ? 0.65 : 0.32).normalize();
      }
      const bolt = this.levelPools.spreadBoltPool.acquire();
      bolt.mesh.position.copy(origin).addScaledVector(right, yawOff * 2).addScaledVector(up, pitchOff * 1.4);
      bolt.mesh.lookAt(
        bolt.mesh.position.x + boltDir.x,
        bolt.mesh.position.y + boltDir.y,
        bolt.mesh.position.z + boltDir.z
      );
      bolt.vel.copy(boltDir).multiplyScalar(76);
      bolt.life = 1.5;
      bolt.damage = SPREAD_BOLT_DAMAGE;
      bolt.isSpread = true;
      bolt.isDeflectedLance = false;
      bolt.homingRate = SPREAD_BOLT_HOMING_RATE * this.activeLevelDef.tuning.aimAssistScale;
      bolt.targetEnemyId = assigned?.enemyId;
      bolt.targetBossPortIdx = assigned?.bossPortIdx;
      this.playerBolts.push(bolt);
    }
    this.audio.playSpreadBlaster(this.spreadHeat);
  }
  fireRailGun() {
    const origin = this.tmpVec3.set(this.playerPos.x, this.playerPos.y + 1.1, this.playerPos.z - 1);
    const dir = this.tmpVec4.subVectors(this.aimWorld, origin).normalize();
    const beamLen = 115;
    const end = this.tmpVec5.copy(origin).addScaledVector(dir, beamLen);
    const hasTriBeam = this.activeUpgrades.has("tri_beam");
    this.vfxPool.spawnRailBeam(origin, end, dir, hasTriBeam);
    let hitCount = 0;
    const beamRadius = hasTriBeam ? 4.2 : 2.65;
    const railDmg = hasTriBeam ? 18 : 14.5;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.kind === "missile") continue;
      const pos = e.group.position.clone().add(new THREE15.Vector3(0, 0.95, 0));
      const dist = this.pointToSegmentDist(pos, origin, end);
      if (dist <= e.radius + beamRadius) {
        if (e.invulnerable) {
          this.spawnBurst(pos.clone().add(new THREE15.Vector3(0, 0, 0.9)), 15269887, 10, 12);
          this.audio.playArmorDeflect();
          continue;
        }
        hitCount++;
        e.shieldHp = 0;
        this.spawnBurst(pos, 62975, 8, 12);
        this.damageEnemy(i, railDmg, true);
      }
    }
    for (let i = this.railStriders.length - 1; i >= 0; i--) {
      const rs = this.railStriders[i];
      if (this.pointToSegmentDist(rs.group.position, origin, end) <= 2.3 + beamRadius) {
        hitCount++;
        rs.hp -= railDmg;
        if (rs.hp <= 0) this.destroyRailStrider(i, true);
      }
    }
    for (let i = this.aegisTanks.length - 1; i >= 0; i--) {
      const tk = this.aegisTanks[i];
      if (this.pointToSegmentDist(tk.group.position.clone().add(new THREE15.Vector3(0, 1.3, 0)), origin, end) <= 2.9 + beamRadius) {
        hitCount++;
        tk.shieldCharges = 0;
        tk.hp -= railDmg;
        if (tk.hp <= 0) this.destroyAegisTank(i, true);
      }
    }
    for (let i = this.heliosArtilleries.length - 1; i >= 0; i--) {
      const ha = this.heliosArtilleries[i];
      if (this.pointToSegmentDist(ha.group.position.clone().add(new THREE15.Vector3(0, 1.5, 0)), origin, end) <= 2.5 + beamRadius) {
        hitCount++;
        ha.hp = 0;
        this.destroyHeliosArtillery(i, true);
      }
    }
    if (this.modularEnemies) {
      hitCount += this.modularEnemies.hitWithRailSegment(origin, end, beamRadius, railDmg);
    }
    let bossArmorShattered = false;
    if (this.boss && !this.boss.dying) {
      for (const port of this.boss.ports) {
        if (port.destroyed) continue;
        const wp = port.group.getWorldPosition(this.tmpVec);
        const dist = this.pointToSegmentDist(wp, origin, end);
        if (dist <= (hasTriBeam ? 4.4 : 3.5)) {
          hitCount++;
          bossArmorShattered = true;
          this.spawnBurst(wp, 16755234, 16, 15);
          this.spawnBurst(wp, 15269887, 8, 13);
          this.spawnHexDisintegration(wp, 16765990);
          this.damageBossPort(port, hasTriBeam ? 17 : 14);
        }
      }
      if (bossArmorShattered) {
        this.audio.playBossHullGroan(this.boss.group.position.x - this.playerPos.x);
      }
    }
    let breachedGate = false;
    for (const h of this.laserHazards) {
      if (!h.active || h.state !== "active") continue;
      if (h.kind === "horizontal_sweep" || h.kind === "overhead_gate") {
        if (Math.abs(dir.z) > 0.05) {
          const t = (h.zPos - origin.z) / dir.z;
          if (t > 0 && t < beamLen) {
            const bx = THREE15.MathUtils.clamp(origin.x + dir.x * t, -DECK_HALF_WIDTH + 1.5, DECK_HALF_WIDTH - 1.5);
            const by = h.kind === "horizontal_sweep" ? 1.25 : 2.85;
            h.breached = true;
            h.breachX = bx;
            h.breachY = by;
            h.breachRadius = 2.6;
            h.breachTimer = 2.8;
            this.vfxPool.spawnHexBreachHole(bx, by, h.zPos, h.zSpeed, false);
            breachedGate = true;
            hitCount++;
            this.addScore(400);
          }
        }
      } else if (h.kind === "vertical_lanes") {
        for (const lx of h.laneXs) {
          const gatePt = this.tmpVec.set(lx, this.playerPos.y + 1.2, this.playerPos.z - 8);
          if (this.pointToSegmentDist(gatePt, origin, end) <= beamRadius + 1.8) {
            h.breached = true;
            h.breachX = lx;
            h.breachY = 1.45;
            h.breachRadius = 2.8;
            h.breachTimer = 2.8;
            this.vfxPool.spawnHexBreachHole(lx, 1.45, this.playerPos.z - 6, 0, true);
            breachedGate = true;
            hitCount++;
            this.addScore(400);
            break;
          }
        }
      }
    }
    this.audio.playRailFire();
    if (hitCount > 0) this.audio.playRailOverdrivePierce(hitCount);
    if (breachedGate) this.audio.playHexBreachShatter();
    this.railRecoilTimer = RAIL_RECOIL_DURATION;
    this.chromaTimer = 0.08;
    this.shakeIntensity = Math.max(this.shakeIntensity, hitCount > 0 ? 0.92 : 0.52);
    this.hitstopTimer = 0.04;
    if (hitCount >= 2) {
      this.addScore(hitCount * 400);
    }
    if (navigator.vibrate) navigator.vibrate([25, 20, 35]);
    this.emitState();
  }
  chargeRailFull() {
    this.railCapacitor = 1;
    this.railCharge = 1;
    this.emitState();
  }
  pointToSegmentDist(p, a, b) {
    const ab = this.tmpVec2.subVectors(b, a);
    const lenSq = ab.lengthSq();
    if (lenSq < 1e-6) return p.distanceTo(a);
    const t = THREE15.MathUtils.clamp(this.tmpVec6.subVectors(p, a).dot(ab) / lenSq, 0, 1);
    const proj = this.tmpVec6.copy(a).addScaledVector(ab, t);
    return p.distanceTo(proj);
  }
  // --- 5-Sector Wave & Enemy Spawner ---
  updateWaveSpawner(dt) {
    if (this.boss) return;
    this.waveElapsed += dt;
    if (!this.rusherSpawnedThisWave && (this.waveElapsed >= 2.2 || this.waveKills >= 2)) {
      this.rusherSpawnedThisWave = true;
      this.modularEnemies?.spawn("vanguard_rusher", 1, -38, this.sector);
      if (this.sector >= 3) {
        this.modularEnemies?.spawn("vanguard_rusher", 0, -48, this.sector);
      }
    }
    this.modularSpawnTimer -= dt;
    if (this.modularSpawnTimer <= 0 && this.modularEnemies) {
      const roster = ["aegis_bastion", "prism_splitter", "siphon_wraith", "artillery_mortar_cruiser"];
      const pick = roster[this.modularCycleIdx % roster.length];
      this.modularCycleIdx++;
      this.modularEnemies.spawn(pick, this.modularCycleIdx % 3, -46, this.sector);
      this.modularSpawnTimer = 3.2;
    }
    this.unitShowcaseTimer -= dt;
    if (this.unitShowcaseTimer <= 0 && this.railStriders.length + this.aegisTanks.length + this.heliosArtilleries.length < 4) {
      const slot = this.unitCycleIdx % 3;
      this.unitCycleIdx++;
      if (slot === 0 && this.railStriders.length < 2) {
        this.spawnRailStrider(this.unitCycleIdx % 2 === 0 ? -1 : 1);
      } else if (slot === 1 && this.aegisTanks.length < 2) {
        this.spawnAegisGroundTank();
      } else if (this.heliosArtilleries.length < 2) {
        this.spawnHeliosArtillery();
      }
      this.unitShowcaseTimer = 2.4;
    }
    if (this.waveKills >= this.waveKillsRequired && this.enemies.length === 0) {
      if (this.waveInSector >= WAVES_PER_SECTOR) {
        this.spawnBoss(this.sector);
        return;
      }
      this.waveInSector++;
      this.wave++;
      if (this.wave > this.bestWave) {
        this.bestWave = this.wave;
        this.saveProgress();
      }
      this.waveKills = 0;
      this.waveKillsRequired = 10 + this.wave * 2;
      this.rusherSpawnedThisWave = false;
      this.waveElapsed = 0;
      this.spawnTimer = 0.25;
      this.audio.playWaveClear();
      this.addScore(600 * this.wave);
      this.emitState();
      return;
    }
    this.spawnTimer -= dt;
    const maxConcurrent = Math.min(11, 5 + Math.floor(this.wave * 0.9));
    const remainingQuota = this.waveKillsRequired - (this.waveKills + this.enemies.length);
    if (this.spawnTimer <= 0 && this.enemies.length < maxConcurrent && remainingQuota > 0) {
      const slots = Math.min(maxConcurrent - this.enemies.length, remainingQuota);
      let burstCount = 1;
      if (this.enemies.length === 0 && slots >= 3) {
        burstCount = 3;
      } else if (slots >= 2 && (this.enemies.length <= 3 || Math.random() < 0.58)) {
        burstCount = 2;
      }
      for (let s = 0; s < burstCount; s++) {
        const roll = Math.random();
        if (roll < 0.4) {
          this.spawnTurret();
        } else if (roll < 0.8) {
          this.spawnShieldDrone();
        } else {
          const pos = this.findClearSpawnPos(1.15, -9.8, 9.8, 1.8, 4.2, -54, -44);
          this.spawnHomingMissile(pos.x, pos.y, pos.z);
        }
      }
      this.spawnTimer = Math.max(0.45, (1.02 - this.wave * 0.045) / this.currentSectorCfg.speedMult);
    }
    this.laserHazardTimer -= dt;
    if (this.laserHazardTimer <= 0) {
      this.spawnLaserGrid(this.pickNextHazardKind());
      this.laserHazardTimer = Math.max(3, (5.2 - this.wave * 0.14) / this.currentSectorCfg.speedMult);
    }
  }
  findClearSpawnPos(radius, minX, maxX, minY, maxY, minZ, maxZ) {
    let bestPos = new THREE15.Vector3(
      THREE15.MathUtils.lerp(minX, maxX, Math.random()),
      THREE15.MathUtils.lerp(minY, maxY, Math.random()),
      THREE15.MathUtils.lerp(minZ, maxZ, Math.random())
    );
    let bestClearance = -Infinity;
    for (let attempt = 0; attempt < 14; attempt++) {
      const cx = THREE15.MathUtils.lerp(minX, maxX, Math.random());
      const cy = THREE15.MathUtils.lerp(minY, maxY, Math.random());
      const cz = THREE15.MathUtils.lerp(minZ, maxZ, Math.random());
      let minClearance = Infinity;
      for (const other of this.enemies) {
        const dx = cx - other.group.position.x;
        const dy = cy - other.group.position.y;
        const dz = cz - other.group.position.z;
        const dist = Math.hypot(dx, dy, dz);
        const clearance = dist - (radius + other.radius + ENEMY_PROXIMITY_BUFFER);
        if (clearance < minClearance) minClearance = clearance;
      }
      if (minClearance >= 0.4) {
        return new THREE15.Vector3(cx, cy, cz);
      }
      if (minClearance > bestClearance) {
        bestClearance = minClearance;
        bestPos.set(cx, cy, cz);
      }
    }
    return bestPos;
  }
  pickNextHazardKind() {
    const all = ["horizontal_sweep", "overhead_gate", "vertical_lanes"];
    const candidates = this.lastHazardKind ? all.filter((k) => k !== this.lastHazardKind) : all;
    const roll = Math.random();
    let chosen;
    if (candidates.length === 3) {
      chosen = roll < 0.42 ? "overhead_gate" : roll < 0.82 ? "horizontal_sweep" : "vertical_lanes";
    } else if (candidates.includes("overhead_gate") && candidates.includes("horizontal_sweep")) {
      chosen = roll < 0.5 ? "overhead_gate" : "horizontal_sweep";
    } else {
      chosen = roll < 0.65 ? candidates[0] : candidates[1];
    }
    this.lastHazardKind = chosen;
    return chosen;
  }
  spawnTurret() {
    const e = this.levelPools.turretPool.acquire();
    const radius = 1.5;
    const pos = this.findClearSpawnPos(radius, -10, 10, 0, 0, -64, -52);
    const maxHp = 4 + Math.floor(this.wave * 0.4);
    e.id = this.nextEntityId++;
    e.group.position.set(pos.x, 0, pos.z);
    e.group.rotation.set(0, 0, 0);
    e.hp = maxHp;
    e.maxHp = maxHp;
    e.shieldHp = 0;
    e.vel.set(0, 0, 12.2 * this.currentSectorCfg.speedMult * this.activeLevelDef.tuning.enemySpeedScale);
    e.sepVel.set(0, 0, 0);
    e.baseY = 0;
    e.targetZ = 18;
    e.fireTimer = 1.15 + Math.random() * 0.9;
    e.age = 0;
    e.phase = Math.random() * Math.PI * 2;
    e.scoreValue = 250;
    e.radius = radius;
    e.hitFlash = 0;
    this.enemies.push(e);
  }
  spawnShieldDrone() {
    const e = this.levelPools.dronePool.acquire();
    const id = this.nextEntityId++;
    const radius = 1.45;
    const baseY = 1.75 + id % 3 * 0.95;
    const targetZ = PLAYER_DEFAULT_Z - (12.5 + id % 4 * 3.8);
    const pos = this.findClearSpawnPos(radius, -9.4, 9.4, baseY, baseY, -54, -44);
    e.group.position.set(pos.x, baseY, pos.z);
    e.group.rotation.order = "YXZ";
    const initialPitch = THREE15.MathUtils.degToRad(12);
    e.group.rotation.set(initialPitch, 0, 0);
    const initDistToCam = Math.max(8, this.camera.position.z - pos.z);
    const initApproachT = THREE15.MathUtils.clamp((66 - initDistToCam) / (66 - 18), 0, 1);
    const scaleMult = this.activeLevelDef.images.proceduralCharacters.gunshipScaleMult;
    e.group.scale.setScalar(THREE15.MathUtils.lerp(0.68, 1.18, initApproachT) * scaleMult);
    e.hullRipple?.update(0, this.elapsed, e.group);
    const maxHp = 3 + Math.floor(this.wave * 0.3);
    e.id = id;
    e.hp = maxHp;
    e.maxHp = maxHp;
    e.shieldHp = 4;
    e.vel.set(0, 0, 8.5 * this.currentSectorCfg.speedMult * this.activeLevelDef.tuning.enemySpeedScale);
    e.sepVel.set(0, 0, 0);
    e.baseY = baseY;
    e.targetZ = targetZ;
    e.fireTimer = 1.35 + Math.random() * 0.95;
    e.age = 0;
    e.phase = Math.random() * Math.PI * 2;
    e.scoreValue = 400;
    e.radius = radius;
    e.hitFlash = 0;
    e.pitchRad = initialPitch;
    e.firingLevelTimer = 0;
    e.muzzleFlashTimer = 0;
    e.vulnerableTimer = 0;
    e.invulnerable = false;
    this.enemies.push(e);
  }
  /**
   * Spawns the Special Vanguard Rusher enemy (once per wave):
   * 1. Rushes rapidly toward player to 2.0m away (closest approach), scaling larger, tilted forward +10°, INVULNERABLE.
   * 2. Hovers at 2.0m for 1.0 second, still tilted forward +10° and INVULNERABLE.
   * 3. Levels off (0°) -> tilts backward -18° (exposing glowing amber/lime ventral core) and retreats backward beyond 2.0m (to 3.5m away), becoming VULNERABLE (2x critical damage).
   */
  spawnRusher() {
    if (this.screen !== "playing") return;
    const e = this.levelPools.rusherPool.acquire();
    const id = this.nextEntityId++;
    const startX = THREE15.MathUtils.clamp(this.playerPos.x + (Math.random() - 0.5) * 4.5, -7.5, 7.5);
    const startY = THREE15.MathUtils.clamp(this.playerPos.y + 1.15, 1.3, 3.2);
    const startZ = -44;
    const minDist = Math.max(2, this.activeLevelDef.tuning.rusherMinDist);
    e.group.position.set(startX, startY, startZ);
    e.group.rotation.order = "YXZ";
    const rushPitch = THREE15.MathUtils.degToRad(10);
    e.group.rotation.set(rushPitch, 0, 0);
    e.group.scale.setScalar(0.68 * this.activeLevelDef.images.proceduralCharacters.gunshipScaleMult);
    e.hullRipple?.update(0, this.elapsed, e.group);
    const maxHp = 6 + Math.floor(this.sector * 1.5);
    e.id = id;
    e.hp = maxHp;
    e.maxHp = maxHp;
    e.shieldHp = 0;
    e.vel.set(0, 0, 42);
    e.sepVel.set(0, 0, 0);
    e.baseY = startY;
    e.targetZ = this.playerPos.z - minDist;
    e.fireTimer = 99;
    e.age = 0;
    e.phase = Math.random() * Math.PI * 2;
    e.scoreValue = 850;
    e.radius = 1.35;
    e.hitFlash = 0;
    e.pitchRad = rushPitch;
    e.invulnerable = true;
    e.rusherPhase = "rush";
    e.rusherHoverTimer = 1;
    e.vulnerableTimer = 0;
    this.enemies.push(e);
    this.audio.playMissileWarn();
    this.emitState();
  }
  spawnHomingMissile(x, y, z) {
    const e = this.levelPools.missilePool.acquire();
    e.id = this.nextEntityId++;
    e.group.position.set(x, y, z);
    e.group.rotation.set(0, 0, 0);
    e.hp = 2;
    e.maxHp = 2;
    e.shieldHp = 0;
    e.vel.set(0, 0, 15.5 * this.activeLevelDef.tuning.enemySpeedScale);
    e.sepVel.set(0, 0, 0);
    e.baseY = y;
    e.targetZ = PLAYER_DEFAULT_Z;
    e.fireTimer = 99;
    e.age = 0;
    e.phase = Math.random() * Math.PI * 2;
    e.scoreValue = 200;
    e.radius = 1.15;
    e.hitFlash = 0;
    e.homingActive = true;
    this.enemies.push(e);
    this.audio.playMissileWarn();
  }
  spawnLaserGrid(kind) {
    if (kind === "horizontal_sweep") {
      const h = this.levelPools.hazardHorizontalPool.acquire();
      const zStart = -48;
      h.group.position.set(0, 0, 0);
      h.state = "telegraph";
      h.timer = 0;
      h.telegraphDur = 0.65;
      h.activeDur = 3.1;
      h.zPos = zStart;
      h.zSpeed = 25 * this.currentSectorCfg.speedMult * this.activeLevelDef.tuning.enemySpeedScale;
      for (const w of h.warnLines) {
        w.visible = true;
        w.position.set(0, 1.25, zStart);
      }
      if (h.movingRoot) {
        h.movingRoot.position.set(0, 0, zStart);
        h.movingRoot.visible = false;
      }
      this.laserHazards.push(h);
    } else if (kind === "overhead_gate") {
      const h = this.levelPools.hazardOverheadPool.acquire();
      const zStart = -50;
      h.group.position.set(0, 0, 0);
      h.state = "telegraph";
      h.timer = 0;
      h.telegraphDur = 0.72;
      h.activeDur = 3.1;
      h.zPos = zStart;
      h.zSpeed = 24 * this.currentSectorCfg.speedMult * this.activeLevelDef.tuning.enemySpeedScale;
      for (const w of h.warnLines) {
        w.visible = true;
        w.position.set(0, 2.35, zStart);
      }
      if (h.movingRoot) {
        h.movingRoot.position.set(0, 0, zStart);
        h.movingRoot.visible = false;
      }
      this.laserHazards.push(h);
    } else {
      const h = this.levelPools.hazardVerticalPool.acquire();
      h.group.position.set(0, 0, 0);
      h.state = "telegraph";
      h.timer = 0;
      h.telegraphDur = 1.05;
      h.activeDur = 1.45;
      h.zPos = 0;
      h.zSpeed = 0;
      h.laneXs.length = 0;
      for (let i = 0; i < h.beams.length; i++) {
        const lx = -8.2 + i * 8.2 + (Math.random() - 0.5) * 2.2;
        h.laneXs.push(lx);
        h.warnLines[i].position.set(lx, 0.08, -24);
        h.warnLines[i].visible = true;
        h.beams[i].position.set(lx, 1.35, -24);
        h.beams[i].visible = false;
      }
      this.audio.playArtilleryHum(THREE15.MathUtils.clamp((h.laneXs[1] ?? 0) - this.playerPos.x, -8, 8));
      this.laserHazards.push(h);
    }
  }
  clearTwinValkyriesBoss() {
    if (this.twinValkyriesRig) {
      this.twinValkyriesRig.root.parent?.remove(this.twinValkyriesRig.root);
      this.twinValkyriesRig = null;
    }
    if (this.dreadnoughtMk1Rig) {
      this.dreadnoughtMk1Rig.root.parent?.remove(this.dreadnoughtMk1Rig.root);
      this.dreadnoughtMk1Rig = null;
    }
    if (this.leviathanRig) {
      this.leviathanRig.root.parent?.remove(this.leviathanRig.root);
      this.leviathanRig = null;
    }
    if (this.hyperionRig) {
      this.hyperionRig.root.parent?.remove(this.hyperionRig.root);
      this.hyperionRig = null;
    }
    if (this.omegaRig) {
      this.omegaRig.root.parent?.remove(this.omegaRig.root);
      this.omegaRig = null;
    }
    this.dreadnoughtPhase = 1;
    this.environmentPools?.setSplineCurve(55e-5, 0);
    for (const ch of this.bossHiddenChildren) ch.visible = true;
    this.bossHiddenChildren = [];
  }
  spawnBoss(tier) {
    this.audio.setBossIntensity(true);
    this.clearTwinValkyriesBoss();
    const b = this.levelPools.bossPool.acquire();
    b.group.position.set(0, 0.4, -68);
    b.group.rotation.set(0, 0, 0);
    const sectorMod = (Math.max(1, tier) - 1) % 5 + 1;
    b.group.scale.setScalar(sectorMod === 3 ? 1.15 : 1.48);
    const activePortCount = tier >= 2 ? 5 : 4;
    const portHp = 22 + tier * 6;
    for (let idx = 0; idx < b.ports.length; idx++) {
      const port = b.ports[idx];
      const enabled = idx < activePortCount;
      port.hp = enabled ? portHp : 0;
      port.maxHp = portHp;
      port.destroyed = !enabled;
      port.hitFlash = 0;
      port.group.visible = enabled;
      port.group.position.copy(port.localOffset);
    }
    const cfg = this.deviceLevelPack.getLevel(tier).sector;
    b.tier = tier;
    b.name = sectorMod === 1 ? "DREADNOUGHT MK-I ASSAULT CARRIER" : sectorMod === 2 ? "LEVIATHAN RAIL-SERPENT" : sectorMod === 3 ? "OBSIDIAN TWIN-VALKYRIES" : sectorMod === 4 ? "HYPERION CITADEL MK-2 ORBITAL FORTRESS" : "SINGULARITY CORE OMEGA";
    b.targetZ = sectorMod === 3 ? -18 : sectorMod === 4 ? -28 : sectorMod === 5 ? -24 : -22;
    const bossTime = sectorMod === 4 ? 60 : BOSS_TIME_LIMIT;
    b.timeLeft = bossTime;
    b.maxTime = bossTime;
    b.attackTimer = 1.4;
    b.laserTimer = 3.6;
    b.missileTimer = 4.8;
    b.dying = false;
    b.deathTimer = 0;
    b.nextExplosionAt = 0;
    b.explosionStep = 0;
    const hideDefaultBossHull = () => {
      const portSet = new Set(b.ports.map((p) => p.group));
      for (const ch of b.group.children) {
        if (!portSet.has(ch)) {
          ch.visible = false;
          this.bossHiddenChildren.push(ch);
        }
      }
    };
    if (sectorMod === 1) {
      hideDefaultBossHull();
      b.group.scale.setScalar(1);
      this.dreadnoughtMk1Rig = buildDreadnoughtMk1Rig();
      this.dreadnoughtPhase = 1;
      b.group.add(this.dreadnoughtMk1Rig.root);
    } else if (sectorMod === 2) {
      hideDefaultBossHull();
      b.group.scale.setScalar(1);
      this.leviathanRig = buildLeviathanSerpentRig();
      b.group.add(this.leviathanRig.root);
    } else if (sectorMod === 3) {
      hideDefaultBossHull();
      b.group.scale.setScalar(1);
      this.twinValkyriesRig = buildObsidianTwinValkyriesBoss();
      b.group.add(this.twinValkyriesRig.root);
      this.valkyrieSweepZ = -12;
      this.valkyrieSweepY = 1.3;
    } else if (sectorMod === 4) {
      hideDefaultBossHull();
      b.group.scale.setScalar(1);
      this.hyperionRig = buildHyperionCitadelRig();
      b.group.add(this.hyperionRig.root);
    } else if (sectorMod === 5) {
      hideDefaultBossHull();
      b.group.scale.setScalar(1);
      this.omegaRig = buildSingularityOmegaRig();
      b.group.add(this.omegaRig.root);
      this.audio.playBossFormMorph();
    }
    this.boss = b;
    this.emitState();
  }
  // --- Update Entities ---
  updateEnemies(dt) {
    const count = this.enemies.length;
    while (this.sepTargetsPool.length < count) {
      this.sepTargetsPool.push(new THREE15.Vector3());
    }
    const sepTargets = this.sepTargetsPool;
    for (let i = 0; i < count; i++) {
      sepTargets[i].set(0, 0, 0);
    }
    for (let i = 0; i < count; i++) {
      const a = this.enemies[i];
      for (let j = i + 1; j < count; j++) {
        const b = this.enemies[j];
        let dx = a.group.position.x - b.group.position.x;
        let dy = a.group.position.y - b.group.position.y;
        let dz = a.group.position.z - b.group.position.z;
        if (a.kind === "turret" && b.kind === "turret") {
          dy = 0;
        }
        const distSq = dx * dx + dy * dy + dz * dz;
        const minSep = a.radius + b.radius + ENEMY_PROXIMITY_BUFFER;
        const detectDist = minSep + ENEMY_DETECT_EXTRA;
        if (distSq >= detectDist * detectDist) continue;
        let dist = Math.sqrt(distSq);
        if (dist < 1e-3) {
          const angle = (a.id * 7 + b.id * 13) % 360 * (Math.PI / 180);
          dx = Math.cos(angle);
          dy = a.kind === "turret" && b.kind === "turret" ? 0 : 0.15;
          dz = Math.sin(angle);
          dist = Math.hypot(dx, dy, dz);
        }
        const invDist = 1 / dist;
        const nx = dx * invDist;
        const ny = dy * invDist;
        const nz = dz * invDist;
        const proxT = 1 - dist / detectDist;
        let push = proxT * 9;
        if (dist < minSep) {
          const urgentT = 1 - dist / minSep;
          push += urgentT * urgentT * 20;
        }
        sepTargets[i].x += nx * push;
        sepTargets[i].y += ny * push;
        sepTargets[i].z += nz * push;
        sepTargets[j].x -= nx * push;
        sepTargets[j].y -= ny * push;
        sepTargets[j].z -= nz * push;
      }
    }
    for (let i = 0; i < count; i++) {
      const e = this.enemies[i];
      e.age += dt;
      if (e.hitFlash > 0) e.hitFlash -= dt;
      const steer = sepTargets[i];
      if (steer.lengthSq() > 16 * 16) {
        steer.setLength(16);
      }
      e.sepVel.lerp(steer, Math.min(1, dt * 9.5));
      if (e.kind === "turret") {
        const forwardZ = THREE15.MathUtils.clamp(e.vel.z + e.sepVel.z * 0.55, 6.8, 17.5);
        const maxTurretZ = this.playerPos.z - 12.5;
        if (e.group.position.z < maxTurretZ) {
          e.group.position.z = Math.min(maxTurretZ, e.group.position.z + forwardZ * dt);
        }
        e.group.position.x += e.sepVel.x * dt;
        e.group.position.x = THREE15.MathUtils.clamp(e.group.position.x, -DECK_HALF_WIDTH + 1.3, DECK_HALF_WIDTH - 1.3);
        e.group.position.y = 0.22;
        const dx = this.playerPos.x - e.group.position.x;
        const dz = this.playerPos.z - e.group.position.z;
        e.group.rotation.y = Math.atan2(dx, dz) + Math.PI;
        e.fireTimer -= dt;
        if (e.fireTimer <= 0 && e.group.position.z > -48 && e.group.position.z < this.playerPos.z - 7) {
          this.fireEnemyBolt(e.group.position.clone().add(new THREE15.Vector3(0, 1.35, 0)), 18, ENEMY_BOLT_TURN_RATE);
          e.fireTimer = Math.max(1.2, 2.1 - this.wave * 0.06);
        }
      } else if (e.kind === "drone") {
        if (e.vulnerableTimer && e.vulnerableTimer > 0) {
          e.vulnerableTimer = Math.max(0, e.vulnerableTimer - dt);
        }
        const isVulnerable = (e.vulnerableTimer ?? 0) > 0;
        if (e.group.position.z < e.targetZ) {
          e.group.position.z += Math.min(e.targetZ - e.group.position.z, 15 * dt);
        }
        e.group.position.z = THREE15.MathUtils.clamp(e.group.position.z + e.sepVel.z * 0.65 * dt, -48, this.playerPos.z - 13);
        const strafeVx = Math.sin(e.age * 1.9 + e.phase) * (isVulnerable ? 2.4 : 6.4);
        e.group.position.x += (strafeVx + e.sepVel.x) * dt;
        e.group.position.x = THREE15.MathUtils.clamp(e.group.position.x, -DECK_HALF_WIDTH + 1.5, DECK_HALF_WIDTH - 1.5);
        const targetY = Math.max(2.6, e.baseY + 0.5) + Math.sin(e.age * 3 + e.phase) * 0.42;
        e.group.position.y = THREE15.MathUtils.lerp(e.group.position.y, targetY, Math.min(1, dt * 6));
        e.group.position.y = THREE15.MathUtils.clamp(e.group.position.y + e.sepVel.y * 0.42 * dt, 2.4, 5.6);
        const distToCam = Math.max(8, this.camera.position.z - e.group.position.z);
        const approachT = THREE15.MathUtils.clamp((66 - distToCam) / (66 - 18), 0, 1);
        const targetScale = THREE15.MathUtils.lerp(0.68, 1.18, approachT);
        const curScale = THREE15.MathUtils.lerp(e.group.scale.x, targetScale, Math.min(1, dt * 8));
        e.group.scale.setScalar(curScale);
        if (e.firingLevelTimer && e.firingLevelTimer > 0) {
          e.firingLevelTimer = Math.max(0, e.firingLevelTimer - dt);
        }
        e.fireTimer -= dt;
        const canFireRange = e.group.position.z > -44 && !isVulnerable;
        const chargingAttack = canFireRange && e.fireTimer <= 0.45 && e.fireTimer > 0;
        const levelingToFire = (e.firingLevelTimer ?? 0) > 0;
        const targetPitchDeg = isVulnerable ? -18 : levelingToFire ? 0 : chargingAttack ? 15 : 12;
        e.pitchRad = THREE15.MathUtils.lerp(
          e.pitchRad ?? THREE15.MathUtils.degToRad(12),
          THREE15.MathUtils.degToRad(targetPitchDeg),
          Math.min(1, dt * 13)
        );
        const dxToPlayer = this.playerPos.x - e.group.position.x;
        const dzToPlayer = Math.max(4, this.playerPos.z - e.group.position.z);
        const targetYaw = THREE15.MathUtils.clamp(Math.atan2(dxToPlayer, dzToPlayer) * 0.16, -0.22, 0.22);
        const targetRoll = THREE15.MathUtils.clamp(-strafeVx * 0.082, -0.58, 0.58);
        e.group.rotation.order = "YXZ";
        e.group.rotation.y = THREE15.MathUtils.lerp(e.group.rotation.y, targetYaw, Math.min(1, dt * 6));
        e.group.rotation.x = e.pitchRad;
        e.group.rotation.z = THREE15.MathUtils.lerp(e.group.rotation.z, targetRoll, Math.min(1, dt * 7));
        if (e.chargeIndicators) {
          const chargeOp = chargingAttack ? 0.55 + 0.45 * Math.sin(this.elapsed * 28) : 0.12;
          for (const ci of e.chargeIndicators) {
            ci.material.opacity = chargeOp;
          }
        }
        if (e.ventralCore) {
          const corePulse = isVulnerable ? 1.35 + 0.25 * Math.sin(this.elapsed * 20) : 0.9;
          e.ventralCore.scale.set(1.2 * corePulse, 0.72 * corePulse, 1.35 * corePulse);
          e.ventralCore.material.color.setHex(isVulnerable ? 8191803 : 16752128);
        }
        if (e.thrusterFlames) {
          for (let fIdx = 0; fIdx < e.thrusterFlames.length; fIdx++) {
            const flame = e.thrusterFlames[fIdx];
            const flicker = 0.86 + 0.28 * Math.sin(this.elapsed * 32 + e.phase + fIdx * 1.7);
            flame.scale.set(1, flicker, 1);
          }
        }
        if (e.muzzleFlash) {
          if (e.muzzleFlashTimer && e.muzzleFlashTimer > 0) {
            e.muzzleFlashTimer = Math.max(0, e.muzzleFlashTimer - dt);
            e.muzzleFlash.visible = e.muzzleFlashTimer > 0;
            const flashScale = 0.6 + e.muzzleFlashTimer / 0.12 * 0.9;
            e.muzzleFlash.scale.set(flashScale, flashScale, flashScale * 1.8);
          } else {
            e.muzzleFlash.visible = false;
          }
        }
        e.hullRipple?.update(dt, this.elapsed, e.group);
        if (e.fireTimer <= 0 && canFireRange) {
          e.firingLevelTimer = 0.42;
          e.muzzleFlashTimer = 0.12;
          let muzzleOrigin;
          if (e.muzzleFlash) {
            e.group.updateMatrixWorld(true);
            muzzleOrigin = e.muzzleFlash.getWorldPosition(new THREE15.Vector3());
          } else {
            muzzleOrigin = e.group.position.clone().add(new THREE15.Vector3(0, 0.25, 1.5));
          }
          this.fireEnemyBolt(
            muzzleOrigin,
            19,
            Math.min(ENEMY_BOLT_TURN_RATE + 0.1, ENEMY_BOLT_MAX_TURN_RATE)
          );
          e.fireTimer = Math.max(1.3, 2.25 - this.wave * 0.06);
        }
      } else if (e.kind === "rusher") {
        const minDist = Math.max(2, this.activeLevelDef.tuning.rusherMinDist);
        const retreatDist = Math.max(minDist + 1, this.activeLevelDef.tuning.rusherRetreatDist);
        const hoverZ = this.playerPos.z - minDist;
        const retreatZ = this.playerPos.z - retreatDist;
        const targetX = THREE15.MathUtils.clamp(this.playerPos.x + Math.sin(e.age * 2.2) * 1.1, -9.5, 9.5);
        const targetY = THREE15.MathUtils.clamp(this.playerPos.y + 1.15, 1.25, 3.8);
        let targetPitchDeg = 10;
        if (e.rusherPhase === "rush") {
          e.invulnerable = true;
          targetPitchDeg = 10;
          const dz = hoverZ - e.group.position.z;
          const stepZ = Math.min(dz, 44 * dt);
          e.group.position.z = Math.min(hoverZ, e.group.position.z + Math.max(0, stepZ));
          e.group.position.x = THREE15.MathUtils.lerp(e.group.position.x, targetX, Math.min(1, dt * 4.5));
          e.group.position.y = THREE15.MathUtils.lerp(e.group.position.y, targetY, Math.min(1, dt * 4.5));
          if (e.group.position.z >= hoverZ - 0.08) {
            e.group.position.z = hoverZ;
            e.rusherPhase = "hover";
            e.rusherHoverTimer = 1;
          }
        } else if (e.rusherPhase === "hover") {
          e.invulnerable = true;
          targetPitchDeg = 10;
          e.group.position.z = Math.min(hoverZ, THREE15.MathUtils.lerp(e.group.position.z, hoverZ, Math.min(1, dt * 14)));
          e.group.position.x = THREE15.MathUtils.lerp(e.group.position.x, targetX, Math.min(1, dt * 3.5));
          e.group.position.y = THREE15.MathUtils.lerp(e.group.position.y, targetY + Math.sin(e.age * 10) * 0.08, Math.min(1, dt * 8));
          e.rusherHoverTimer = Math.max(0, (e.rusherHoverTimer ?? 1) - dt);
          if (e.rusherHoverTimer <= 0) {
            e.rusherPhase = "retreat";
          }
        } else if (e.rusherPhase === "retreat") {
          e.invulnerable = true;
          targetPitchDeg = -18;
          e.group.position.z = Math.min(hoverZ, Math.max(retreatZ, e.group.position.z - 5.2 * dt));
          e.group.position.x = THREE15.MathUtils.lerp(e.group.position.x, targetX, Math.min(1, dt * 2.5));
          e.group.position.y = THREE15.MathUtils.lerp(e.group.position.y, targetY + 0.35, Math.min(1, dt * 5));
          if (e.group.position.z <= retreatZ + 0.08) {
            e.group.position.z = retreatZ;
            e.rusherPhase = "vulnerable";
            e.invulnerable = false;
            e.vulnerableTimer = 99;
          }
        } else {
          e.invulnerable = false;
          targetPitchDeg = -18;
          const holdZ = this.playerPos.z - (retreatDist + 0.3);
          e.group.position.z = Math.min(hoverZ, THREE15.MathUtils.lerp(e.group.position.z, holdZ, Math.min(1, dt * 3.5)));
          e.group.position.x = THREE15.MathUtils.lerp(
            e.group.position.x,
            THREE15.MathUtils.clamp(this.playerPos.x + Math.sin(e.age * 2) * 2.2, -9.5, 9.5),
            Math.min(1, dt * 2.4)
          );
          e.group.position.y = THREE15.MathUtils.lerp(e.group.position.y, targetY + 0.35, Math.min(1, dt * 5));
        }
        const distToPlayerZ = Math.max(minDist, this.playerPos.z - e.group.position.z);
        const approachScaleT = THREE15.MathUtils.clamp((44 - distToPlayerZ) / (44 - minDist), 0, 1);
        const targetScale = THREE15.MathUtils.lerp(0.48, 0.78, approachScaleT) * this.activeLevelDef.images.proceduralCharacters.gunshipScaleMult;
        e.group.scale.setScalar(THREE15.MathUtils.lerp(e.group.scale.x, targetScale, Math.min(1, dt * 10)));
        e.pitchRad = THREE15.MathUtils.lerp(
          e.pitchRad ?? THREE15.MathUtils.degToRad(10),
          THREE15.MathUtils.degToRad(targetPitchDeg),
          Math.min(1, dt * 12)
        );
        e.group.rotation.order = "YXZ";
        e.group.rotation.x = e.pitchRad;
        e.group.rotation.y = 0;
        e.group.rotation.z = Math.sin(e.age * 4) * 0.06;
        if (e.chargeIndicators) {
          const rushGlow = e.invulnerable ? 0.65 + 0.35 * Math.sin(this.elapsed * 26) : 0.08;
          for (const ci of e.chargeIndicators) {
            ci.material.opacity = rushGlow;
          }
        }
        if (e.ventralCore) {
          const exposed = e.rusherPhase === "retreat" || e.rusherPhase === "vulnerable";
          const pulse = exposed ? 1.5 + 0.35 * Math.sin(this.elapsed * 22) : 0.7;
          e.ventralCore.scale.set(1.25 * pulse, 0.8 * pulse, 1.4 * pulse);
          e.ventralCore.material.color.setHex(
            e.rusherPhase === "vulnerable" ? 8191803 : 16752128
          );
        }
        if (e.thrusterFlames) {
          for (let fIdx = 0; fIdx < e.thrusterFlames.length; fIdx++) {
            const flame = e.thrusterFlames[fIdx];
            const boost = e.rusherPhase === "rush" ? 1.55 : 0.95;
            flame.scale.set(1, boost + 0.25 * Math.sin(this.elapsed * 34 + fIdx), 1);
          }
        }
        e.hullRipple?.update(dt, this.elapsed, e.group);
      } else if (e.kind === "missile") {
        const playerTarget = this.tmpVec.set(this.playerPos.x, this.playerPos.y + 1, this.playerPos.z);
        const missileSpeed = 16;
        if (e.homingActive) {
          const distToTarget = e.group.position.distanceTo(playerTarget);
          if (e.group.position.z >= this.playerPos.z - ENEMY_MISSILE_CUTOFF_Z || distToTarget <= ENEMY_MISSILE_BREAK_DIST) {
            e.homingActive = false;
          } else {
            const curDir = this.tmpVec2.copy(e.vel).normalize();
            const desiredDir = new THREE15.Vector3().subVectors(playerTarget, e.group.position).normalize();
            const dot = THREE15.MathUtils.clamp(curDir.dot(desiredDir), -1, 1);
            if (dot < 0.42) {
              e.homingActive = false;
            } else {
              const angle = Math.acos(dot);
              const maxTurn = ENEMY_MISSILE_TURN_RATE * dt;
              if (angle > 5e-4) {
                if (angle <= maxTurn) {
                  curDir.copy(desiredDir);
                } else {
                  const axis = new THREE15.Vector3().crossVectors(curDir, desiredDir);
                  if (axis.lengthSq() > 1e-8) {
                    axis.normalize();
                    curDir.applyAxisAngle(axis, maxTurn).normalize();
                  }
                }
              }
              if (curDir.z < 0.52) {
                curDir.z = 0.52;
                curDir.normalize();
              }
              e.vel.copy(curDir).multiplyScalar(missileSpeed);
              e.vel.addScaledVector(e.sepVel, 0.35 * dt * 8);
              e.vel.setLength(missileSpeed);
            }
          }
        }
        e.vel.z = Math.max(e.vel.z, 9.5);
        e.group.position.addScaledVector(e.vel, dt);
        e.group.position.x = THREE15.MathUtils.clamp(e.group.position.x, -DECK_HALF_WIDTH + 1, DECK_HALF_WIDTH - 1);
        e.group.position.y = THREE15.MathUtils.clamp(e.group.position.y, 0.9, 6.2);
        e.group.lookAt(e.group.position.clone().add(e.vel));
        e.group.rotateY(Math.PI);
        if (Math.random() < (e.homingActive ? 0.45 : 0.22)) {
          this.spawnSpark(e.group.position.clone(), 16733474, 0.25, 0.35);
        }
      }
    }
    for (let iter = 0; iter < 2; iter++) {
      for (let i = 0; i < count; i++) {
        const a = this.enemies[i];
        if (a.kind === "rusher") continue;
        for (let j = i + 1; j < count; j++) {
          const b = this.enemies[j];
          if (b.kind === "rusher") continue;
          let dx = a.group.position.x - b.group.position.x;
          let dy = a.group.position.y - b.group.position.y;
          let dz = a.group.position.z - b.group.position.z;
          if (a.kind === "turret" && b.kind === "turret") {
            dy = 0;
          }
          const minAllowed = a.radius + b.radius + ENEMY_MIN_HARD_GAP;
          const distSq = dx * dx + dy * dy + dz * dz;
          if (distSq >= minAllowed * minAllowed) continue;
          let dist = Math.sqrt(distSq);
          if (dist < 1e-3) {
            const angle = (a.id * 11 + b.id * 17) % 360 * (Math.PI / 180);
            dx = Math.cos(angle);
            dy = 0;
            dz = Math.sin(angle);
            dist = 1;
          }
          const overlap = (minAllowed - dist) * 0.5;
          const inv = 1 / dist;
          const px = dx * inv * overlap;
          const py = dy * inv * overlap;
          const pz = dz * inv * overlap;
          a.group.position.x = THREE15.MathUtils.clamp(a.group.position.x + px, -DECK_HALF_WIDTH + 1.2, DECK_HALF_WIDTH - 1.2);
          a.group.position.z += pz;
          if (a.kind !== "turret") {
            a.group.position.y = THREE15.MathUtils.clamp(a.group.position.y + py, 1.35, 5.4);
          }
          b.group.position.x = THREE15.MathUtils.clamp(b.group.position.x - px, -DECK_HALF_WIDTH + 1.2, DECK_HALF_WIDTH - 1.2);
          b.group.position.z -= pz;
          if (b.kind !== "turret") {
            b.group.position.y = THREE15.MathUtils.clamp(b.group.position.y - py, 1.35, 5.4);
          }
        }
      }
    }
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.kind !== "rusher") {
        const distToPlayer = e.group.position.distanceTo(
          this.tmpVec.set(this.playerPos.x, this.playerPos.y + 1, this.playerPos.z)
        );
        if (distToPlayer < e.radius + 0.78 && this.dodgeTimer <= 0) {
          const isProjectile = e.kind === "missile";
          const shielded = this.shieldCharges > 0 && this.invulnTimer <= 0;
          this.hitPlayer(e.group.position, isProjectile ? "projectile" : "obstacle");
          if (isProjectile && shielded) {
            this.levelPools.releaseEnemy(e);
            this.enemies.splice(i, 1);
          } else {
            this.destroyEnemy(i, false);
          }
          continue;
        }
      }
      if (e.group.position.z > this.camera.position.z + 4) {
        this.levelPools.releaseEnemy(e);
        this.enemies.splice(i, 1);
      }
    }
  }
  fireEnemyBolt(origin, speed, turnRate = ENEMY_BOLT_TURN_RATE) {
    if (this.enemyBolts.length >= MAX_ENEMY_BOLTS) return;
    const dir = this.tmpVec6.set(this.playerPos.x - origin.x, this.playerPos.y + 1.05 - origin.y, this.playerPos.z - origin.z).normalize();
    const b = this.levelPools.enemyBoltPool.acquire();
    b.group.position.copy(origin);
    b.group.lookAt(origin.x + dir.x, origin.y + dir.y, origin.z + dir.z);
    b.vel.copy(dir).multiplyScalar(speed);
    b.speed = speed;
    b.turnRate = Math.min(turnRate, ENEMY_BOLT_MAX_TURN_RATE);
    b.homingActive = true;
    b.trailTimer = 0.04;
    b.life = 4.5;
    b.radius = 0.44;
    b.ring.visible = b.vfxEnabled !== false;
    this.enemyBolts.push(b);
  }
  updateLaserHazards(dt) {
    for (let i = this.laserHazards.length - 1; i >= 0; i--) {
      const h = this.laserHazards[i];
      h.timer += dt;
      if (h.state === "telegraph") {
        const blink = 0.25 + 0.55 * Math.abs(Math.sin(h.timer * 18));
        for (const w of h.warnLines) {
          w.material.opacity = blink;
        }
        if (h.timer >= h.telegraphDur) {
          h.state = "active";
          h.timer = 0;
          for (const w of h.warnLines) w.visible = false;
          if (h.movingRoot) {
            h.movingRoot.visible = true;
          } else {
            for (const b of h.beams) b.visible = true;
          }
        }
      } else if (h.state === "active") {
        if (h.kind === "horizontal_sweep") {
          h.zPos += h.zSpeed * dt;
          if (h.movingRoot) {
            h.movingRoot.position.z = h.zPos;
          }
          const crackle = 0.8 + 0.2 * Math.sin(this.elapsed * 42);
          for (const b of h.beams) {
            b.scale.set(crackle, 1, crackle);
          }
          if (h.sfxEnabled !== false && Math.abs(h.zPos - this.playerPos.z) < 4.5 && !this.dopplerPlayedHazards.has(h)) {
            this.dopplerPlayedHazards.add(h);
            this.audio.playDopplerFlyBy(-this.playerPos.x * 0.45);
          }
          const dzHurdle = Math.abs(h.zPos - this.playerPos.z);
          const inBreachHurdle = Boolean(h.breached && Math.abs(this.playerPos.x - (h.breachX ?? 0)) < (h.breachRadius ?? 2.6));
          if (dzHurdle < 0.76 && this.playerPos.y < 2 && !inBreachHurdle) {
            if (this.dodgeTimer > 0) {
              this.tryTriggerNearMissGraze(h, this.playerPos.x, this.playerPos.y + 1, h.zPos);
            } else {
              this.hitPlayer(new THREE15.Vector3(this.playerPos.x, 1.25, h.zPos - 0.8), "obstacle");
            }
          } else if (this.grazeWindowTimer > 0 && dzHurdle < 0.76 + GRAZE_DISTANCE_METERS && this.playerPos.y < 2 + GRAZE_DISTANCE_METERS) {
            this.tryTriggerNearMissGraze(h, this.playerPos.x, this.playerPos.y + 1, h.zPos);
          }
          if (h.zPos > 16 || h.timer >= h.activeDur) {
            this.levelPools.releaseLaserHazard(h);
            this.laserHazards.splice(i, 1);
          }
        } else if (h.kind === "overhead_gate") {
          h.zPos += h.zSpeed * dt;
          if (h.movingRoot) {
            h.movingRoot.position.z = h.zPos;
          }
          if (h.sfxEnabled !== false && Math.abs(h.zPos - this.playerPos.z) < 4.8 && !this.dopplerPlayedHazards.has(h)) {
            this.dopplerPlayedHazards.add(h);
            this.audio.playDopplerFlyBy(-this.playerPos.x * 0.45);
          }
          const playerTop = this.playerPos.y + (this.ducking ? PLAYER_HEIGHT_DUCKING : PLAYER_HEIGHT_STANDING);
          const dzGate = Math.abs(h.zPos - this.playerPos.z);
          const inBreachGate = Boolean(h.breached && Math.abs(this.playerPos.x - (h.breachX ?? 0)) < (h.breachRadius ?? 2.6));
          if (dzGate < 0.9 && playerTop > 2.15 && !inBreachGate) {
            if (this.dodgeTimer > 0) {
              this.tryTriggerNearMissGraze(h, this.playerPos.x, this.playerPos.y + 1.2, h.zPos);
            } else {
              this.hitPlayer(new THREE15.Vector3(this.playerPos.x, this.playerPos.y + 1.4, h.zPos - 0.8), "obstacle");
            }
          } else if (this.grazeWindowTimer > 0 && dzGate < 0.9 + GRAZE_DISTANCE_METERS && playerTop > 2.15 - GRAZE_DISTANCE_METERS) {
            this.tryTriggerNearMissGraze(h, this.playerPos.x, this.playerPos.y + 1.2, h.zPos);
          }
          if (h.zPos > 16 || h.timer >= h.activeDur) {
            this.levelPools.releaseLaserHazard(h);
            this.laserHazards.splice(i, 1);
          }
        } else {
          for (const lx of h.laneXs) {
            const dxLane = Math.abs(lx - this.playerPos.x);
            const inBreachLane = Boolean(h.breached && Math.abs(lx - (h.breachX ?? 999)) < 1.5);
            if (dxLane < 0.88 && !inBreachLane) {
              if (this.dodgeTimer > 0) {
                this.tryTriggerNearMissGraze(h, lx, this.playerPos.y + 1.1, this.playerPos.z - 0.4);
              } else {
                this.hitPlayer(new THREE15.Vector3(lx, this.playerPos.y + 1.1, this.playerPos.z - 0.6), "obstacle");
              }
              break;
            } else if (this.grazeWindowTimer > 0 && dxLane < 0.88 + GRAZE_DISTANCE_METERS) {
              this.tryTriggerNearMissGraze(h, lx, this.playerPos.y + 1.1, this.playerPos.z - 0.4);
              break;
            }
          }
          if (h.timer >= h.activeDur) {
            this.levelPools.releaseLaserHazard(h);
            this.laserHazards.splice(i, 1);
          }
        }
      }
    }
  }
  updateBoss(dt) {
    const b = this.boss;
    if (!b || !b.active || b.physicsSuspended) return;
    if (b.dying) {
      b.deathTimer += dt;
      if (this.dreadnoughtMk1Rig) {
        if (!this.dreadnoughtMk1Rig.shattered) {
          this.dreadnoughtMk1Rig.shattered = true;
          this.audio.playBossHullGroan(0);
          for (const sl of this.dreadnoughtMk1Rig.hullSlabs) {
            sl.mesh.visible = true;
            sl.mesh.position.set((Math.random() - 0.5) * 8, 4.2 + (Math.random() - 0.5) * 2, 0);
          }
        }
        for (const sl of this.dreadnoughtMk1Rig.hullSlabs) {
          sl.mesh.position.addScaledVector(sl.vel, dt);
          sl.vel.y -= 9.8 * dt;
          sl.mesh.rotation.x += sl.rotVel.x * dt;
          sl.mesh.rotation.y += sl.rotVel.y * dt;
          sl.mesh.rotation.z += sl.rotVel.z * dt;
        }
      }
      b.group.position.y -= dt * 1.4;
      b.group.rotation.z = Math.sin(b.deathTimer * 18) * 0.04;
      if (b.deathTimer >= b.nextExplosionAt) {
        b.nextExplosionAt += 0.21;
        b.explosionStep++;
        const exPos = b.group.position.clone().add(
          new THREE15.Vector3(
            (Math.random() - 0.5) * 16,
            1.5 + Math.random() * 7.5,
            (Math.random() - 0.5) * 6
          )
        );
        const colors = [16765990, 16720520, 62975, 16737826];
        const col = colors[b.explosionStep % colors.length];
        this.spawnExplosion(exPos, col, 3.8 + Math.random() * 2.2);
        this.audio.playBossChainExplosion(b.explosionStep);
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.75);
      }
      if (b.deathTimer >= 2.35) {
        this.spawnExplosion(b.group.position.clone().add(new THREE15.Vector3(0, 4.5, 0)), 16777215, 9.5);
        const bonus = 5e3 * b.tier + Math.floor(b.timeLeft * 120);
        this.levelPools.bossPool.release(b);
        this.addScore(bonus);
        this.boss = null;
        this.audio.setBossIntensity(false);
        this.audio.playWaveClear();
        this.hologramPool.releaseActive();
        this.floatingOverclockCards?.clear();
        this.sectorBannerTimer = 0;
        this.pendingUpgrades = pickUpgradeChoices(this.activeUpgrades, 3);
        this.screen = "upgrade";
        this.audio.playOverclockCardDeploy();
        this.emitState();
      }
      return;
    }
    if (this.dreadnoughtMk1Rig) {
      const dr = this.dreadnoughtMk1Rig;
      const alivePorts = b.ports.filter((p) => !p.destroyed).length;
      const nextPhase = alivePorts <= 1 ? 3 : alivePorts <= 2 ? 2 : 1;
      if (nextPhase > this.dreadnoughtPhase) {
        this.dreadnoughtPhase = nextPhase;
        this.audio.playBossHullGroan(0);
        this.audio.playBossFormMorph();
        if (nextPhase === 2) {
          this.modularEnemies?.spawn("vanguard_rusher", 0, -24, 3);
          this.modularEnemies?.spawn("vanguard_rusher", 2, -28, 3);
        }
      }
      const desiredZ = this.dreadnoughtPhase === 3 ? -16 : -22;
      b.group.position.z = THREE15.MathUtils.lerp(b.group.position.z, desiredZ, Math.min(1, dt * 3));
      b.group.position.x = Math.sin(this.elapsed * (this.dreadnoughtPhase === 3 ? 1.1 : 0.65)) * 2.6;
      const targetPitchDeg = this.dreadnoughtPhase === 1 ? 12 : this.dreadnoughtPhase === 2 ? -15 : 8 * Math.sin(this.elapsed * 2.4);
      b.group.rotation.x = THREE15.MathUtils.lerp(b.group.rotation.x, THREE15.MathUtils.degToRad(targetPitchDeg), Math.min(1, dt * 5));
      b.group.rotation.z = THREE15.MathUtils.lerp(b.group.rotation.z, -b.group.position.x * 0.03, Math.min(1, dt * 5));
      const splitX = this.dreadnoughtPhase >= 2 ? 2.65 : 0;
      dr.leftBowPlate.position.x = THREE15.MathUtils.lerp(dr.leftBowPlate.position.x, -splitX, Math.min(1, dt * 4.5));
      dr.rightBowPlate.position.x = THREE15.MathUtils.lerp(dr.rightBowPlate.position.x, splitX, Math.min(1, dt * 4.5));
      dr.centralCore.visible = this.dreadnoughtPhase >= 2;
      dr.centralCore.rotation.y += dt * 3.2;
      dr.centralCore.scale.setScalar(1 + 0.16 * Math.sin(this.elapsed * 14));
      const lanceActive = Math.sin(this.elapsed * 1.4) > 0.15;
      for (let li = 0; li < dr.sweepingLances.length; li++) {
        dr.sweepingLances[li].visible = lanceActive;
        dr.sweepingLances[li].rotation.y = Math.sin(this.elapsed * 2.1 + li * Math.PI) * 0.32;
      }
      const pOffsets = [
        new THREE15.Vector3(-6.2, 4.1, 1.8),
        new THREE15.Vector3(6.2, 4.1, 1.8),
        new THREE15.Vector3(0, 4.4, 2.9),
        new THREE15.Vector3(0, 5.2, 2.6)
      ];
      for (let pi = 0; pi < Math.min(4, b.ports.length); pi++) {
        if (!b.ports[pi].destroyed) b.ports[pi].group.position.copy(pOffsets[pi]);
      }
    } else if (this.leviathanRig) {
      const lev = this.leviathanRig;
      b.group.position.set(0, 0, THREE15.MathUtils.lerp(b.group.position.z, -20, Math.min(1, dt * 2.6)));
      b.group.rotation.set(0, 0, 0);
      const t = this.elapsed * 1.35;
      const activeInnerNode = Math.floor(this.elapsed * 1.8) % 10 + 1;
      for (let si = 0; si < lev.segments.length; si++) {
        const phase = t - si * 0.38;
        const sx = Math.sin(phase) * 9.5;
        const sy = 5.4 + Math.cos(phase * 1.5) * 2.2 + si * 0.14;
        const sz = -2 - si * 2.5;
        const seg = lev.segments[si];
        seg.position.set(sx, sy, sz);
        seg.rotation.z = -Math.cos(phase) * 0.45;
        seg.rotation.y = Math.cos(phase) * 0.35;
        const innerTurn = Math.abs(Math.sin(phase)) > 0.45;
        const isOpen = innerTurn && Math.abs(si - activeInnerNode) <= 2;
        lev.dorsalNodes[si].scale.setScalar(isOpen ? 1.45 : 0.45);
        lev.dorsalMats[si].opacity = isOpen ? 0.96 : 0.18;
      }
      const portSegs = [1, 3, 5, 7, 9];
      for (let pi = 0; pi < b.ports.length; pi++) {
        if (!b.ports[pi].destroyed) {
          const seg = lev.segments[portSegs[pi % portSegs.length]];
          b.ports[pi].group.position.set(seg.position.x, seg.position.y + 1.55, seg.position.z);
        }
      }
    } else if (this.twinValkyriesRig) {
      b.group.position.set(0, 0, THREE15.MathUtils.lerp(b.group.position.z, b.targetZ, Math.min(1, dt * 2.8)));
      this.valkyrieSweepZ += dt * 11.5;
      if (this.valkyrieSweepZ > 16) {
        this.valkyrieSweepZ = -10;
        this.valkyrieSweepY = this.valkyrieSweepY < 2 ? 2.85 : 1.25;
      }
      const xSpan = 8.4 + Math.sin(this.elapsed * 1.8) * 1.1;
      const yPos = THREE15.MathUtils.clamp(this.valkyrieSweepY + 1.1, 1.35, 4.4);
      const zOff = this.valkyrieSweepZ * 0.38;
      this.twinValkyriesRig.leftShip.position.set(-xSpan, yPos, zOff);
      this.twinValkyriesRig.rightShip.position.set(xSpan, yPos, zOff);
      this.twinValkyriesRig.leftShip.rotation.z = -THREE15.MathUtils.degToRad(35);
      this.twinValkyriesRig.rightShip.rotation.z = THREE15.MathUtils.degToRad(35);
      const tetherSpan = Math.max(2, (xSpan - 2.4) * 2);
      this.twinValkyriesRig.tetherMesh.position.set(0, yPos - 0.1, zOff + 0.72);
      this.twinValkyriesRig.tetherMesh.scale.set(tetherSpan, 1 + 0.25 * Math.sin(this.elapsed * 30), 1);
      const portPos = [
        new THREE15.Vector3(-xSpan + 0.8, yPos + 0.4, zOff + 1.2),
        new THREE15.Vector3(xSpan - 0.8, yPos + 0.4, zOff + 1.2),
        new THREE15.Vector3(-xSpan - 0.6, yPos - 0.4, zOff + 0.5),
        new THREE15.Vector3(xSpan + 0.6, yPos - 0.4, zOff + 0.5),
        new THREE15.Vector3(0, yPos + 0.6, zOff + 0.72)
      ];
      for (let pi = 0; pi < b.ports.length; pi++) {
        if (!b.ports[pi].destroyed) b.ports[pi].group.position.copy(portPos[pi]);
      }
    } else if (this.hyperionRig) {
      const hyp = this.hyperionRig;
      b.group.position.set(0, 0, THREE15.MathUtils.lerp(b.group.position.z, b.targetZ, Math.min(1, dt * 2.2)));
      b.group.rotation.set(0, 0, 0);
      const destroyedCount = b.ports.filter((p) => p.destroyed).length;
      const shouldHalt = destroyedCount >= 3;
      if (shouldHalt && !hyp.rotationHalted) {
        hyp.rotationHalted = true;
        this.audio.playBossHullGroan(0);
        this.audio.playBossFormMorph();
      }
      if (!hyp.rotationHalted) {
        hyp.outerRing.rotation.z += dt * 0.55;
        hyp.midRing.rotation.z -= dt * 0.95;
      }
      for (let si = 0; si < hyp.shutters.length; si++) {
        const openSlide = hyp.rotationHalted ? 1.65 : 0.75 + 0.65 * Math.sin(this.elapsed * 2.4 + si * 1.25);
        const ang = si / 5 * Math.PI * 2;
        hyp.shutters[si].position.set(Math.cos(ang) * (6.8 + openSlide), Math.sin(ang) * (6.8 + openSlide), 1.1);
      }
      hyp.coreMesh.rotation.y += dt * 2.2;
      hyp.coreMesh.scale.setScalar(hyp.rotationHalted ? 1.25 + 0.2 * Math.sin(this.elapsed * 16) : 0.92);
      for (let pi = 0; pi < b.ports.length; pi++) {
        if (b.ports[pi].destroyed) continue;
        if (pi < 3) {
          const ang = pi / 3 * Math.PI * 2 + hyp.outerRing.rotation.z;
          b.ports[pi].group.position.set(Math.cos(ang) * 9.5, 8.2 + Math.sin(ang) * 6, 1.8);
        } else if (pi === 3) {
          const ang = hyp.midRing.rotation.z;
          b.ports[pi].group.position.set(Math.cos(ang) * 6, 7.6 + Math.sin(ang) * 4.5, 1.5);
        } else {
          b.ports[pi].group.position.set(0, 7.4, 1.2);
        }
      }
    } else if (this.omegaRig) {
      const om = this.omegaRig;
      b.group.position.set(0, 0, THREE15.MathUtils.lerp(b.group.position.z, b.targetZ, Math.min(1, dt * 2.5)));
      b.group.rotation.set(0, 0, 0);
      om.formTimer -= dt;
      if (om.formTimer <= 0) {
        om.formTimer = 5.2;
        om.currentForm = om.currentForm === "cube_fortress" ? "helix_spire" : om.currentForm === "helix_spire" ? "star_core" : "cube_fortress";
        this.audio.playBossFormMorph();
      }
      const t = this.elapsed;
      for (let fi = 0; fi < om.facets.length; fi++) {
        const m = om.facets[fi];
        let tx = 0;
        let ty = 6.5;
        let tz = 0;
        if (om.currentForm === "cube_fortress") {
          const col = fi % 4 - 1.5;
          const row = Math.floor(fi / 4) - 1;
          tx = col * 3.6;
          ty = 6.5 + row * 3;
          tz = Math.cos(fi * 1.1 + t) * 1.2;
        } else if (om.currentForm === "helix_spire") {
          const ang = t * 2.6 + fi * 0.72;
          const rad = 4.6 + Math.sin(t * 2 + fi) * 0.8;
          tx = Math.cos(ang) * rad;
          ty = 2.4 + fi * 0.85;
          tz = Math.sin(ang) * rad;
        } else {
          const ang = fi / om.facets.length * Math.PI * 2 + t * 0.9;
          tx = Math.cos(ang) * 8.6;
          ty = 6.5 + Math.sin(ang) * 5.2;
          tz = -1.8;
        }
        m.position.x = THREE15.MathUtils.lerp(m.position.x, tx, Math.min(1, dt * 6));
        m.position.y = THREE15.MathUtils.lerp(m.position.y, ty, Math.min(1, dt * 6));
        m.position.z = THREE15.MathUtils.lerp(m.position.z, tz, Math.min(1, dt * 6));
        m.rotation.x += dt * (om.currentForm === "helix_spire" ? 2.4 : 0.8);
        m.rotation.y += dt * 1.3;
      }
      for (let li = 0; li < om.pinchGridLasers.length; li++) {
        om.pinchGridLasers[li].visible = om.currentForm === "cube_fortress";
        if (om.currentForm === "cube_fortress") {
          om.pinchGridLasers[li].position.y = 1.6 + li * 2.1 + Math.sin(t * 2.5 + li) * 0.7;
        }
      }
      if (om.currentForm === "helix_spire") {
        const tilt = Math.sin(t * 1.4) * 0.16;
        this.environmentPools?.setSplineCurve(Math.sin(t * 1.1) * 22e-4, tilt);
        this.playerPos.x = THREE15.MathUtils.lerp(this.playerPos.x, 0, Math.min(1, dt * 0.55));
      } else {
        this.environmentPools?.setSplineCurve(55e-5, 0);
      }
      om.starCore.rotation.y += dt * 2.6;
      om.starCore.rotation.x += dt * 1.4;
      om.starCore.scale.setScalar(om.currentForm === "star_core" ? 1.45 + 0.22 * Math.sin(t * 18) : 0.88);
      for (let pi = 0; pi < b.ports.length; pi++) {
        if (!b.ports[pi].destroyed) {
          const ang = pi / b.ports.length * Math.PI * 2 + t * 0.8;
          const r = om.currentForm === "star_core" ? 3.2 : 5.4;
          b.ports[pi].group.position.set(Math.cos(ang) * r, 6.5 + Math.sin(ang) * 2.8, 2.2);
        }
      }
    } else if (b.group.position.z < b.targetZ) {
      b.group.position.z = Math.min(b.targetZ, b.group.position.z + 34 * dt);
    } else {
      const sweepWave = Math.sin(this.elapsed * 0.65);
      const diveFactor = Math.max(0, Math.sin(this.elapsed * 0.42));
      const dynamicZ = THREE15.MathUtils.lerp(-24, -14, diveFactor * diveFactor);
      b.group.position.x = sweepWave * 3.8;
      b.group.position.z = THREE15.MathUtils.lerp(b.group.position.z, dynamicZ, Math.min(1, dt * 2.5));
      if (this.bossRecoilTilt > 0) this.bossRecoilTilt = Math.max(0, this.bossRecoilTilt - dt * 2.4);
      const targetPitch = THREE15.MathUtils.degToRad(diveFactor * 12 - this.bossRecoilTilt * 16);
      const targetRoll = -sweepWave * THREE15.MathUtils.degToRad(14);
      b.group.rotation.x = THREE15.MathUtils.lerp(b.group.rotation.x, targetPitch, Math.min(1, dt * 6));
      b.group.rotation.z = THREE15.MathUtils.lerp(b.group.rotation.z, targetRoll, Math.min(1, dt * 6));
    }
    if (this.bossRimLights) {
      this.bossRimLights.leftRim.intensity = 7.2;
      this.bossRimLights.rightRim.intensity = 6.2;
      this.bossRimLights.target.position.set(b.group.position.x, b.group.position.y + 4.8, b.group.position.z);
      this.bossRimLights.leftRim.position.set(b.group.position.x - 15, 13, b.group.position.z + 9);
      this.bossRimLights.rightRim.position.set(b.group.position.x + 15, 12, b.group.position.z + 9);
    }
    b.timeLeft = Math.max(0, b.timeLeft - dt);
    if (b.timeLeft <= 0) {
      this.lives = 0;
      this.triggerGameOver("TIME EXPIRED \u2014 DREADNOUGHT ESCAPED");
      return;
    }
    for (const p of b.ports) {
      if (p.destroyed) continue;
      p.ringMesh.rotation.z = this.elapsed * 2.8 + p.index;
      const pulse = 1 + Math.sin(this.elapsed * 9 + p.index) * 0.14;
      p.coreMesh.scale.setScalar(pulse);
      if (p.hitFlash > 0) {
        p.hitFlash -= dt;
        p.coreMesh.material.color.setHex(16777215);
      } else {
        const hpRatio = p.hp / p.maxHp;
        p.coreMesh.material.color.setHex(hpRatio < 0.35 ? 16720469 : 16755224);
      }
    }
    if (b.group.position.z >= b.targetZ - 2) {
      b.attackTimer -= dt;
      if (b.attackTimer <= 0) {
        for (const side of [-1, 1]) {
          const origin = b.group.position.clone().add(new THREE15.Vector3(side * 6.2, 4.2, 5.2));
          this.fireEnemyBolt(
            origin,
            19.5 + Math.min(b.tier, 3) * 1,
            Math.min(ENEMY_BOLT_TURN_RATE + 0.14, ENEMY_BOLT_MAX_TURN_RATE)
          );
        }
        b.attackTimer = Math.max(1.05, 1.8 - b.tier * 0.14);
      }
      b.laserTimer -= dt;
      if (b.laserTimer <= 0) {
        this.spawnLaserGrid(this.pickNextHazardKind());
        b.laserTimer = Math.max(3.2, 4.6 - b.tier * 0.25);
      }
      b.missileTimer -= dt;
      if (b.missileTimer <= 0) {
        const side = Math.random() < 0.5 ? -1 : 1;
        this.spawnHomingMissile(b.group.position.x + side * 6.5, 3.2, b.group.position.z + 4);
        b.missileTimer = Math.max(3.6, 5.2 - b.tier * 0.3);
      }
    }
  }
  damageBossPort(port, amount) {
    if (!this.boss || port.destroyed) return;
    port.hp -= amount;
    port.hitFlash = 0.08;
    const wp = port.group.getWorldPosition(this.tmpVec);
    this.spawnBurst(wp, 16765990, 8, 10);
    this.audio.playWeakPointCritical();
    if (port.hp <= 0) {
      port.destroyed = true;
      port.group.visible = false;
      this.bossRecoilTilt = 1;
      this.spawnExplosion(wp, 16755224, 4.2);
      this.spawnHexDisintegration(wp, 16752152);
      this.audio.playBossSubsystemBreak(wp.x - this.playerPos.x);
      this.audio.playEnemyDestroy(true);
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.55);
      this.incrementCombo();
      this.addScore(1200);
      const remaining = this.boss.ports.filter((p) => !p.destroyed).length;
      if (remaining === 0) {
        this.boss.dying = true;
        this.boss.deathTimer = 0;
        this.boss.nextExplosionAt = 0.05;
        this.boss.explosionStep = 0;
        this.clearHazardsAndProjectiles();
      }
      this.emitState();
    }
  }
  updateProjectiles(dt) {
    const boltCurDir = this.tmpVec3;
    const boltDesiredDir = this.tmpVec4;
    const boltAxis = this.tmpVec5;
    const boltTargetPos = this.tmpVec6;
    for (let i = this.playerBolts.length - 1; i >= 0; i--) {
      const b = this.playerBolts[i];
      if (b.isSpread && b.homingRate) {
        let foundTarget = false;
        if (b.targetEnemyId !== void 0) {
          for (const e of this.enemies) {
            if (e.id === b.targetEnemyId && e.group.position.z < b.mesh.position.z + 1.5) {
              boltTargetPos.set(e.group.position.x, e.group.position.y + 0.95, e.group.position.z);
              foundTarget = true;
              break;
            }
          }
          if (!foundTarget) b.targetEnemyId = void 0;
        }
        if (!foundTarget && b.targetBossPortIdx !== void 0 && this.boss && !this.boss.dying) {
          const port = this.boss.ports[b.targetBossPortIdx];
          if (port && !port.destroyed) {
            port.group.getWorldPosition(boltTargetPos);
            if (boltTargetPos.z < b.mesh.position.z + 1.5) {
              foundTarget = true;
            }
          }
          if (!foundTarget) b.targetBossPortIdx = void 0;
        }
        if (!foundTarget) {
          const speed = b.vel.length();
          if (speed > 0.01) {
            boltCurDir.copy(b.vel).divideScalar(speed);
            let bestScore = Infinity;
            for (const e of this.enemies) {
              if (e.kind === "missile") continue;
              if (e.group.position.z >= b.mesh.position.z - 0.5) continue;
              this.tmpVec.set(e.group.position.x, e.group.position.y + 0.95, e.group.position.z);
              boltDesiredDir.subVectors(this.tmpVec, b.mesh.position);
              const dist = boltDesiredDir.length();
              if (dist < 0.2 || dist > 44) continue;
              const dot = boltDesiredDir.dot(boltCurDir) / dist;
              if (dot > 0.52) {
                const score = dist * (1.25 - dot);
                if (score < bestScore) {
                  bestScore = score;
                  boltTargetPos.copy(this.tmpVec);
                  b.targetEnemyId = e.id;
                  b.targetBossPortIdx = void 0;
                  foundTarget = true;
                }
              }
            }
            if (!foundTarget && this.boss && !this.boss.dying) {
              for (const port of this.boss.ports) {
                if (port.destroyed) continue;
                port.group.getWorldPosition(this.tmpVec);
                if (this.tmpVec.z >= b.mesh.position.z - 0.5) continue;
                boltDesiredDir.subVectors(this.tmpVec, b.mesh.position);
                const dist = boltDesiredDir.length();
                if (dist < 0.2 || dist > 48) continue;
                const dot = boltDesiredDir.dot(boltCurDir) / dist;
                if (dot > 0.52) {
                  const score = dist * (1.25 - dot);
                  if (score < bestScore) {
                    bestScore = score;
                    boltTargetPos.copy(this.tmpVec);
                    b.targetBossPortIdx = port.index;
                    b.targetEnemyId = void 0;
                    foundTarget = true;
                  }
                }
              }
            }
          }
        }
        if (foundTarget) {
          const speed = b.vel.length();
          if (speed > 0.01) {
            boltCurDir.copy(b.vel).divideScalar(speed);
            boltDesiredDir.subVectors(boltTargetPos, b.mesh.position);
            const dist = boltDesiredDir.length();
            if (dist > 0.05) {
              boltDesiredDir.divideScalar(dist);
              const dot = THREE15.MathUtils.clamp(boltCurDir.dot(boltDesiredDir), -1, 1);
              if (dot > 0.35) {
                const angle = Math.acos(dot);
                const maxTurn = b.homingRate * dt;
                if (angle <= maxTurn) {
                  boltCurDir.copy(boltDesiredDir);
                } else {
                  boltAxis.crossVectors(boltCurDir, boltDesiredDir);
                  if (boltAxis.lengthSq() > 1e-8) {
                    boltAxis.normalize();
                    boltCurDir.applyAxisAngle(boltAxis, maxTurn).normalize();
                  }
                }
                b.vel.copy(boltCurDir).multiplyScalar(speed);
              }
            }
          }
        }
      }
      b.mesh.position.addScaledVector(b.vel, dt);
      if (b.isSpread) {
        b.mesh.lookAt(
          b.mesh.position.x + b.vel.x,
          b.mesh.position.y + b.vel.y,
          b.mesh.position.z + b.vel.z
        );
      }
      b.life -= dt;
      let hit = false;
      const hitMargin = b.isDeflectedLance ? 1.35 : b.isSpread ? 1 : 0.65;
      for (let j = this.enemies.length - 1; j >= 0; j--) {
        const e = this.enemies[j];
        if (e.kind === "missile") continue;
        const center = this.tmpVec.set(e.group.position.x, e.group.position.y + 0.9, e.group.position.z);
        if (b.mesh.position.distanceTo(center) <= e.radius + hitMargin) {
          if (e.invulnerable) {
            this.spawnBurst(b.mesh.position.clone(), 9103615, 5, 9);
            this.audio.playArmorDeflect();
            hit = true;
            break;
          }
          if (b.isDeflectedLance) {
            e.vulnerableTimer = Math.max(e.vulnerableTimer ?? 0, 2.6);
            e.shieldHp = 0;
            this.spawnBurst(center, 8191803, 10, 12);
            if (this.activeUpgrades.has("ricochet_buckler")) {
              this.chainRicochetLance(center, e.id);
            }
          }
          this.damageEnemy(j, b.damage, Boolean(b.isDeflectedLance));
          hit = true;
          break;
        }
      }
      if (!hit && this.boss && !this.boss.dying) {
        const portHitRadius = b.isSpread || b.isDeflectedLance ? 2.45 : 2.1;
        for (const port of this.boss.ports) {
          if (port.destroyed) continue;
          const wp = port.group.getWorldPosition(this.tmpVec);
          if (b.mesh.position.distanceTo(wp) <= portHitRadius) {
            this.damageBossPort(port, b.damage);
            hit = true;
            break;
          }
        }
      }
      if (!hit) {
        for (let j = this.railStriders.length - 1; j >= 0; j--) {
          const rs = this.railStriders[j];
          if (b.mesh.position.distanceTo(rs.group.position) <= 2.1 + hitMargin) {
            rs.hp -= b.damage;
            this.spawnBurst(b.mesh.position.clone(), 61695, 6, 8);
            if (rs.hp <= 0) this.destroyRailStrider(j, true);
            else this.audio.playEnemyHit(false);
            hit = true;
            break;
          }
        }
      }
      if (!hit) {
        for (let j = this.aegisTanks.length - 1; j >= 0; j--) {
          const tk = this.aegisTanks[j];
          const tc = tk.group.position.clone().add(new THREE15.Vector3(0, 1.35, 0));
          if (b.mesh.position.distanceTo(tc) <= 2.6 + hitMargin) {
            if (tk.shieldCharges > 0 && !b.isDeflectedLance) {
              tk.shieldCharges--;
              this.spawnBurst(b.mesh.position.clone(), 65450, 9, 10);
              this.audio.playArmorDeflect();
              tk.shieldArcMesh.visible = tk.shieldCharges > 0;
            } else {
              tk.hp -= b.damage;
              this.spawnBurst(b.mesh.position.clone(), 65450, 7, 9);
              if (tk.hp <= 0) this.destroyAegisTank(j, true);
              else this.audio.playEnemyHit(false);
            }
            hit = true;
            break;
          }
        }
      }
      if (!hit) {
        for (let j = this.heliosArtilleries.length - 1; j >= 0; j--) {
          const ha = this.heliosArtilleries[j];
          const hc = ha.group.position.clone().add(new THREE15.Vector3(0, 1.65, 0));
          if (b.mesh.position.distanceTo(hc) <= 2.3 + hitMargin) {
            ha.hp -= b.damage;
            this.spawnBurst(b.mesh.position.clone(), 16755200, 10, 12);
            if (ha.hp <= 0) this.destroyHeliosArtillery(j, true);
            else this.audio.playEnemyHit(false);
            hit = true;
            break;
          }
        }
      }
      if (!hit && this.modularEnemies) {
        if (this.modularEnemies.hitWithBolt(b.mesh.position, b.damage, this.playerPos.x, Boolean(b.isDeflectedLance))) {
          hit = true;
        }
      }
      if (hit || b.life <= 0 || b.mesh.position.z < -120 || b.mesh.position.z > this.camera.position.z + 4) {
        this.levelPools.releasePlayerBolt(b);
        this.playerBolts.splice(i, 1);
      }
    }
    this.vfxPool.syncInstancedBolts(this.playerBolts, this.getSpreadHeatColorHex(this.spreadHeat));
    const playerTarget = this.tmpVec.set(this.playerPos.x, this.playerPos.y + 1, this.playerPos.z);
    for (let i = this.enemyBolts.length - 1; i >= 0; i--) {
      const b = this.enemyBolts[i];
      if (!b.active || b.physicsSuspended) continue;
      if (b.homingActive) {
        const distToPlayer = b.group.position.distanceTo(playerTarget);
        if (b.group.position.z >= this.playerPos.z - ENEMY_BOLT_HOMING_CUTOFF_Z || distToPlayer <= ENEMY_BOLT_HOMING_BREAK_DIST) {
          b.homingActive = false;
        } else {
          const curDir = this.tmpVec2.copy(b.vel).normalize();
          const desiredDir = new THREE15.Vector3().subVectors(playerTarget, b.group.position).normalize();
          const dot = THREE15.MathUtils.clamp(curDir.dot(desiredDir), -1, 1);
          if (dot < 0.42) {
            b.homingActive = false;
          } else {
            const angle = Math.acos(dot);
            const maxTurn = Math.min(b.turnRate, ENEMY_BOLT_MAX_TURN_RATE) * dt;
            if (angle > 5e-4) {
              if (angle <= maxTurn) {
                curDir.copy(desiredDir);
              } else {
                const axis = new THREE15.Vector3().crossVectors(curDir, desiredDir);
                if (axis.lengthSq() > 1e-8) {
                  axis.normalize();
                  curDir.applyAxisAngle(axis, maxTurn).normalize();
                }
              }
            }
            if (curDir.z < 0.52) {
              curDir.z = 0.52;
              curDir.normalize();
            }
            b.vel.copy(curDir).multiplyScalar(b.speed);
          }
        }
      }
      b.group.position.addScaledVector(b.vel, dt);
      b.group.lookAt(
        b.group.position.x + b.vel.x,
        b.group.position.y + b.vel.y,
        b.group.position.z + b.vel.z
      );
      b.ring.visible = b.homingActive;
      b.ring.rotation.z += dt * 7.5;
      b.life -= dt;
      if (b.homingActive && b.vfxEnabled !== false) {
        b.trailTimer -= dt;
        if (b.trailTimer <= 0) {
          b.trailTimer = 0.085;
          this.vfxPool.spawnSpark(b.group.position.x, b.group.position.y, b.group.position.z, 16719482, 0.18, 0.45);
        }
      }
      const dist = b.group.position.distanceTo(playerTarget);
      if (this.shieldPulseTimer > 0 && dist <= b.radius + 2.7) {
        this.reflectBoltAsCyanLance(b.group.position.clone());
        this.levelPools.enemyBoltPool.release(b);
        this.enemyBolts.splice(i, 1);
        continue;
      }
      if (dist <= b.radius + 0.65 && this.dodgeTimer <= 0) {
        this.hitPlayer(b.group.position, "projectile");
        this.levelPools.enemyBoltPool.release(b);
        this.enemyBolts.splice(i, 1);
        continue;
      } else if (this.grazeWindowTimer > 0 && dist <= b.radius + 0.65 + GRAZE_DISTANCE_METERS) {
        this.tryTriggerNearMissGraze(b, b.group.position.x, b.group.position.y, b.group.position.z);
      }
      if (b.life <= 0 || b.group.position.z > this.camera.position.z + 4) {
        this.levelPools.enemyBoltPool.release(b);
        this.enemyBolts.splice(i, 1);
      }
    }
    this.vfxPool.syncInstancedEnemyBolts(this.enemyBolts);
  }
  reflectBoltAsCyanLance(origin) {
    this.deflectedBoltsCount++;
    this.projectilesDestroyed++;
    this.audio.playShieldDeflect();
    this.addScore(250);
    this.spawnBurst(origin, 62975, 10, 12);
    let targetPos = this.aimWorld.clone();
    let bestDist = Infinity;
    for (const e of this.enemies) {
      if (e.kind === "missile") continue;
      const d = e.group.position.distanceTo(origin);
      if (d < bestDist) {
        bestDist = d;
        targetPos = e.group.position.clone().add(new THREE15.Vector3(0, 0.9, 0));
      }
    }
    if (bestDist === Infinity && this.boss && !this.boss.dying) {
      for (const p of this.boss.ports) {
        if (!p.destroyed) {
          targetPos = p.group.getWorldPosition(new THREE15.Vector3());
          break;
        }
      }
    }
    const dir = targetPos.sub(origin).normalize();
    const lance = this.levelPools.lanceBoltPool.acquire();
    lance.mesh.position.copy(origin);
    lance.mesh.lookAt(origin.clone().add(dir));
    lance.vel.copy(dir).multiplyScalar(96);
    lance.life = 1.5;
    lance.damage = 5.5;
    lance.isSpread = false;
    lance.isDeflectedLance = true;
    this.playerBolts.push(lance);
  }
  chainRicochetLance(fromPos, excludeEnemyId) {
    let chained = 0;
    for (const e of this.enemies) {
      if (chained >= 2) break;
      if (e.id === excludeEnemyId || e.kind === "missile" || e.invulnerable) continue;
      const targetPos = e.group.position.clone().add(new THREE15.Vector3(0, 0.9, 0));
      if (targetPos.distanceTo(fromPos) > 22) continue;
      const dir = targetPos.sub(fromPos).normalize();
      const lance = this.levelPools.lanceBoltPool.acquire();
      lance.mesh.position.copy(fromPos);
      lance.mesh.lookAt(fromPos.clone().add(dir));
      lance.vel.copy(dir).multiplyScalar(92);
      lance.life = 0.9;
      lance.damage = 4;
      lance.isSpread = false;
      lance.isDeflectedLance = true;
      this.playerBolts.push(lance);
      chained++;
    }
  }
  damageEnemy(index, amount, pierceShield) {
    const e = this.enemies[index];
    if (!e) return;
    if (e.invulnerable) {
      this.audio.playArmorDeflect();
      return;
    }
    const pos = e.group.position.clone().add(new THREE15.Vector3(0, 0.95, 0));
    if (!pierceShield && e.shieldHp > 0) {
      e.shieldHp -= amount;
      this.spawnBurst(pos.clone().add(new THREE15.Vector3(0, 0, 1)), 16765990, 4, 6);
      this.audio.playEnemyHit(true);
      if (e.shieldHp <= 0) {
        this.spawnBurst(pos, 16765990, 12, 11);
      }
      return;
    }
    const isCritical = (e.vulnerableTimer ?? 0) > 0 || e.rusherPhase === "vulnerable";
    const finalDamage = isCritical ? amount * 2 : amount;
    e.hp -= finalDamage;
    e.hitFlash = 0.08;
    this.spawnBurst(pos, isCritical ? 8191803 : 16722570, isCritical ? 8 : 4, isCritical ? 10 : 7);
    if (e.hp <= 0) {
      if (isCritical) this.audio.playWeakPointCritical();
      this.destroyEnemy(index, true);
    } else if (isCritical) {
      this.audio.playWeakPointCritical();
    } else {
      this.audio.playEnemyHit(false);
    }
  }
  destroyEnemy(index, awardScore) {
    const e = this.enemies[index];
    if (!e) return;
    const pos = e.group.position.clone().add(new THREE15.Vector3(0, 0.95, 0));
    const kind = e.kind;
    const scoreValue = e.scoreValue;
    this.levelPools.releaseEnemy(e);
    this.enemies.splice(index, 1);
    const col = kind === "rusher" ? 8191803 : kind === "drone" ? 16752128 : kind === "missile" ? 16733474 : 16719482;
    this.spawnExplosion(pos, col, kind === "missile" ? 1.8 : 2.6);
    this.spawnHexDisintegration(pos, col);
    this.audio.playEnemyDestroy(kind !== "missile");
    if (awardScore) {
      this.waveKills++;
      this.incrementCombo();
      this.addScore(scoreValue);
    }
  }
  spawnHexDisintegration(pos, color) {
    this.vfxPool.spawnHexDisintegration(pos.x, pos.y, pos.z, color);
  }
  hitPlayer(impactWorldPos, source = "obstacle") {
    if (this.invulnTimer > 0 || this.dodgeTimer > 0 || this.screen !== "playing") return;
    if (this.shieldCharges > 0) {
      if (source === "projectile") {
        this.shieldCharges = Math.max(0, this.shieldCharges - 1);
      } else {
        this.shieldCharges = 0;
      }
      if (this.shieldCharges <= 0) {
        this.shieldReady = false;
        this.shieldRechargeTimer = SHIELD_RECHARGE_TIME;
        this.invulnTimer = 0.72;
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.45);
      } else {
        this.shieldReady = true;
        this.shieldRechargeTimer = 0;
        this.invulnTimer = 0.35;
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.32);
      }
      this.audio.playShieldHit();
      const shieldCenter = new THREE15.Vector3(this.playerPos.x, this.playerPos.y + 0.95, this.playerPos.z);
      const worldDir = new THREE15.Vector3(0, 0.25, -1).normalize();
      if (impactWorldPos) {
        const delta = impactWorldPos.clone().sub(shieldCenter);
        if (delta.lengthSq() > 1e-3) {
          worldDir.copy(delta.normalize());
        }
      }
      const localDir = worldDir.clone().applyQuaternion(this.playerGroup.quaternion.clone().invert()).normalize();
      this.shieldMaterial.uniforms.uHitDir.value.copy(localDir);
      this.shieldMaterial.uniforms.uProgress.value = 0;
      this.shieldMaterial.uniforms.uTime.value = this.elapsed;
      this.shieldRippleTimer = this.shieldRippleDuration;
      this.shieldBubble.visible = true;
      this.shieldBubble.scale.setScalar(1);
      const impactPoint = shieldCenter.clone().addScaledVector(worldDir, 1.65);
      this.spawnBurst(impactPoint, 62975, 14, 11);
      if (navigator.vibrate) navigator.vibrate(25);
      this.emitState();
      return;
    }
    this.lives = Math.max(0, this.lives - 1);
    this.combo = 1;
    this.comboTimer = 0;
    this.invulnTimer = 1.15;
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.85);
    this.chromaTimer = 0.08;
    this.audio.playHullDamage();
    this.spawnExplosion(this.playerPos.clone().add(new THREE15.Vector3(0, 1, 0)), 16720486, 3);
    if (navigator.vibrate) navigator.vibrate([40, 30, 60]);
    if (this.lives <= 0) {
      this.triggerGameOver("FLIGHT SUIT CRITICAL \u2014 HULL BREACHED");
    } else {
      this.emitState();
    }
  }
  triggerGameOver(reason) {
    this.screen = "gameover";
    this.hologramPool.releaseActive();
    this.sectorBannerTimer = 0;
    this.audio.stopRailCharge();
    this.audio.stopBgm();
    this.gameOverReason = reason;
    this.saveProgress();
    this.emitState();
  }
  tryTriggerNearMissGraze(sourceObj, x, y, z) {
    if (this.screen !== "playing" || this.grazedObjects.has(sourceObj)) return;
    this.grazedObjects.add(sourceObj);
    this.vfxPool.spawnGrazeFlash(x, y, z);
    if (this.spreadOverheated) {
      this.spreadCooldownTimer = Math.max(0, this.spreadCooldownTimer - SPREAD_COOLDOWN_DURATION * 0.45);
      if (this.spreadCooldownTimer <= 0) {
        this.spreadOverheated = false;
        this.spreadHeat = 0;
        this.audio.playSpreadReady();
      } else {
        this.spreadHeat = THREE15.MathUtils.clamp(this.spreadCooldownTimer / SPREAD_COOLDOWN_DURATION, 0, 1);
      }
    } else {
      this.spreadHeat = Math.max(0, this.spreadHeat - 0.45);
    }
    this.railCapacitor = Math.min(1, this.railCapacitor + 0.25);
    this.railCharge = Math.max(this.railCharge, this.railCapacitor);
    this.combo = this.combo < 2 ? 2 : Math.min(MAX_COMBO_MULTIPLIER, this.combo + 2);
    this.comboTimer = 5.5;
    this.addScore(350);
    this.audio.playNearMissGraze(this.combo);
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.24);
    this.chromaTimer = Math.max(this.chromaTimer, 0.045);
    if (navigator.vibrate) navigator.vibrate(14);
    this.emitState();
  }
  incrementCombo() {
    this.combo = Math.min(MAX_COMBO_MULTIPLIER, this.combo + 1);
    this.comboTimer = 4.6;
  }
  addScore(base) {
    this.score += Math.floor(base * this.combo);
    if (this.score > this.highScore) {
      this.highScore = this.score;
    }
  }
  // --- VFX Helpers (Backed by Zero-Allocation Instanced/Pooled VfxPool) ---
  spawnBurst(pos, color, count, speed) {
    this.vfxPool.spawnBurst(pos.x, pos.y, pos.z, color, count, speed);
  }
  spawnSpark(pos, color, life, speed) {
    this.vfxPool.spawnSpark(pos.x, pos.y, pos.z, color, life, speed);
  }
  spawnExplosion(pos, color, radius) {
    this.vfxPool.spawnExplosion(pos.x, pos.y, pos.z, color, radius);
  }
  spawnDodgeGhost() {
    this.vfxPool.spawnDodgeGhost(this.playerPos.x, this.playerPos.y + 1, this.playerPos.z);
  }
  updateCamera(dt) {
    const tuning = this.activeLevelDef.tuning;
    const behindDist = this.isMobileViewport ? Math.max(tuning.cameraBehindDist, 6.6) : tuning.cameraBehindDist;
    const baseHeight = this.isMobileViewport ? Math.max(tuning.cameraBaseHeight, 2.4) : tuning.cameraBaseHeight;
    const targetX = this.playerPos.x * 0.72;
    const targetY = baseHeight + this.playerPos.y * 0.4 + (this.boss ? 0.65 : 0);
    const targetZ = this.playerPos.z + behindDist - (this.railCharging ? this.railCharge * 0.65 : 0);
    this.camera.position.x = THREE15.MathUtils.lerp(this.camera.position.x, targetX, Math.min(1, dt * 10));
    this.camera.position.y = THREE15.MathUtils.lerp(this.camera.position.y, targetY, Math.min(1, dt * 8));
    this.camera.position.z = THREE15.MathUtils.lerp(this.camera.position.z, targetZ, Math.min(1, dt * 10));
    if (this.shakeIntensity > 0.01) {
      const shakeMult = tuning.shakeScale;
      this.camera.position.x += (Math.random() - 0.5) * this.shakeIntensity * 0.85 * shakeMult;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeIntensity * 0.65 * shakeMult;
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 3.4);
    }
    const lookDist = 20;
    const pitchDrop = Math.tan(THREE15.MathUtils.degToRad(10)) * lookDist;
    const lookY = Math.max(0.8, this.camera.position.y - pitchDrop * 0.42 + (this.boss ? 1.4 : 0.45));
    this.camera.lookAt(this.playerPos.x * 0.58, lookY, this.camera.position.z - lookDist);
  }
  clearHazardsAndProjectiles() {
    for (const b of this.enemyBolts) this.levelPools.enemyBoltPool.release(b);
    this.enemyBolts = [];
    for (const h of this.laserHazards) this.levelPools.releaseLaserHazard(h);
    this.laserHazards = [];
  }
  // --- Prompt d: Pooled Procedural Nano Banana 3 Units (Zero-Clipping, Zero Runtime Allocations) ---
  spawnRailStrider(side) {
    const rs = this.unitPool.acquireRailStrider(side);
    if (!rs) return;
    rs.group.position.set(rs.side * 12.2, 1.65, -46);
    rs.z = -46;
    this.railStriders.push(rs);
  }
  spawnAegisGroundTank() {
    const tk = this.unitPool.acquireAegisTank();
    if (!tk) return;
    const laneX = [-5.8, 0, 5.8][Math.floor(Math.random() * 3)];
    tk.laneX = laneX;
    tk.targetZ = -18.5;
    tk.group.position.set(laneX, 0, -52);
    this.aegisTanks.push(tk);
  }
  spawnHeliosArtillery() {
    const ha = this.unitPool.acquireHeliosArtillery();
    if (!ha) return;
    const laneX = [-6.2, 0, 6.2][Math.floor(Math.random() * 3)];
    ha.x = laneX;
    ha.z = -44;
    ha.group.position.set(laneX, 0, ha.z);
    this.heliosArtilleries.push(ha);
  }
  destroyRailStrider(idx, award) {
    const rs = this.railStriders[idx];
    if (!rs) return;
    const px = rs.group.position.x;
    const py = rs.group.position.y;
    const pz = rs.group.position.z;
    this.unitPool.releaseRailStrider(rs);
    this.railStriders.splice(idx, 1);
    if (award) {
      this.vfxPool.spawnExplosion(px, py, pz, 16719482, 2.6);
      this.audio.playEnemyDestroy(true);
      this.waveKills++;
      this.incrementCombo();
      this.addScore(750);
    }
  }
  destroyAegisTank(idx, award) {
    const tk = this.aegisTanks[idx];
    if (!tk) return;
    const px = tk.group.position.x;
    const py = tk.group.position.y + 1.3;
    const pz = tk.group.position.z;
    this.unitPool.releaseAegisTank(tk);
    this.aegisTanks.splice(idx, 1);
    if (award) {
      this.vfxPool.spawnExplosion(px, py, pz, 65450, 3.2);
      this.audio.playEnemyDestroy(true);
      this.waveKills++;
      this.incrementCombo();
      this.addScore(950);
    }
  }
  destroyHeliosArtillery(idx, award) {
    const ha = this.heliosArtilleries[idx];
    if (!ha) return;
    const px = ha.group.position.x;
    const py = ha.group.position.y + 1.6;
    const pz = ha.group.position.z;
    this.unitPool.releaseHeliosArtillery(ha);
    this.heliosArtilleries.splice(idx, 1);
    if (award) {
      this.vfxPool.spawnExplosion(px, py, pz, 16755200, 3);
      this.audio.playEnemyDestroy(true);
      this.waveKills++;
      this.incrementCombo();
      this.addScore(850);
    }
  }
  updateProceduralUnits(dt) {
    for (let i = this.railStriders.length - 1; i >= 0; i--) {
      const rs = this.railStriders[i];
      const targetZ = this.playerPos.z - 16.5;
      rs.z = THREE15.MathUtils.lerp(rs.z, targetZ, Math.min(1, dt * 1.9));
      rs.group.position.set(rs.side * 12.2, 2.55 + Math.sin(this.elapsed * 5 + i) * 0.12, rs.z);
      for (let li = 0; li < rs.legs.length; li++) {
        rs.legs[li].rotation.x = Math.sin(this.elapsed * 18 + li * Math.PI * 0.5) * 0.25;
      }
      rs.fireTimer -= dt;
      if (rs.fireTimer <= 0) {
        rs.fireTimer = 2.6;
        rs.beamActiveTimer = 0.72;
      }
      if (rs.beamActiveTimer > 0) {
        rs.beamActiveTimer -= dt;
        rs.beamMesh.visible = true;
        rs.beamMesh.rotation.y = rs.side * (0.18 + Math.sin(this.elapsed * 7) * 0.26);
      } else {
        rs.beamMesh.visible = false;
      }
    }
    for (let i = this.aegisTanks.length - 1; i >= 0; i--) {
      const tk = this.aegisTanks[i];
      tk.age += dt;
      if (tk.group.position.z < tk.targetZ) {
        tk.group.position.z = Math.min(tk.targetZ, tk.group.position.z + 18 * dt);
      } else {
        tk.laneX += tk.lateralDir * 2.4 * dt;
        if (tk.laneX > 7.2) tk.lateralDir = -1;
        if (tk.laneX < -7.2) tk.lateralDir = 1;
        tk.group.position.x = tk.laneX;
      }
      tk.group.position.y = 0.18;
      const dx = this.playerPos.x - tk.group.position.x;
      const dz = this.playerPos.z - tk.group.position.z;
      tk.turretPivot.rotation.y = THREE15.MathUtils.clamp(Math.atan2(dx, Math.max(2, dz)), -0.75, 0.75);
      for (let pi = 0; pi < tk.floatingHexPlates.length; pi++) {
        tk.floatingHexPlates[pi].position.y += Math.sin(this.elapsed * 4.5 + pi) * dt * 0.14;
      }
      tk.fireTimer -= dt;
      if (tk.fireTimer <= 0 && tk.group.position.z >= tk.targetZ - 2) {
        tk.fireTimer = 2.1;
        this.fireEnemyBolt(tk.group.position.clone().add(new THREE15.Vector3(0, 1.9, 3.2)), 24, 0.7);
      }
    }
    const deckScroll = 14 * this.currentSectorCfg.speedMult;
    for (let i = this.heliosArtilleries.length - 1; i >= 0; i--) {
      const ha = this.heliosArtilleries[i];
      ha.age += dt;
      if (ha.z < -21) {
        ha.z = Math.min(-21, ha.z + deckScroll * dt);
      }
      ha.group.position.set(ha.x, 0.18, ha.z);
      const dx = this.playerPos.x - ha.x;
      const dz = this.playerPos.z - ha.z;
      ha.turretPivot.rotation.y = THREE15.MathUtils.clamp(Math.atan2(dx, Math.max(2, dz)), -0.85, 0.85);
      if (ha.recoil > 0) {
        ha.recoil = Math.max(0, ha.recoil - dt * 4.5);
        ha.twinBarrels.position.z = 0.75 - ha.recoil * 0.55;
      }
      ha.chargeTimer -= dt * 1.4;
      const chargeGlow = 1.2 + 0.9 * Math.abs(Math.sin(this.elapsed * 16));
      ha.chargeGlowMat.color.setHex(16755200).multiplyScalar(chargeGlow);
      if (ha.chargeTimer <= 0 && ha.z >= -23) {
        ha.chargeTimer = 1.65;
        ha.recoil = 1;
        for (const yOff of [1.95, 2.55]) {
          this.fireEnemyBolt(new THREE15.Vector3(ha.x, yOff, ha.z + 3.2), 34, 0.45);
        }
      }
    }
  }
  clearEntities() {
    for (const b of this.playerBolts) this.levelPools.releasePlayerBolt(b);
    this.playerBolts = [];
    this.clearHazardsAndProjectiles();
    for (const e of this.enemies) {
      this.levelPools.releaseEnemy(e);
    }
    this.enemies = [];
    if (this.boss) {
      this.clearTwinValkyriesBoss();
      this.levelPools.bossPool.release(this.boss);
      this.boss = null;
    }
    for (let i = this.railStriders.length - 1; i >= 0; i--) this.destroyRailStrider(i, false);
    for (let i = this.aegisTanks.length - 1; i >= 0; i--) this.destroyAegisTank(i, false);
    for (let i = this.heliosArtilleries.length - 1; i >= 0; i--) this.destroyHeliosArtillery(i, false);
    this.modularEnemies?.clearAll();
    this.floatingOverclockCards?.clear();
    this.vfxPool?.clearAll();
  }
  triggerFloatingOverclockDemo() {
    if (this.screen !== "playing") this.startGame();
    const choices = pickUpgradeChoices(this.activeUpgrades, 3);
    this.pendingUpgrades = choices;
    this.floatingOverclockCards?.deploy(choices);
    this.audio.playOverclockCardDeploy();
    this.emitState();
  }
  spawnArchetypeShowcase() {
    if (this.screen !== "playing") this.startGame();
    this.modularEnemies?.spawnShowcase(Math.max(3, this.sector));
  }
  getPoolStats() {
    const base = this.levelPools.getStats();
    if (this.environmentPools) {
      const ep = this.environmentPools.getStats();
      base.environment.total += ep.total;
      base.environment.active += ep.active;
      base.environment.parked += ep.parked;
      base.environment.parkedAtYMinus10000 += ep.parkedAtYMinus10000;
    }
    return base;
  }
  getDrawCalls() {
    return this.renderer.info.render.calls;
  }
  getVisibleRenderablesCount() {
    let meshes = 0;
    let lines = 0;
    let instanced = 0;
    let points = 0;
    const isVis = (o) => {
      let cur = o;
      while (cur) {
        if (!cur.visible) return false;
        cur = cur.parent;
      }
      return true;
    };
    this.scene.traverse((obj) => {
      if (!isVis(obj)) return;
      if (obj.isInstancedMesh) instanced++;
      else if (obj.isMesh) meshes++;
      else if (obj.isLineSegments || obj.isLine) lines++;
      else if (obj.isPoints) points++;
    });
    return { meshes, lines, instanced, points };
  }
  getHologramPoolStats() {
    return this.hologramPool.getStats();
  }
  getDeviceType() {
    return this.deviceLevelPack.deviceType;
  }
  getTelemetry() {
    let minGap = null;
    for (let i = 0; i < this.enemies.length; i++) {
      const a = this.enemies[i];
      for (let j = i + 1; j < this.enemies.length; j++) {
        const b = this.enemies[j];
        const dist = a.group.position.distanceTo(b.group.position);
        const gap = dist - (a.radius + b.radius);
        if (minGap === null || gap < minGap) {
          minGap = gap;
        }
      }
    }
    return {
      enemies: this.enemies.map((e) => ({
        id: e.id,
        kind: e.kind,
        x: Math.round(e.group.position.x * 100) / 100,
        y: Math.round(e.group.position.y * 100) / 100,
        z: Math.round(e.group.position.z * 100) / 100,
        radius: e.radius,
        pitchDeg: Math.round(THREE15.MathUtils.radToDeg(e.group.rotation.x) * 10) / 10,
        scale: Math.round(e.group.scale.x * 100) / 100,
        firingLevel: Boolean(
          (e.firingLevelTimer ?? 0) > 0 || e.kind === "drone" && e.group.position.z > -44 && e.fireTimer <= 0.34
        ),
        rusherPhase: e.rusherPhase,
        invulnerable: Boolean(e.invulnerable),
        vulnerable: Boolean((e.vulnerableTimer ?? 0) > 0 || e.rusherPhase === "vulnerable")
      })),
      minEnemyPairGap: minGap === null ? null : Math.round(minGap * 100) / 100,
      enemyBolts: this.enemyBolts.map((b) => ({
        x: Math.round(b.group.position.x * 100) / 100,
        y: Math.round(b.group.position.y * 100) / 100,
        z: Math.round(b.group.position.z * 100) / 100,
        vx: Math.round(b.vel.x * 100) / 100,
        vy: Math.round(b.vel.y * 100) / 100,
        vz: Math.round(b.vel.z * 100) / 100,
        homingActive: b.homingActive
      })),
      playerBoltsCount: this.playerBolts.length,
      projectilesDestroyed: this.projectilesDestroyed,
      deflectedBoltsCount: this.deflectedBoltsCount,
      thermalVentsTriggered: this.thermalVentsTriggered
    };
  }
  getSnapshot() {
    const shieldCooldownPct = this.shieldReady ? this.shieldCharges / Math.max(1, this.shieldMaxCharges) : THREE15.MathUtils.clamp(1 - this.shieldRechargeTimer / SHIELD_RECHARGE_TIME, 0, 1);
    const spreadVentReady = !this.spreadOverheated && this.spreadHeat >= SPREAD_VENT_MIN_HEAT && this.spreadHeat <= SPREAD_VENT_MAX_HEAT;
    return {
      screen: this.screen,
      deviceType: this.deviceLevelPack.deviceType,
      levelName: this.activeLevelDef.levelName,
      poolFile: this.activeLevelDef.poolFile,
      hologramPoolFile: this.activeLevelDef.hologramPoolFile,
      imagesDir: this.activeLevelDef.imagesDir,
      score: this.score,
      highScore: this.highScore,
      lives: this.lives,
      maxLives: MAX_LIVES,
      wave: this.wave,
      sector: this.sector,
      sectorCode: this.currentSectorCfg.code,
      sectorName: this.currentSectorCfg.name,
      waveInSector: this.waveInSector,
      endlessOverdrive: this.sector > 5,
      sectorBannerTimer: Math.round(this.sectorBannerTimer * 100) / 100,
      bestWave: this.bestWave,
      combo: this.combo,
      comboTimer: this.comboTimer,
      enemiesAlive: this.enemies.length,
      bossActive: Boolean(this.boss),
      bossName: this.boss?.name ?? "",
      bossTimeLeft: this.boss?.timeLeft ?? 0,
      bossMaxTime: this.boss?.maxTime ?? BOSS_TIME_LIMIT,
      bossPortsRemaining: this.boss ? this.boss.ports.filter((p) => !p.destroyed).length : 0,
      bossPortsTotal: this.boss ? this.boss.ports.length : 0,
      bossDying: Boolean(this.boss?.dying),
      autoFire: this.autoFire,
      muted: this.audio.isMuted(),
      gameOverReason: this.gameOverReason,
      activeUpgrades: [...this.activeUpgrades],
      pendingUpgrades: this.pendingUpgrades,
      player: {
        x: Math.round(this.playerPos.x * 100) / 100,
        y: Math.round(this.playerPos.y * 100) / 100,
        z: Math.round(this.playerPos.z * 100) / 100,
        dodging: this.dodgeTimer > 0,
        ducking: this.ducking,
        pitchDeg: Math.round(-THREE15.MathUtils.radToDeg(this.playerPitchRad) * 10) / 10,
        shieldReady: this.shieldReady,
        shieldCharges: this.shieldCharges,
        shieldMaxCharges: this.shieldMaxCharges,
        shieldCooldownPct,
        shieldPulseActive: this.shieldPulseTimer > 0,
        shieldPulseReady: this.shieldPulseCooldown <= 0 && this.shieldReady,
        railCharge: this.railCharge,
        dodgeReady: this.dodgeCooldown <= 0,
        aimX: Math.round(this.aimWorld.x * 100) / 100,
        aimY: Math.round(this.aimWorld.y * 100) / 100,
        aimOffsetX: Math.round(this.aimFineOffset.x * 100) / 100,
        aimOffsetY: Math.round(this.aimFineOffset.y * 100) / 100,
        aimFineTuning: this.touchAimActive && !this.spreadOverheated,
        spreadHeat: Math.round(this.spreadHeat * 1e3) / 1e3,
        spreadOverheated: this.spreadOverheated,
        spreadVentReady,
        spreadCooldownLeft: Math.round(this.spreadCooldownTimer * 100) / 100,
        spreadCooldownMax: SPREAD_COOLDOWN_DURATION,
        spreadActive: !this.spreadOverheated && (this.touchAimActive || this.mouseLeftDown && !this.railCharging)
      }
    };
  }
  emitState() {
    this.onStateChange(this.getSnapshot());
  }
  dispose() {
    this.disposed = true;
    this.renderer.setAnimationLoop(null);
    window.removeEventListener("resize", this.resizeHandler);
    this.unsubAutoSave();
    this.hologramPool?.dispose();
    this.audio.stopRailCharge();
    this.audio.stopBgm();
  }
};

// src/mobileFullscreen.ts
var SWIPE_IGNORE_SELECTOR = [
  "#touch-joypad-zone",
  "#touch-aimpad-zone",
  ".touch-action-cluster",
  "button",
  "a",
  "input",
  "select",
  "textarea"
].join(", ");
var MobileFullscreenController = class {
  isMobile;
  onResize;
  onToast;
  immersiveFallback = false;
  touchSwipe = null;
  lastToggleAt = 0;
  constructor(options) {
    this.isMobile = options.deviceType === "mobile" || typeof window !== "undefined" && ((window.matchMedia?.("(pointer: coarse)").matches ?? false) || navigator.maxTouchPoints > 0 || "ontouchstart" in window);
    this.onResize = options.onResize;
    this.onToast = options.onToast;
    this.bind();
  }
  getNativeFullscreenElement() {
    if (typeof document === "undefined") return null;
    const doc = document;
    return doc.fullscreenElement || doc.webkitFullscreenElement || doc.mozFullScreenElement || doc.msFullscreenElement || null;
  }
  isActive() {
    return Boolean(this.getNativeFullscreenElement() || this.immersiveFallback);
  }
  syncClasses() {
    if (typeof document === "undefined" || !document.body) return;
    const active = this.isActive();
    document.body.classList.toggle("mobile-fullscreen-active", active);
    document.body.classList.toggle("mobile-immersive-fullscreen", this.immersiveFallback);
    this.onResize();
    window.setTimeout(() => this.onResize(), 120);
  }
  async enter(showToast = false) {
    if (typeof document === "undefined") return false;
    this.immersiveFallback = true;
    try {
      window.scrollTo(0, 1);
    } catch {
    }
    const docEl = document.documentElement;
    if (!this.getNativeFullscreenElement() && docEl) {
      try {
        if (typeof docEl.requestFullscreen === "function") {
          try {
            await docEl.requestFullscreen({ navigationUI: "hide" });
          } catch {
            await docEl.requestFullscreen();
          }
        } else if (typeof docEl.webkitRequestFullscreen === "function") {
          await docEl.webkitRequestFullscreen();
        } else if (typeof docEl.mozRequestFullScreen === "function") {
          await docEl.mozRequestFullScreen();
        } else if (typeof docEl.msRequestFullscreen === "function") {
          await docEl.msRequestFullscreen();
        }
      } catch {
      }
    }
    this.syncClasses();
    if (showToast) {
      this.onToast?.("FULLSCREEN ON \u2014 SWIPE LEFT TO EXIT");
    }
    return true;
  }
  async exit(showToast = false) {
    if (typeof document === "undefined") return false;
    this.immersiveFallback = false;
    const doc = document;
    if (this.getNativeFullscreenElement()) {
      try {
        if (typeof doc.exitFullscreen === "function") {
          await doc.exitFullscreen();
        } else if (typeof doc.webkitExitFullscreen === "function") {
          await doc.webkitExitFullscreen();
        } else if (typeof doc.mozCancelFullScreen === "function") {
          await doc.mozCancelFullScreen();
        } else if (typeof doc.msExitFullscreen === "function") {
          await doc.msExitFullscreen();
        }
      } catch {
      }
    }
    this.syncClasses();
    if (showToast) {
      this.onToast?.("FULLSCREEN OFF \u2014 SWIPE LEFT TO ENTER");
    }
    return true;
  }
  async toggle(showToast = true) {
    const now = performance.now();
    if (now - this.lastToggleAt < 380) return this.isActive();
    this.lastToggleAt = now;
    if (this.isActive()) {
      await this.exit(showToast);
      return false;
    }
    await this.enter(showToast);
    return true;
  }
  shouldIgnoreTarget(target) {
    if (!target || !(target instanceof Element)) return false;
    return Boolean(target.closest(SWIPE_IGNORE_SELECTOR));
  }
  bind() {
    if (typeof window === "undefined" || typeof document === "undefined") return;
    const onFsChange = () => {
      if (!this.getNativeFullscreenElement()) {
        this.immersiveFallback = false;
      }
      this.syncClasses();
    };
    document.addEventListener("fullscreenchange", onFsChange);
    document.addEventListener("webkitfullscreenchange", onFsChange);
    window.addEventListener(
      "touchstart",
      (e) => {
        if (!this.isMobile || e.touches.length !== 1) {
          this.touchSwipe = null;
          return;
        }
        if (this.shouldIgnoreTarget(e.target)) {
          this.touchSwipe = null;
          return;
        }
        const t = e.touches[0];
        this.touchSwipe = {
          id: t.identifier,
          startX: t.clientX,
          startY: t.clientY,
          lastX: t.clientX,
          lastY: t.clientY,
          startTime: performance.now()
        };
      },
      { passive: true }
    );
    window.addEventListener(
      "touchmove",
      (e) => {
        if (!this.touchSwipe) return;
        for (let i = 0; i < e.touches.length; i++) {
          const t = e.touches[i];
          if (t.identifier === this.touchSwipe.id) {
            this.touchSwipe.lastX = t.clientX;
            this.touchSwipe.lastY = t.clientY;
            break;
          }
        }
      },
      { passive: true }
    );
    const onTouchFinish = (e) => {
      if (!this.touchSwipe) return;
      let matched = null;
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === this.touchSwipe.id) {
          matched = e.changedTouches[i];
          break;
        }
      }
      if (!matched) return;
      const dx = matched.clientX - this.touchSwipe.startX;
      const dy = matched.clientY - this.touchSwipe.startY;
      const dtMs = performance.now() - this.touchSwipe.startTime;
      this.touchSwipe = null;
      if (dx <= -65 && Math.abs(dx) > Math.abs(dy) * 1.45 && dtMs <= 700) {
        void this.toggle(true);
      }
    };
    window.addEventListener("touchend", onTouchFinish, { passive: true });
    window.addEventListener("touchcancel", () => {
      this.touchSwipe = null;
    }, { passive: true });
  }
};

// src/main.ts
init_models();
function $(id) {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing DOM element #${id}`);
  return el;
}
async function boot() {
  const canvas = $("game-canvas");
  const titleOverlay = $("title-overlay");
  const upgradeOverlay = $("upgrade-overlay");
  const upgradeGrid = $("upgrade-grid");
  const pauseOverlay = $("pause-overlay");
  const gameoverOverlay = $("gameover-overlay");
  const hudRoot = $("hud-root");
  const btnStart = $("btn-start");
  const btnTitleMute = document.getElementById("btn-title-mute");
  const fsToastEl = document.getElementById("fs-toast");
  const btnResume = $("btn-resume");
  const btnRestart = $("btn-restart");
  const btnPause = $("btn-pause");
  const btnMute = $("btn-mute");
  const btnAutoFire = $("btn-autofire");
  const elScore = $("hud-score");
  const elBest = $("hud-best");
  const elWave = $("hud-wave");
  const elCombo = $("hud-combo");
  const elHullPips = $("hud-hull-pips");
  const elShieldCard = $("meter-shield-card");
  const elShieldFill = $("meter-shield-fill");
  const elShieldLabel = $("meter-shield-label");
  const elSpreadCard = $("meter-spread-card");
  const elSpreadLabel = $("meter-spread-label");
  const elSpreadValue = $("meter-spread-value");
  const elSpreadFill = $("meter-spread-fill");
  const elRailFill = $("meter-rail-fill");
  const elRailLabel = $("meter-rail-label");
  const elDodgeBadge = $("meter-dodge-badge");
  const elBossPanel = $("boss-panel");
  const elBossName = $("boss-name");
  const elBossTimer = $("boss-timer");
  const elBossTimerFill = $("boss-timer-fill");
  const elBossPorts = $("boss-ports");
  const elGoScore = $("go-score");
  const elGoBest = $("go-best");
  const elGoWave = $("go-wave");
  const elGoReason = $("go-reason");
  const elTitleBest = $("title-best");
  const touchControls = $("touch-controls");
  const hudBottomRow = $("hud-bottom-row");
  const touchJoypadZone = $("touch-joypad-zone");
  const touchJoypad = $("touch-joypad");
  const touchJoypadKnob = $("touch-joypad-knob");
  const joypadUp = $("joypad-up");
  const joypadDown = $("joypad-down");
  const joypadLeft = $("joypad-left");
  const joypadRight = $("joypad-right");
  const touchAimpadZone = $("touch-aimpad-zone");
  const touchAimpad = $("touch-aimpad");
  const touchAimpadKnob = $("touch-aimpad-knob");
  const aimpadUp = $("aimpad-up");
  const aimpadDown = $("aimpad-down");
  const aimpadLeft = $("aimpad-left");
  const aimpadRight = $("aimpad-right");
  const aimpadHeatArc = document.getElementById("aimpad-heat-arc");
  const aimpadCooldownText = $("aimpad-cooldown-text");
  const aimpadLabel = $("aimpad-label");
  const btnTouchPulse = $("btn-touch-pulse");
  const btnTouchDodge = $("btn-touch-dodge");
  const btnTouchRail = $("btn-touch-rail");
  const AIM_RING_CIRCUMFERENCE = 2 * Math.PI * 51;
  const computeHeatPalette = (heat) => {
    const t = Math.max(0, Math.min(1, heat));
    let r;
    let g;
    let b;
    if (t < 0.5) {
      const u = t / 0.5;
      r = Math.round(0 + (255 - 0) * u);
      g = Math.round(240 + (154 - 240) * u);
      b = Math.round(255 + (31 - 255) * u);
    } else {
      const u = (t - 0.5) / 0.5;
      r = 255;
      g = Math.round(154 + (34 - 154) * u);
      b = Math.round(31 + (72 - 31) * u);
    }
    return {
      hex: `rgb(${r}, ${g}, ${b})`,
      glow: `rgba(${r}, ${g}, ${b}, 0.58)`,
      tint: `rgba(${r}, ${g}, ${b}, 0.18)`
    };
  };
  const isTouchCapable = () => (window.matchMedia?.("(pointer: coarse)").matches ?? false) || navigator.maxTouchPoints > 0 || "ontouchstart" in window;
  let touchDetected = isTouchCapable();
  btnStart.disabled = true;
  btnStart.textContent = "LOADING...";
  const audio = new ArcadeAudio(false);
  const deviceType = await detectDeviceType();
  const [assets, deviceLevelPack] = await Promise.all([
    loadGameAssets(),
    loadDeviceLevelPack(deviceType)
  ]);
  if (document.fonts?.ready) {
    await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 800))]);
  }
  let latestState = null;
  let resetJoypadVisuals = () => {
  };
  let invalidatePadMetrics = () => {
  };
  let wasTouchShown = false;
  let lastUpgradeKey = "";
  let lastStyledSector = -1;
  let gameRef = null;
  let prevScreen = "";
  let prevScore = -1;
  let prevHighScore = -1;
  let prevWaveText = "";
  let prevCombo = -1;
  let prevLives = -1;
  let prevMaxLives = -1;
  let prevMuted = null;
  let prevAutoFire = null;
  let prevShieldPct = -1;
  let prevShieldStateKey = "";
  let prevSpreadStateKey = "";
  let prevAimPadKey = "";
  let prevRailPct = -1;
  let prevRailFull = null;
  let prevDodgeKey = "";
  let prevBossVisible = null;
  let prevBossName = "";
  let prevBossTimerText = "";
  let prevBossPortsText = "";
  let prevGoKey = "";
  const applyFlightSuitCardStyle = (sectorNumber) => {
    if (sectorNumber === lastStyledSector) return;
    lastStyledSector = sectorNumber;
    const levelDef = deviceLevelPack.getLevel(Math.max(1, sectorNumber));
    upgradeOverlay.dataset.deviceType = levelDef.deviceType;
    upgradeOverlay.dataset.sector = String(sectorNumber);
    upgradeOverlay.style.setProperty("--suit-card-font", "sans-serif");
  };
  applyFlightSuitCardStyle(1);
  const renderHud = (s) => {
    latestState = s;
    applyFlightSuitCardStyle(s.sector);
    if (s.screen !== prevScreen) {
      prevScreen = s.screen;
      titleOverlay.classList.toggle("hidden", s.screen !== "title");
      upgradeOverlay.classList.toggle("hidden", s.screen !== "upgrade");
      pauseOverlay.classList.toggle("hidden", s.screen !== "paused");
      gameoverOverlay.classList.toggle("hidden", s.screen !== "gameover");
      hudRoot.classList.toggle("hidden", s.screen === "title");
    }
    if (s.screen === "upgrade" && s.pendingUpgrades.length > 0) {
      const key = s.pendingUpgrades.map((u) => u.id).join("|");
      if (key !== lastUpgradeKey) {
        lastUpgradeKey = key;
        upgradeGrid.innerHTML = "";
        s.pendingUpgrades.forEach((u, idx) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "upgrade-card";
          btn.innerHTML = `
            <span class="upgrade-tag">[${idx + 1}] ${u.tag}</span>
            <span class="upgrade-name">${u.name}</span>
            <span class="upgrade-desc">${u.description}</span>
          `;
          btn.addEventListener("click", () => {
            gameRef?.selectUpgrade(u.id);
          });
          upgradeGrid.appendChild(btn);
        });
      }
    } else if (s.screen !== "upgrade") {
      lastUpgradeKey = "";
    }
    const showTouch = s.screen === "playing" && touchDetected;
    if (showTouch !== wasTouchShown) {
      touchControls.classList.toggle("hidden", !showTouch);
      hudBottomRow.classList.toggle("touch-active", showTouch);
      if (showTouch) {
        invalidatePadMetrics();
      } else {
        resetJoypadVisuals();
      }
      wasTouchShown = showTouch;
    }
    const overheated = s.player.spreadOverheated;
    const heat = s.player.spreadHeat;
    const ventReady = s.player.spreadVentReady;
    const heatStep = Math.round(heat * 100);
    const coolSec = overheated ? Math.ceil(s.player.spreadCooldownLeft) : 0;
    const coolPct = overheated ? Math.round(Math.max(0, Math.min(1, s.player.spreadCooldownLeft / Math.max(s.player.spreadCooldownMax, 0.1))) * 100) : 0;
    const aimPadKey = `${overheated ? 1 : 0}|${heatStep}|${coolSec}|${coolPct}|${ventReady ? 1 : 0}|${s.player.spreadActive ? 1 : 0}`;
    if (aimPadKey !== prevAimPadKey) {
      prevAimPadKey = aimPadKey;
      touchAimpad.classList.toggle("overheated", overheated);
      if (overheated) {
        const coolRatio = coolPct / 100;
        if (aimpadHeatArc) {
          aimpadHeatArc.style.strokeDashoffset = `${(AIM_RING_CIRCUMFERENCE * (1 - coolRatio)).toFixed(2)}`;
        }
        aimpadCooldownText.textContent = `${coolSec}s`;
        aimpadCooldownText.classList.remove("hidden");
        aimpadLabel.textContent = "COOLING";
        touchAimpad.style.removeProperty("--aim-color");
        touchAimpad.style.removeProperty("--aim-glow");
        touchAimpad.style.removeProperty("--aim-tint");
      } else {
        const palette = computeHeatPalette(heat);
        touchAimpad.style.setProperty("--aim-color", palette.hex);
        touchAimpad.style.setProperty("--aim-glow", palette.glow);
        touchAimpad.style.setProperty("--aim-tint", palette.tint);
        if (aimpadHeatArc) {
          aimpadHeatArc.style.strokeDashoffset = `${(AIM_RING_CIRCUMFERENCE * (1 - heat)).toFixed(2)}`;
        }
        aimpadCooldownText.classList.add("hidden");
        aimpadLabel.textContent = ventReady ? "VENT!" : s.player.spreadActive ? "SPREAD" : "AIM";
      }
    }
    if (s.highScore !== prevHighScore) {
      prevHighScore = s.highScore;
      const bestFmt = s.highScore.toLocaleString();
      elTitleBest.textContent = s.highScore > 0 ? `BEST SCORE ${bestFmt}` : "DREADNOUGHT ASSAULT";
      elBest.textContent = bestFmt;
    }
    if (s.score !== prevScore) {
      prevScore = s.score;
      elScore.textContent = s.score.toLocaleString();
    }
    const waveText = s.endlessOverdrive ? `OD W${String(s.wave).padStart(2, "0")}` : `S${s.sector} W${s.waveInSector}`;
    if (waveText !== prevWaveText) {
      prevWaveText = waveText;
      elWave.textContent = waveText;
    }
    if (s.combo !== prevCombo) {
      prevCombo = s.combo;
      if (s.combo > 1) {
        elCombo.textContent = `x${s.combo}`;
        elCombo.classList.remove("hidden");
      } else {
        elCombo.classList.add("hidden");
      }
    }
    if (s.lives !== prevLives || s.maxLives !== prevMaxLives) {
      prevLives = s.lives;
      prevMaxLives = s.maxLives;
      let pipsHtml = "";
      for (let i = 0; i < s.maxLives; i++) {
        pipsHtml += `<span class="hull-pip ${i < s.lives ? "active" : ""}"></span>`;
      }
      elHullPips.innerHTML = pipsHtml;
    }
    if (s.muted !== prevMuted) {
      prevMuted = s.muted;
      btnMute.textContent = s.muted ? "AUDIO OFF" : "AUDIO ON";
      btnMute.classList.toggle("dim", s.muted);
    }
    if (s.autoFire !== prevAutoFire) {
      prevAutoFire = s.autoFire;
      btnAutoFire.textContent = s.autoFire ? "AUTO ON" : "AUTO OFF";
      btnAutoFire.classList.toggle("dim", !s.autoFire);
    }
    const shieldPct = Math.round(s.player.shieldCooldownPct * 100);
    const shieldStateKey = `${shieldPct}|${s.player.shieldReady ? 1 : 0}|${s.player.shieldCharges}|${s.player.shieldMaxCharges}|${s.player.shieldPulseActive ? 1 : 0}`;
    if (shieldStateKey !== prevShieldStateKey) {
      prevShieldStateKey = shieldStateKey;
      if (shieldPct !== prevShieldPct) {
        prevShieldPct = shieldPct;
        elShieldFill.style.width = `${shieldPct}%`;
      }
      const shieldFull = s.player.shieldReady && s.player.shieldCharges >= s.player.shieldMaxCharges;
      const shieldPartial = s.player.shieldReady && s.player.shieldCharges > 0 && s.player.shieldCharges < s.player.shieldMaxCharges;
      elShieldFill.classList.toggle("ready", shieldFull);
      elShieldFill.classList.toggle("partial", shieldPartial);
      elShieldCard.classList.toggle("shield-pulsing", s.player.shieldPulseActive);
      elShieldLabel.textContent = s.player.shieldPulseActive ? "DEFLECT PULSE!" : s.player.shieldReady ? `SHIELD ${s.player.shieldCharges}/${s.player.shieldMaxCharges} [C]` : `RECHARGE ${shieldPct}%`;
    }
    const coolDec = overheated ? s.player.spreadCooldownLeft.toFixed(1) : "";
    const spreadStateKey = `${overheated ? 1 : 0}|${ventReady ? 1 : 0}|${heatStep}|${coolDec}|${s.player.spreadActive ? 1 : 0}`;
    if (spreadStateKey !== prevSpreadStateKey) {
      prevSpreadStateKey = spreadStateKey;
      elSpreadCard.classList.toggle("overheated", overheated);
      elSpreadCard.classList.toggle("vent-ready", ventReady && !overheated);
      elSpreadFill.classList.toggle("overheated", overheated);
      if (overheated) {
        const coolRatio = Math.max(0, Math.min(1, s.player.spreadCooldownLeft / Math.max(s.player.spreadCooldownMax, 0.1)));
        elSpreadFill.style.width = `${Math.round(coolRatio * 100)}%`;
        elSpreadFill.style.removeProperty("background");
        elSpreadFill.style.removeProperty("box-shadow");
        elSpreadCard.style.removeProperty("border-color");
        elSpreadCard.style.removeProperty("box-shadow");
        elSpreadValue.style.removeProperty("color");
        elSpreadLabel.textContent = "OVERHEAT";
        elSpreadValue.textContent = `${coolDec}s`;
      } else {
        const palette = computeHeatPalette(heat);
        elSpreadFill.style.width = `${heatStep}%`;
        elSpreadFill.style.background = palette.hex;
        elSpreadFill.style.boxShadow = heatStep > 2 ? `0 0 12px ${palette.glow}` : "none";
        if (ventReady) {
          elSpreadLabel.textContent = "TAP DODGE/V: VENT!";
          elSpreadValue.textContent = `${heatStep}%`;
          elSpreadValue.style.color = "#ffd426";
        } else {
          if (s.player.spreadActive || heatStep > 2) {
            elSpreadCard.style.borderColor = palette.hex;
            elSpreadCard.style.boxShadow = `0 0 14px ${palette.glow}`;
            elSpreadValue.style.color = palette.hex;
          } else {
            elSpreadCard.style.removeProperty("border-color");
            elSpreadCard.style.removeProperty("box-shadow");
            elSpreadValue.style.removeProperty("color");
          }
          elSpreadLabel.textContent = s.player.spreadActive ? "SPREAD ACTIVE" : "SPREAD LMB";
          elSpreadValue.textContent = heatStep > 0 ? `${heatStep}%` : "READY";
        }
      }
    }
    const railPct = Math.round(s.player.railCharge * 100);
    const railFull = s.player.railCharge >= 0.85;
    if (railPct !== prevRailPct || railFull !== prevRailFull) {
      prevRailPct = railPct;
      prevRailFull = railFull;
      elRailFill.style.width = `${railPct}%`;
      elRailFill.classList.toggle("charged", railFull);
      elRailLabel.textContent = railFull ? "RAIL ARMED!" : railPct > 0 ? `CHARGING ${railPct}%` : "RAIL GUN";
    }
    const dodgeKey = `${ventReady ? 1 : 0}|${s.player.dodging ? 1 : 0}|${s.player.dodgeReady ? 1 : 0}`;
    if (dodgeKey !== prevDodgeKey) {
      prevDodgeKey = dodgeKey;
      elDodgeBadge.textContent = ventReady ? "VENT READY!" : s.player.dodging ? "THRUSTING" : s.player.dodgeReady ? "DODGE READY" : "COOLING";
      elDodgeBadge.classList.toggle("ready", s.player.dodgeReady && !s.player.dodging || ventReady);
      elDodgeBadge.classList.toggle("active", s.player.dodging);
    }
    const bossVisible = s.bossActive && !s.bossDying;
    if (bossVisible !== prevBossVisible) {
      prevBossVisible = bossVisible;
      elBossPanel.classList.toggle("hidden", !bossVisible);
    }
    if (bossVisible) {
      if (s.bossName !== prevBossName) {
        prevBossName = s.bossName;
        elBossName.textContent = s.bossName;
      }
      const timerText = `${s.bossTimeLeft.toFixed(1)}s`;
      if (timerText !== prevBossTimerText) {
        prevBossTimerText = timerText;
        elBossTimer.textContent = timerText;
        elBossTimer.classList.toggle("urgent", s.bossTimeLeft < 10);
        const timerPct = Math.max(0, Math.min(100, s.bossTimeLeft / Math.max(s.bossMaxTime, 1) * 100));
        elBossTimerFill.style.width = `${timerPct}%`;
      }
      const portsText = `THERMAL PORTS ${s.bossPortsRemaining}/${s.bossPortsTotal}`;
      if (portsText !== prevBossPortsText) {
        prevBossPortsText = portsText;
        elBossPorts.textContent = portsText;
      }
    }
    if (s.screen === "gameover") {
      const goKey = `${s.score}|${s.highScore}|${s.sector}|${s.wave}|${s.gameOverReason}`;
      if (goKey !== prevGoKey) {
        prevGoKey = goKey;
        elGoScore.textContent = s.score.toLocaleString();
        elGoBest.textContent = s.highScore.toLocaleString();
        elGoWave.textContent = `S${s.sector} // WAVE ${String(s.wave).padStart(2, "0")}`;
        elGoReason.textContent = s.gameOverReason || "FLIGHT SUIT CRITICAL";
      }
    }
  };
  const game = new TitanDriftGame(canvas, assets, audio, renderHud, deviceLevelPack);
  gameRef = game;
  window.game = {
    get state() {
      return latestState ?? game.getSnapshot();
    },
    sim(seconds) {
      game.sim(seconds);
    },
    startGame() {
      game.startGame();
    },
    pause() {
      game.pause();
    },
    resume() {
      game.resume();
    },
    skipToBoss(sector) {
      game.skipToBoss(sector);
    },
    triggerShieldHit(source) {
      game.triggerShieldHit(source);
    },
    triggerShieldPulse() {
      game.triggerShieldPulse();
    },
    triggerThermalVent() {
      return game.triggerThermalVent();
    },
    spawnHazard(kind) {
      game.spawnHazard(kind);
    },
    spawnRusher() {
      game.spawnRusher();
    },
    spawnArchetypeShowcase() {
      game.spawnArchetypeShowcase();
    },
    chargeRailFull() {
      game.chargeRailFull();
    },
    triggerFloatingOverclockDemo() {
      game.triggerFloatingOverclockDemo();
    },
    selectUpgrade(id) {
      game.selectUpgrade(id);
    },
    setTouchAimOffset(nx, ny, active) {
      game.setTouchAimOffset(nx, ny, active);
    },
    getTelemetry() {
      return game.getTelemetry();
    },
    getPoolStats() {
      return game.getPoolStats();
    },
    getDrawCalls() {
      return game.getDrawCalls();
    },
    getVisibleRenderablesCount() {
      return game.getVisibleRenderablesCount();
    },
    getHologramPoolStats() {
      return game.getHologramPoolStats();
    },
    getDeviceType() {
      return game.getDeviceType();
    }
  };
  let fsToastTimer = null;
  const showFsToast = (msg) => {
    if (!fsToastEl) return;
    fsToastEl.textContent = msg;
    fsToastEl.classList.add("visible");
    if (fsToastTimer !== null) window.clearTimeout(fsToastTimer);
    fsToastTimer = window.setTimeout(() => {
      fsToastEl.classList.remove("visible");
      fsToastTimer = null;
    }, 1800);
  };
  const mobileFullscreen = new MobileFullscreenController({
    deviceType,
    onResize: () => {
      game.handleResize();
      invalidatePadMetrics();
    },
    onToast: showFsToast
  });
  btnStart.disabled = false;
  btnStart.textContent = "LAUNCH SORTIE";
  btnStart.addEventListener("click", () => {
    audio.unlock();
    void mobileFullscreen.enter(false);
    game.startGame();
  });
  btnTitleMute?.addEventListener("click", () => {
    audio.unlock();
    const muted = game.toggleMute();
    btnTitleMute.textContent = muted ? "AUDIO: OFF" : "AUDIO: ON";
  });
  btnResume.addEventListener("click", () => game.resume());
  btnRestart.addEventListener("click", () => {
    audio.unlock();
    void mobileFullscreen.enter(false);
    game.startGame();
  });
  btnPause.addEventListener("click", () => {
    const st = game.getSnapshot().screen;
    if (st === "playing") game.pause();
    else if (st === "paused") game.resume();
  });
  btnMute.addEventListener("click", () => {
    audio.unlock();
    game.toggleMute();
  });
  btnAutoFire.addEventListener("click", () => {
    audio.unlock();
    game.toggleAutoFire();
  });
  btnTouchPulse.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    audio.unlock();
    game.triggerShieldPulse();
  });
  window.addEventListener(
    "pointerdown",
    (e) => {
      if (e.pointerType === "touch" && !touchDetected) {
        touchDetected = true;
        renderHud(game.getSnapshot());
      }
    },
    { passive: true }
  );
  window.addEventListener("keydown", (e) => {
    if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "PageUp", "PageDown"].includes(e.code)) {
      e.preventDefault();
    }
    const snap = game.getSnapshot();
    const st = snap.screen;
    if ((st === "title" || st === "gameover") && (e.code === "Enter" || e.code === "Space")) {
      game.startGame();
      return;
    }
    if (st === "upgrade") {
      const idx = e.code === "Digit1" ? 0 : e.code === "Digit2" ? 1 : e.code === "Digit3" ? 2 : -1;
      if (idx >= 0 && snap.pendingUpgrades[idx]) {
        game.selectUpgrade(snap.pendingUpgrades[idx].id);
      }
      return;
    }
    game.setKey(e.code, true);
  });
  window.addEventListener("keyup", (e) => {
    game.setKey(e.code, false);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (e.pointerType === "mouse") {
      game.setPointerAim(e.clientX, e.clientY);
    }
  });
  canvas.addEventListener("pointerdown", (e) => {
    audio.unlock();
    if (e.pointerType === "mouse") {
      game.setPointerAim(e.clientX, e.clientY);
      game.setMouseButton(e.button, true);
    }
  });
  window.addEventListener("pointerup", (e) => {
    if (e.pointerType === "mouse") {
      game.setMouseButton(e.button, false);
    }
  });
  window.addEventListener("blur", () => {
    game.setMouseButton(0, false);
    game.setMouseButton(2, false);
  });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  let activeJoypadPointerId = null;
  let activeAimPadPointerId = null;
  let activeRailPointerId = null;
  let joypadMetrics = null;
  let aimpadMetrics = null;
  const measureJoypad = () => {
    const rect = touchJoypad.getBoundingClientRect();
    joypadMetrics = {
      centerX: rect.left + rect.width * 0.5,
      centerY: rect.top + rect.height * 0.5,
      maxRadius: Math.max(rect.width * 0.34, 30)
    };
    return joypadMetrics;
  };
  const measureAimpad = () => {
    const rect = touchAimpad.getBoundingClientRect();
    aimpadMetrics = {
      centerX: rect.left + rect.width * 0.5,
      centerY: rect.top + rect.height * 0.5,
      maxRadius: Math.max(rect.width * 0.35, 24)
    };
    return aimpadMetrics;
  };
  invalidatePadMetrics = () => {
    joypadMetrics = null;
    aimpadMetrics = null;
  };
  window.addEventListener("resize", invalidatePadMetrics, { passive: true });
  window.addEventListener("orientationchange", invalidatePadMetrics, { passive: true });
  const setJoypadDirectionVisuals = (kx, ky, outX, outY, active) => {
    touchJoypad.classList.toggle("active", active);
    touchJoypadKnob.style.transform = `translate3d(${kx.toFixed(1)}px, ${ky.toFixed(1)}px, 0)`;
    joypadUp.classList.toggle("lit", outY > 0.25);
    joypadDown.classList.toggle("lit", outY < -0.25);
    joypadLeft.classList.toggle("lit", outX < -0.25);
    joypadRight.classList.toggle("lit", outX > 0.25);
  };
  const setAimPadVisuals = (kx, ky, outX, outY, active) => {
    touchAimpad.classList.toggle("active", active);
    touchAimpadKnob.style.transform = `translate3d(${kx.toFixed(1)}px, ${ky.toFixed(1)}px, 0)`;
    aimpadUp.classList.toggle("lit", outY > 0.2);
    aimpadDown.classList.toggle("lit", outY < -0.2);
    aimpadLeft.classList.toggle("lit", outX < -0.2);
    aimpadRight.classList.toggle("lit", outX > 0.2);
  };
  const resetMoveJoypad = () => {
    activeJoypadPointerId = null;
    setJoypadDirectionVisuals(0, 0, 0, 0, false);
    game.setTouchMove(0, 0);
  };
  const resetAimPad = () => {
    activeAimPadPointerId = null;
    setAimPadVisuals(0, 0, 0, 0, false);
    game.setTouchAimOffset(0, 0, false);
  };
  resetJoypadVisuals = () => {
    resetMoveJoypad();
    resetAimPad();
    if (activeRailPointerId !== null) {
      activeRailPointerId = null;
      game.setTouchRail(false);
      btnTouchRail.classList.remove("charging");
    }
  };
  const latestPointerCoords = (e) => {
    const coalesced = typeof e.getCoalescedEvents === "function" ? e.getCoalescedEvents() : null;
    if (coalesced && coalesced.length > 0) {
      const last = coalesced[coalesced.length - 1];
      return [last.clientX, last.clientY];
    }
    return [e.clientX, e.clientY];
  };
  const updateJoypadFromPoint = (clientX, clientY) => {
    const m = joypadMetrics ?? measureJoypad();
    const dx = clientX - m.centerX;
    const dy = clientY - m.centerY;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(dist, m.maxRadius);
    const invDist = dist > 1e-3 ? 1 / dist : 0;
    const dirX = dx * invDist;
    const dirY = dy * invDist;
    const kx = dirX * clampedDist;
    const ky = dirY * clampedDist;
    const rawMag = clampedDist / m.maxRadius;
    const deadzone = 0.06;
    let outX = 0;
    let outY = 0;
    if (rawMag > deadzone) {
      const scaledMag = (rawMag - deadzone) / (1 - deadzone);
      outX = dirX * scaledMag;
      outY = -dirY * scaledMag;
    }
    setJoypadDirectionVisuals(kx, ky, outX, outY, true);
    game.setTouchMove(outX, outY);
  };
  touchJoypadZone.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    audio.unlock();
    if (activeJoypadPointerId !== null && activeJoypadPointerId !== e.pointerId) return;
    activeJoypadPointerId = e.pointerId;
    measureJoypad();
    try {
      touchJoypadZone.setPointerCapture(e.pointerId);
    } catch {
    }
    updateJoypadFromPoint(e.clientX, e.clientY);
  });
  touchJoypadZone.addEventListener("pointermove", (e) => {
    if (e.pointerId !== activeJoypadPointerId) return;
    e.preventDefault();
    const [cx, cy] = latestPointerCoords(e);
    updateJoypadFromPoint(cx, cy);
  });
  const endJoypad = (e) => {
    if (e.pointerId !== activeJoypadPointerId) return;
    resetMoveJoypad();
  };
  touchJoypadZone.addEventListener("pointerup", endJoypad);
  touchJoypadZone.addEventListener("pointercancel", endJoypad);
  touchJoypadZone.addEventListener("lostpointercapture", endJoypad);
  let aimPadDownTime = 0;
  let aimPadDownX = 0;
  let aimPadDownY = 0;
  let aimPadMaxDrag = 0;
  const updateAimPadFromPoint = (clientX, clientY) => {
    const m = aimpadMetrics ?? measureAimpad();
    const dx = clientX - m.centerX;
    const dy = clientY - m.centerY;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(dist, m.maxRadius);
    const invDist = dist > 1e-3 ? 1 / dist : 0;
    const dirX = dx * invDist;
    const dirY = dy * invDist;
    const kx = dirX * clampedDist;
    const ky = dirY * clampedDist;
    const rawMag = clampedDist / m.maxRadius;
    const deadzone = 0.05;
    let outX = 0;
    let outY = 0;
    if (rawMag > deadzone) {
      const scaledMag = (rawMag - deadzone) / (1 - deadzone);
      outX = dirX * scaledMag;
      outY = -dirY * scaledMag;
    }
    setAimPadVisuals(kx, ky, outX, outY, true);
    game.setTouchAimOffset(outX, outY, true);
  };
  touchAimpadZone.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    audio.unlock();
    if (activeAimPadPointerId !== null && activeAimPadPointerId !== e.pointerId) return;
    activeAimPadPointerId = e.pointerId;
    measureAimpad();
    aimPadDownTime = performance.now();
    aimPadDownX = e.clientX;
    aimPadDownY = e.clientY;
    aimPadMaxDrag = 0;
    try {
      touchAimpadZone.setPointerCapture(e.pointerId);
    } catch {
    }
    updateAimPadFromPoint(e.clientX, e.clientY);
    game.setTouchRail(true);
    btnTouchRail.classList.add("charging");
  });
  touchAimpadZone.addEventListener("pointermove", (e) => {
    if (e.pointerId !== activeAimPadPointerId) return;
    e.preventDefault();
    const [cx, cy] = latestPointerCoords(e);
    const dragDist = Math.hypot(cx - aimPadDownX, cy - aimPadDownY);
    if (dragDist > aimPadMaxDrag) aimPadMaxDrag = dragDist;
    updateAimPadFromPoint(cx, cy);
  });
  const endAimPad = (e) => {
    if (e.pointerId !== activeAimPadPointerId) return;
    const elapsedMs = performance.now() - aimPadDownTime;
    const m = aimpadMetrics ?? measureAimpad();
    const tapOffsetX = e.clientX - m.centerX;
    const isQuickTap = elapsedMs <= 240 && aimPadMaxDrag < 28 && Math.abs(tapOffsetX) >= 8;
    resetAimPad();
    btnTouchRail.classList.remove("charging");
    if (isQuickTap) {
      game.cancelTouchRailCharge();
      game.triggerDodge(tapOffsetX < 0 ? -1 : 1);
    } else {
      game.setTouchRail(false);
    }
  };
  touchAimpadZone.addEventListener("pointerup", endAimPad);
  touchAimpadZone.addEventListener("pointercancel", endAimPad);
  touchAimpadZone.addEventListener("lostpointercapture", endAimPad);
  const releaseStuckPointers = (e) => {
    if (e.pointerId === activeJoypadPointerId) resetMoveJoypad();
    if (e.pointerId === activeAimPadPointerId) resetAimPad();
    if (e.pointerId === activeRailPointerId) {
      activeRailPointerId = null;
      game.setTouchRail(false);
      btnTouchRail.classList.remove("charging");
    }
  };
  window.addEventListener("pointerup", releaseStuckPointers);
  window.addEventListener("pointercancel", releaseStuckPointers);
  btnTouchDodge.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    audio.unlock();
    game.triggerDodge();
  });
  btnTouchRail.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    audio.unlock();
    activeRailPointerId = e.pointerId;
    try {
      btnTouchRail.setPointerCapture(e.pointerId);
    } catch {
    }
    game.setTouchRail(true);
    btnTouchRail.classList.add("charging");
  });
  const endRail = (e) => {
    if (activeRailPointerId !== null && e.pointerId !== activeRailPointerId) return;
    e.preventDefault();
    activeRailPointerId = null;
    game.setTouchRail(false);
    btnTouchRail.classList.remove("charging");
  };
  btnTouchRail.addEventListener("pointerup", endRail);
  btnTouchRail.addEventListener("pointercancel", endRail);
  btnTouchRail.addEventListener("lostpointercapture", endRail);
}
boot().catch((err) => {
  console.error("Titan Drift boot error:", err);
});
