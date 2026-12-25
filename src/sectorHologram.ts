import * as THREE from 'three';
import type { DeviceType } from './types';

export const HOLOGRAM_HOLD_SECONDS = 2.5;
export const HOLOGRAM_FADE_SECONDS = 0.5;
export const HOLOGRAM_TOTAL_SECONDS = HOLOGRAM_HOLD_SECONDS + HOLOGRAM_FADE_SECONDS;
export const HOLOGRAM_SPIN_RATE_SCALE = 0.97; // 3% slower than baseline 1-rev/3s spin rate
export const HOLOGRAM_CAMERA_Z_DIST = 4.0; // Close to camera FOV on Z; spinning sweep passes cleanly through player
export const HOLOGRAM_CYAN_HEX = 0x00f0ff;
export const HOLOGRAM_PARK_Y = -10000;

export interface HologramGeometryOptions {
  letterHeight?: number;
  depth?: number;
  bevelSegments?: number;
}

export interface HologramSharedMaterials {
  holoFaceMat: THREE.ShaderMaterial;
  holoEdgeMat: THREE.LineBasicMaterial;
  ringPrimaryMat: THREE.MeshBasicMaterial;
  ringSecondaryMat: THREE.MeshBasicMaterial;
}

interface GlyphDef {
  width: number;
  build: () => THREE.Shape[];
}

interface Pt {
  x: number;
  y: number;
}

const STROKE = 0.175;
const HALF_S = STROKE * 0.5;

function ensureCcw(pts: Pt[]): Pt[] {
  const vecs = pts.map((p) => new THREE.Vector2(p.x, p.y));
  return THREE.ShapeUtils.isClockWise(vecs) ? [...pts].reverse() : pts;
}

function ensureCw(pts: Pt[]): Pt[] {
  const vecs = pts.map((p) => new THREE.Vector2(p.x, p.y));
  return THREE.ShapeUtils.isClockWise(vecs) ? pts : [...pts].reverse();
}

function shapeFromPts(pts: Pt[], holes?: Pt[][]): THREE.Shape {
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

function rectShape(x: number, y: number, w: number, h: number): THREE.Shape {
  return shapeFromPts([
    { x, y },
    { x: x + w, y },
    { x: x + w, y: y + h },
    { x, y: y + h },
  ]);
}

function sampleArc(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, segs: number): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const a = a0 + (a1 - a0) * t;
    pts.push({ x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry });
  }
  return pts;
}

/**
 * Offsets an open polyline by +/- halfWidth along smooth averaged miter normals
 * to produce a clean, uniform-weight sans-serif ribbon shape.
 */
function ribbonShape(spine: Pt[], halfW = HALF_S): THREE.Shape {
  const n = spine.length;
  const left: Pt[] = [];
  const right: Pt[] = [];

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

    // Miter compensation clamped so sharp corners stay crisp without spikes
    let miterScale = 1.0;
    if (i > 0 && i < n - 1) {
      const dx = spine[i + 1].x - spine[i].x;
      const dy = spine[i + 1].y - spine[i].y;
      const len = Math.hypot(dx, dy) || 1;
      const segNx = -dy / len;
      const segNy = dx / len;
      const dot = nx * segNx + ny * segNy;
      if (dot > 0.45) {
        miterScale = Math.min(1.45, 1.0 / dot);
      }
    }

    const off = halfW * miterScale;
    left.push({ x: spine[i].x + nx * off, y: spine[i].y + ny * off });
    right.push({ x: spine[i].x - nx * off, y: spine[i].y - ny * off });
  }

  return shapeFromPts([...left, ...right.reverse()]);
}

function stadiumContour(x0: number, y0: number, x1: number, y1: number, rx: number, ry: number, segs = 10): Pt[] {
  const pts: Pt[] = [];
  // Bottom-right arc
  pts.push(...sampleArc(x1 - rx, y0 + ry, rx, ry, -Math.PI * 0.5, 0, segs));
  // Top-right arc
  pts.push(...sampleArc(x1 - rx, y1 - ry, rx, ry, 0, Math.PI * 0.5, segs));
  // Top-left arc
  pts.push(...sampleArc(x0 + rx, y1 - ry, rx, ry, Math.PI * 0.5, Math.PI, segs));
  // Bottom-left arc
  pts.push(...sampleArc(x0 + rx, y0 + ry, rx, ry, Math.PI, Math.PI * 1.5, segs));
  return pts;
}

function buildDContour(w: number, h: number, s: number): THREE.Shape {
  const r = Math.min(w * 0.52, h * 0.5);
  const outer: Pt[] = [
    { x: 0, y: 0 },
    ...sampleArc(w - r, r, r, r, -Math.PI * 0.5, 0, 10),
    ...sampleArc(w - r, h - r, r, r, 0, Math.PI * 0.5, 10),
    { x: 0, y: h },
  ];
  const ir = Math.max(0.05, r - s);
  const inner: Pt[] = [
    { x: s, y: s },
    ...sampleArc(w - s - ir, s + ir, ir, ir, -Math.PI * 0.5, 0, 10),
    ...sampleArc(w - s - ir, h - s - ir, ir, ir, 0, Math.PI * 0.5, 10),
    { x: s, y: h - s },
  ];
  return shapeFromPts(outer, [inner]);
}

function buildOvalRing(w: number, h: number, s: number): THREE.Shape {
  const rx = w * 0.5;
  const ry = Math.min(h * 0.36, rx);
  const outer = stadiumContour(0, 0, w, h, rx, ry, 10);
  const irx = Math.max(0.05, rx - s);
  const iry = Math.max(0.05, ry - s);
  const inner = stadiumContour(s, s, w - s, h - s, irx, iry, 10);
  return shapeFromPts(outer, [inner]);
}

function buildLoopBowl(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  s: number,
): THREE.Shape {
  const h = y1 - y0;
  const w = x1 - x0;
  const r = Math.min(h * 0.5, w * 0.55);
  const outer: Pt[] = [
    { x: x0, y: y0 },
    ...sampleArc(x1 - r, y0 + r, r, r, -Math.PI * 0.5, 0, 9),
    ...sampleArc(x1 - r, y1 - r, r, r, 0, Math.PI * 0.5, 9),
    { x: x0, y: y1 },
  ];
  const ir = Math.max(0.04, r - s);
  const inner: Pt[] = [
    { x: x0 + s, y: y0 + s },
    ...sampleArc(x1 - s - ir, y0 + s + ir, ir, ir, -Math.PI * 0.5, 0, 9),
    ...sampleArc(x1 - s - ir, y1 - s - ir, ir, ir, 0, Math.PI * 0.5, 9),
    { x: x0 + s, y: y1 - s },
  ];
  return shapeFromPts(outer, [inner]);
}

function buildS(): THREE.Shape[] {
  const w = 0.68;
  const rx = (w - STROKE) * 0.5;
  // Exact C1 tangent inflection at y = 0.5 so upper and lower curves meet seamlessly
  const ry = (0.5 - HALF_S) * 0.5;
  const cx = w * 0.5;
  const topCy = 0.5 + ry;
  const botCy = 0.5 - ry;

  const upper = sampleArc(cx, topCy, rx, ry, 0.34, Math.PI * 1.5, 16);
  const lower = sampleArc(cx, botCy, rx, ry, Math.PI * 0.5, -Math.PI * 0.88, 16);
  return [ribbonShape([...upper, ...lower.slice(1)])];
}

function buildC(): THREE.Shape[] {
  const w = 0.7;
  const cx = w * 0.52;
  const rx = w * 0.52 - HALF_S;
  const ry = 0.5 - HALF_S;
  const pts = sampleArc(cx, 0.5, rx, ry, 0.45, Math.PI * 2 - 0.45, 22);
  return [ribbonShape(pts)];
}

function buildG(): THREE.Shape[] {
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
    rectShape(rightX - HALF_S, 0.14, STROKE, midY - 0.14),
  ];
}

function buildU(): THREE.Shape[] {
  const w = 0.72;
  const rx = (w - STROKE) * 0.5;
  const cx = w * 0.5;
  const cy = rx + HALF_S;
  const pts: Pt[] = [
    { x: HALF_S, y: 1.0 },
    ...sampleArc(cx, cy, rx, rx, Math.PI, Math.PI * 2, 16),
    { x: w - HALF_S, y: 1.0 },
  ];
  return [ribbonShape(pts)];
}

function buildJ(): THREE.Shape[] {
  const w = 0.58;
  const rx = (w - STROKE) * 0.5;
  const cx = w * 0.5;
  const cy = rx + HALF_S;
  const pts: Pt[] = [
    { x: w - HALF_S, y: 1.0 },
    ...sampleArc(cx, cy, rx, rx, 0, -Math.PI * 0.92, 14),
  ];
  return [ribbonShape(pts)];
}

function build2(): THREE.Shape[] {
  const w = 0.68;
  const cx = w * 0.5;
  const rx = (w - STROKE) * 0.5;
  const ry = 0.22;
  const cy = 1.0 - HALF_S - ry;
  const arc = sampleArc(cx, cy, rx, ry, Math.PI * 0.96, -0.32, 16);
  const diag = [
    ...arc,
    { x: HALF_S + 0.02, y: HALF_S + 0.02 },
  ];
  return [
    ribbonShape(diag),
    rectShape(0, 0, w, STROKE),
  ];
}

function build3(): THREE.Shape[] {
  const w = 0.68;
  const cx = w * 0.48;
  const rxTop = w * 0.5 - HALF_S;
  const rxBot = w * 0.52 - HALF_S;
  const ryTop = 0.21;
  const ryBot = 0.23;
  const topCy = 1.0 - HALF_S - ryTop;
  const botCy = HALF_S + ryBot;
  const upper = sampleArc(cx, topCy, rxTop, ryTop, Math.PI * 0.88, -Math.PI * 0.5, 14);
  const lower = sampleArc(cx, botCy, rxBot, ryBot, Math.PI * 0.5, -Math.PI * 0.92, 14);
  return [ribbonShape(upper), ribbonShape(lower)];
}

function build5(): THREE.Shape[] {
  const w = 0.68;
  const cx = w * 0.48;
  const rx = w * 0.52 - HALF_S;
  const ry = 0.25;
  const cy = HALF_S + ry;
  const arc = sampleArc(cx, cy, rx, ry, Math.PI * 0.72, -Math.PI * 0.92, 16);
  return [
    rectShape(0.04, 1.0 - STROKE, w - 0.08, STROKE),
    rectShape(0.04, 0.52, STROKE, 0.48),
    ribbonShape([{ x: 0.04 + HALF_S, y: 0.56 }, ...arc]),
  ];
}

function build6(): THREE.Shape[] {
  const w = 0.68;
  const bowlH = 0.58;
  const bowl = buildOvalRing(w, bowlH, STROKE * 0.92);
  const spine: Pt[] = [
    { x: HALF_S, y: bowlH * 0.5 },
    ...sampleArc(w * 0.52, 0.64, w * 0.52 - HALF_S, 0.36 - HALF_S, Math.PI, 0.28, 14),
  ];
  return [bowl, ribbonShape(spine)];
}

function build8(): THREE.Shape[] {
  const w = 0.68;
  const topBowl = buildOvalRing(w - 0.04, 0.53, STROKE * 0.9);
  // Shift top bowl cleanly up to y = 0.47 and center X by +0.02
  const shiftShape = (shape: THREE.Shape, dx: number, dy: number): THREE.Shape => {
    const outer = shape.getPoints(1).map((p) => ({ x: p.x + dx, y: p.y + dy }));
    const holes = shape.holes.map((h) => h.getPoints(1).map((p) => ({ x: p.x + dx, y: p.y + dy })));
    return shapeFromPts(outer, holes);
  };
  const botBowl = buildOvalRing(w, 0.56, STROKE * 0.92);
  return [botBowl, shiftShape(topBowl, 0.02, 0.47)];
}

function build9(): THREE.Shape[] {
  const w = 0.68;
  const bowlH = 0.58;
  const rawBowl = buildOvalRing(w, bowlH, STROKE * 0.92);
  const outer = rawBowl.getPoints(1).map((p) => ({ x: p.x, y: p.y + (1.0 - bowlH) }));
  const holes = rawBowl.holes.map((h) => h.getPoints(1).map((p) => ({ x: p.x, y: p.y + (1.0 - bowlH) })));
  const topBowl = shapeFromPts(outer, holes);
  const spine: Pt[] = [
    { x: w - HALF_S, y: 1.0 - bowlH * 0.5 },
    ...sampleArc(w * 0.48, 0.36, w * 0.52 - HALF_S, 0.36 - HALF_S, 0, -Math.PI + 0.28, 14),
  ];
  return [topBowl, ribbonShape(spine)];
}

const GLYPHS: Record<string, GlyphDef> = {
  ' ': { width: 0.36, build: () => [] },
  '-': { width: 0.48, build: () => [rectShape(0.04, 0.5 - HALF_S, 0.4, STROKE)] },
  '/': {
    width: 0.52,
    build: () => [
      shapeFromPts([
        { x: 0.0, y: 0.0 },
        { x: 0.16, y: 0.0 },
        { x: 0.52, y: 1.0 },
        { x: 0.36, y: 1.0 },
      ]),
    ],
  },
  A: {
    width: 0.76,
    build: () => [
      shapeFromPts(
        [
          { x: 0.0, y: 0.0 },
          { x: 0.18, y: 0.0 },
          { x: 0.25, y: 0.22 },
          { x: 0.51, y: 0.22 },
          { x: 0.58, y: 0.0 },
          { x: 0.76, y: 0.0 },
          { x: 0.47, y: 1.0 },
          { x: 0.29, y: 1.0 },
        ],
        [
          [
            { x: 0.3, y: 0.38 },
            { x: 0.46, y: 0.38 },
            { x: 0.38, y: 0.74 },
          ],
        ],
      ),
    ],
  },
  B: {
    width: 0.7,
    build: () => [
      buildLoopBowl(0, 0, 0.7, 0.55, STROKE * 0.9),
      buildLoopBowl(0, 0.44, 0.66, 1.0, STROKE * 0.9),
    ],
  },
  C: { width: 0.7, build: buildC },
  D: { width: 0.72, build: () => [buildDContour(0.72, 1.0, STROKE)] },
  E: {
    width: 0.64,
    build: () => [
      rectShape(0, 0, STROKE, 1.0),
      rectShape(0, 1.0 - STROKE, 0.64, STROKE),
      rectShape(0, 0.5 - HALF_S, 0.54, STROKE),
      rectShape(0, 0, 0.64, STROKE),
    ],
  },
  F: {
    width: 0.62,
    build: () => [
      rectShape(0, 0, STROKE, 1.0),
      rectShape(0, 1.0 - STROKE, 0.62, STROKE),
      rectShape(0, 0.5 - HALF_S, 0.52, STROKE),
    ],
  },
  G: { width: 0.74, build: buildG },
  H: {
    width: 0.72,
    build: () => [
      rectShape(0, 0, STROKE, 1.0),
      rectShape(0.72 - STROKE, 0, STROKE, 1.0),
      rectShape(0, 0.5 - HALF_S, 0.72, STROKE),
    ],
  },
  I: { width: 0.24, build: () => [rectShape(0.03, 0, STROKE, 1.0)] },
  J: { width: 0.58, build: buildJ },
  K: {
    width: 0.7,
    build: () => [
      rectShape(0, 0, STROKE, 1.0),
      shapeFromPts([
        { x: STROKE * 0.75, y: 0.44 },
        { x: 0.5, y: 1.0 },
        { x: 0.7, y: 1.0 },
        { x: STROKE * 0.95, y: 0.36 },
      ]),
      shapeFromPts([
        { x: 0.22, y: 0.54 },
        { x: 0.36, y: 0.64 },
        { x: 0.7, y: 0.0 },
        { x: 0.5, y: 0.0 },
      ]),
    ],
  },
  L: {
    width: 0.6,
    build: () => [
      rectShape(0, 0, STROKE, 1.0),
      rectShape(0, 0, 0.6, STROKE),
    ],
  },
  M: {
    width: 0.86,
    build: () => [
      rectShape(0, 0, STROKE, 1.0),
      rectShape(0.86 - STROKE, 0, STROKE, 1.0),
      shapeFromPts([
        { x: 0.0, y: 1.0 },
        { x: 0.18, y: 1.0 },
        { x: 0.43, y: 0.34 },
        { x: 0.68, y: 1.0 },
        { x: 0.86, y: 1.0 },
        { x: 0.51, y: 0.16 },
        { x: 0.35, y: 0.16 },
      ]),
    ],
  },
  N: {
    width: 0.74,
    build: () => [
      rectShape(0, 0, STROKE, 1.0),
      rectShape(0.74 - STROKE, 0, STROKE, 1.0),
      shapeFromPts([
        { x: 0.0, y: 1.0 },
        { x: 0.19, y: 1.0 },
        { x: 0.74, y: 0.0 },
        { x: 0.55, y: 0.0 },
      ]),
    ],
  },
  O: { width: 0.76, build: () => [buildOvalRing(0.76, 1.0, STROKE)] },
  P: {
    width: 0.68,
    build: () => [
      rectShape(0, 0, STROKE, 1.0),
      buildLoopBowl(0, 0.42, 0.68, 1.0, STROKE * 0.92),
    ],
  },
  Q: {
    width: 0.78,
    build: () => [
      buildOvalRing(0.76, 1.0, STROKE),
      shapeFromPts([
        { x: 0.46, y: 0.24 },
        { x: 0.58, y: 0.32 },
        { x: 0.8, y: -0.04 },
        { x: 0.66, y: -0.04 },
      ]),
    ],
  },
  R: {
    width: 0.7,
    build: () => [
      rectShape(0, 0, STROKE, 1.0),
      buildLoopBowl(0, 0.43, 0.68, 1.0, STROKE * 0.92),
      shapeFromPts([
        { x: 0.34, y: 0.48 },
        { x: 0.51, y: 0.48 },
        { x: 0.72, y: 0.0 },
        { x: 0.53, y: 0.0 },
      ]),
    ],
  },
  S: { width: 0.68, build: buildS },
  T: {
    width: 0.68,
    build: () => [
      rectShape(0, 1.0 - STROKE, 0.68, STROKE),
      rectShape(0.34 - HALF_S, 0, STROKE, 1.0),
    ],
  },
  U: { width: 0.72, build: buildU },
  V: {
    width: 0.74,
    build: () => [
      shapeFromPts([
        { x: 0.0, y: 1.0 },
        { x: 0.19, y: 1.0 },
        { x: 0.37, y: 0.26 },
        { x: 0.55, y: 1.0 },
        { x: 0.74, y: 1.0 },
        { x: 0.46, y: 0.0 },
        { x: 0.28, y: 0.0 },
      ]),
    ],
  },
  W: {
    width: 0.96,
    build: () => [
      shapeFromPts([
        { x: 0.0, y: 1.0 },
        { x: 0.17, y: 1.0 },
        { x: 0.28, y: 0.3 },
        { x: 0.41, y: 1.0 },
        { x: 0.55, y: 1.0 },
        { x: 0.68, y: 0.3 },
        { x: 0.79, y: 1.0 },
        { x: 0.96, y: 1.0 },
        { x: 0.77, y: 0.0 },
        { x: 0.6, y: 0.0 },
        { x: 0.48, y: 0.64 },
        { x: 0.36, y: 0.0 },
        { x: 0.19, y: 0.0 },
      ]),
    ],
  },
  X: {
    width: 0.72,
    build: () => [
      shapeFromPts([
        { x: 0.0, y: 1.0 },
        { x: 0.2, y: 1.0 },
        { x: 0.72, y: 0.0 },
        { x: 0.52, y: 0.0 },
      ]),
      shapeFromPts([
        { x: 0.52, y: 1.0 },
        { x: 0.72, y: 1.0 },
        { x: 0.2, y: 0.0 },
        { x: 0.0, y: 0.0 },
      ]),
    ],
  },
  Y: {
    width: 0.72,
    build: () => [
      rectShape(0.36 - HALF_S, 0, STROKE, 0.52),
      shapeFromPts([
        { x: 0.0, y: 1.0 },
        { x: 0.2, y: 1.0 },
        { x: 0.36, y: 0.56 },
        { x: 0.52, y: 1.0 },
        { x: 0.72, y: 1.0 },
        { x: 0.44, y: 0.42 },
        { x: 0.28, y: 0.42 },
      ]),
    ],
  },
  Z: {
    width: 0.66,
    build: () => [
      rectShape(0, 1.0 - STROKE, 0.66, STROKE),
      rectShape(0, 0, 0.66, STROKE),
      shapeFromPts([
        { x: 0.46, y: 1.0 - STROKE * 0.2 },
        { x: 0.66, y: 1.0 - STROKE * 0.2 },
        { x: 0.2, y: STROKE * 0.2 },
        { x: 0.0, y: STROKE * 0.2 },
      ]),
    ],
  },
  '0': { width: 0.66, build: () => [buildOvalRing(0.66, 1.0, STROKE)] },
  '1': {
    width: 0.44,
    build: () => [
      rectShape(0.22, 0, STROKE, 1.0),
      shapeFromPts([
        { x: 0.04, y: 0.74 },
        { x: 0.24, y: 1.0 },
        { x: 0.34, y: 1.0 },
        { x: 0.14, y: 0.66 },
      ]),
    ],
  },
  '2': { width: 0.68, build: build2 },
  '3': { width: 0.68, build: build3 },
  '4': {
    width: 0.72,
    build: () => [
      rectShape(0.44, 0, STROKE, 1.0),
      rectShape(0.0, 0.26, 0.72, STROKE),
      shapeFromPts([
        { x: 0.0, y: 0.26 },
        { x: 0.18, y: 0.26 },
        { x: 0.56, y: 1.0 },
        { x: 0.4, y: 1.0 },
      ]),
    ],
  },
  '5': { width: 0.68, build: build5 },
  '6': { width: 0.68, build: build6 },
  '7': {
    width: 0.66,
    build: () => [
      rectShape(0, 1.0 - STROKE, 0.66, STROKE),
      shapeFromPts([
        { x: 0.46, y: 1.0 - STROKE * 0.2 },
        { x: 0.66, y: 1.0 - STROKE * 0.2 },
        { x: 0.3, y: 0.0 },
        { x: 0.11, y: 0.0 },
      ]),
    ],
  },
  '8': { width: 0.68, build: build8 },
  '9': { width: 0.68, build: build9 },
};

/**
 * Builds centered, true 3D extruded sans-serif BufferGeometry for the given label.
 * Uses getPoints(1) because all glyph contours are pre-sampled LineCurve polygons,
 * eliminating ~18x redundant collinear vertex subdivision while preserving exact visual fidelity.
 */
export function build3DSansSerifTextGeometry(
  label: string,
  letterHeight = 1.65,
  depth = 0.26,
  options?: HologramGeometryOptions,
): THREE.ExtrudeGeometry {
  const lh = options?.letterHeight ?? letterHeight;
  const d = options?.depth ?? depth;
  const bevelSegments = options?.bevelSegments ?? 2;
  const upper = label.toUpperCase();
  const tracking = 0.13;
  const shapes: THREE.Shape[] = [];
  let cursorX = 0;

  for (let i = 0; i < upper.length; i++) {
    const ch = upper[i];
    const def = GLYPHS[ch] ?? GLYPHS[' '];
    const glyphShapes = def.build();
    for (const s of glyphShapes) {
      const outer = s.getPoints(1).map((p) => ({
        x: (p.x + cursorX) * lh,
        y: p.y * lh,
      }));
      const holes = s.holes.map((h) =>
        h.getPoints(1).map((p) => ({
          x: (p.x + cursorX) * lh,
          y: p.y * lh,
        })),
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
    curveSegments: 1,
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

export function createHologramMaterials(cyanHex = HOLOGRAM_CYAN_HEX): HologramSharedMaterials {
  const holoFaceMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(cyanHex) },
      uOpacity: { value: 0.0 },
      uTime: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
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
    `,
    fragmentShader: /* glsl */ `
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
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    fog: false,
  });

  // Crisp HDR-tinted cyan outline for selective bloom clarity without blurring the sans-serif letterforms
  const holoEdgeMat = new THREE.LineBasicMaterial({
    color: new THREE.Color(0.0, 1.32, 1.48),
    transparent: true,
    depthWrite: false,
    opacity: 0.0,
    fog: false,
  });

  const ringPrimaryMat = new THREE.MeshBasicMaterial({
    color: cyanHex,
    transparent: true,
    depthWrite: false,
    opacity: 0.0,
    fog: false,
  });

  const ringSecondaryMat = new THREE.MeshBasicMaterial({
    color: 0x62f8ff,
    transparent: true,
    depthWrite: false,
    opacity: 0.0,
    fog: false,
  });

  return { holoFaceMat, holoEdgeMat, ringPrimaryMat, ringSecondaryMat };
}

interface CachedLabelSet {
  textGeo: THREE.ExtrudeGeometry;
  edgesGeo: THREE.EdgesGeometry;
  width: number;
}

/**
 * Cyan horizontally spinning 3D sans-serif Sector/Level hologram.
 * - Mirrored back-to-back with camera-facing hemisphere swapping so text NEVER reads backwards while spinning 360°.
 * - Appears at full visibility for 2.5 seconds, then smoothly fades out over 0.5 seconds (3.0s total).
 */
export class SectorHologram {
  public readonly root = new THREE.Group();
  private readonly spinGroup = new THREE.Group();
  private readonly frontGroup = new THREE.Group();
  private readonly backGroup = new THREE.Group();
  private readonly ringGroup = new THREE.Group();

  private readonly holoFaceMat: THREE.ShaderMaterial;
  private readonly holoEdgeMat: THREE.LineBasicMaterial;
  private readonly ringPrimaryMat: THREE.MeshBasicMaterial;
  private readonly ringSecondaryMat: THREE.MeshBasicMaterial;

  private readonly topRing: THREE.Mesh;
  private readonly bottomRing: THREE.Mesh;
  private readonly outerHalo: THREE.Mesh;

  private frontMesh: THREE.Mesh | null = null;
  private frontEdges: THREE.LineSegments | null = null;
  private backMesh: THREE.Mesh | null = null;
  private backEdges: THREE.LineSegments | null = null;

  private readonly cache = new Map<string, CachedLabelSet>();
  private currentLabel = '';
  private currentWidth = 11.0;
  private currentOuterRingRadius = 6.83;
  private viewportAspect = 16 / 9;
  private targetCamDist = HOLOGRAM_CAMERA_Z_DIST;
  private elapsed = 0;
  private active = false;
  private baseScale = 1.0;

  // Horizontal spin rate slowed by 3% from the previous 1-rev / 3.0s rate
  private readonly spinSpeed = ((Math.PI * 2) / HOLOGRAM_TOTAL_SECONDS) * HOLOGRAM_SPIN_RATE_SCALE;

  // Scratch vectors (zero GC allocations inside render loop)
  private readonly scratchForward = new THREE.Vector3();
  private readonly scratchWorldPos = new THREE.Vector3();
  private readonly scratchToCam = new THREE.Vector3();
  private readonly scratchCamForward = new THREE.Vector3();
  private readonly scratchCamUp = new THREE.Vector3();
  private readonly scratchWorldQuat = new THREE.Quaternion();

  constructor() {
    this.holoFaceMat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(HOLOGRAM_CYAN_HEX) },
        uOpacity: { value: 0.0 },
        uTime: { value: 0.0 },
      },
      vertexShader: /* glsl */ `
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
      `,
      fragmentShader: /* glsl */ `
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
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
      fog: false,
    });

    // Crisp HDR-tinted cyan outline for selective bloom clarity without blurring the sans-serif letterforms
    this.holoEdgeMat = new THREE.LineBasicMaterial({
      color: new THREE.Color(0.0, 1.32, 1.48),
      transparent: true,
      depthWrite: false,
      opacity: 0.0,
      fog: false,
    });

    this.ringPrimaryMat = new THREE.MeshBasicMaterial({
      color: HOLOGRAM_CYAN_HEX,
      transparent: true,
      depthWrite: false,
      opacity: 0.0,
      fog: false,
    });

    this.ringSecondaryMat = new THREE.MeshBasicMaterial({
      color: 0x62f8ff,
      transparent: true,
      depthWrite: false,
      opacity: 0.0,
      fog: false,
    });

    // Subtle horizontal holographic projector rings framing the 3D text above & below
    const bandGeo = new THREE.TorusGeometry(6.4, 0.045, 6, 48);
    this.topRing = new THREE.Mesh(bandGeo, this.ringPrimaryMat);
    this.topRing.rotation.x = Math.PI * 0.5;
    this.topRing.position.y = 1.42;

    this.bottomRing = new THREE.Mesh(bandGeo, this.ringPrimaryMat);
    this.bottomRing.rotation.x = Math.PI * 0.5;
    this.bottomRing.position.y = -1.42;

    const haloGeo = new THREE.TorusGeometry(7.1, 0.028, 6, 48);
    this.outerHalo = new THREE.Mesh(haloGeo, this.ringSecondaryMat);
    this.outerHalo.rotation.x = Math.PI * 0.5;
    this.outerHalo.position.y = 0;

    this.ringGroup.add(this.topRing, this.bottomRing, this.outerHalo);

    // Back group is rotated 180° around Y so when the hologram spins past ±90°,
    // the reverse face reads forward left-to-right (never backwards!)
    this.frontGroup.rotation.y = 0;
    this.backGroup.rotation.y = Math.PI;
    this.backGroup.visible = false;

    this.spinGroup.add(this.frontGroup, this.backGroup, this.ringGroup);
    this.root.add(this.spinGroup);

    // Positioned dynamically right in front of the camera FOV on Z in update(); initial fallback near camera
    this.root.position.set(0, 2.3, 10.2);
    this.root.visible = false;
  }

  public setViewportFit(aspect: number, deviceType: DeviceType): void {
    this.viewportAspect = aspect > 0 ? aspect : 16 / 9;
    // Keep the hologram close to the camera FOV on Z across all devices;
    // spinning edges sweep cleanly through the player (~5.8-6.6m ahead of camera) without clipping near plane
    if (deviceType === 'vr') {
      this.targetCamDist = 4.2;
    } else if (deviceType === 'ar') {
      this.targetCamDist = 4.0;
    } else if (deviceType === 'mobile') {
      this.targetCamDist = 4.0;
    } else {
      this.targetCamDist = HOLOGRAM_CAMERA_Z_DIST;
    }
  }

  private getOrCreateLabelSet(label: string): CachedLabelSet {
    const key = label.trim().toUpperCase();
    const existing = this.cache.get(key);
    if (existing) return existing;

    const textGeo = build3DSansSerifTextGeometry(key, 1.65, 0.28);
    const edgesGeo = new THREE.EdgesGeometry(textGeo, 24);
    textGeo.computeBoundingBox();
    const width = textGeo.boundingBox
      ? textGeo.boundingBox.max.x - textGeo.boundingBox.min.x
      : 10;

    const entry: CachedLabelSet = { textGeo, edgesGeo, width };
    this.cache.set(key, entry);
    return entry;
  }

  private setLabel(label: string): void {
    const key = label.trim().toUpperCase();
    if (key === this.currentLabel && this.frontMesh && this.backMesh) return;
    this.currentLabel = key;

    const entry = this.getOrCreateLabelSet(key);

    if (this.frontMesh) this.frontGroup.remove(this.frontMesh);
    if (this.frontEdges) this.frontGroup.remove(this.frontEdges);
    if (this.backMesh) this.backGroup.remove(this.backMesh);
    if (this.backEdges) this.backGroup.remove(this.backEdges);

    this.frontMesh = new THREE.Mesh(entry.textGeo, this.holoFaceMat);
    this.frontEdges = new THREE.LineSegments(entry.edgesGeo, this.holoEdgeMat);
    this.frontGroup.add(this.frontMesh, this.frontEdges);

    this.backMesh = new THREE.Mesh(entry.textGeo, this.holoFaceMat);
    this.backEdges = new THREE.LineSegments(entry.edgesGeo, this.holoEdgeMat);
    this.backGroup.add(this.backMesh, this.backEdges);

    // Resize rings proportionally to label width so any sector/overdrive text frames cleanly
    const targetRadius = Math.max(4.8, entry.width * 0.56);
    const ringScale = targetRadius / 6.4;
    this.currentWidth = entry.width;
    this.currentOuterRingRadius = 7.1 * ringScale;
    this.topRing.scale.setScalar(ringScale);
    this.bottomRing.scale.setScalar(ringScale);
    this.outerHalo.scale.setScalar(ringScale);
  }

  public trigger(label: string): void {
    this.setLabel(label);
    this.elapsed = 0;
    this.active = true;
    this.spinGroup.rotation.set(0, 0, 0);
    this.frontGroup.visible = true;
    this.backGroup.visible = false;
    this.applyOpacity(1.0);
    this.root.visible = true;
  }

  public hide(): void {
    this.active = false;
    this.elapsed = HOLOGRAM_TOTAL_SECONDS;
    this.root.visible = false;
    this.applyOpacity(0.0);
  }

  public getRemainingSeconds(): number {
    if (!this.active) return 0;
    return Math.max(0, HOLOGRAM_TOTAL_SECONDS - this.elapsed);
  }

  private applyOpacity(alpha: number): void {
    const a = THREE.MathUtils.clamp(alpha, 0, 1);
    this.holoFaceMat.uniforms.uOpacity.value = a;
    this.holoEdgeMat.opacity = a * 0.92;
    this.ringPrimaryMat.opacity = a * 0.42;
    this.ringSecondaryMat.opacity = a * 0.24;
  }

  public update(dt: number, camera: THREE.Camera, suppressed: boolean): void {
    if (!this.active) {
      this.root.visible = false;
      return;
    }

    this.elapsed += dt;
    if (this.elapsed >= HOLOGRAM_TOTAL_SECONDS) {
      this.hide();
      return;
    }

    if (suppressed) {
      this.root.visible = false;
      return;
    }

    this.root.visible = true;

    // Continuous horizontal spin around Y axis (3% slower than baseline)
    this.spinGroup.rotation.y += this.spinSpeed * dt;
    this.outerHalo.rotation.z -= dt * 0.9 * HOLOGRAM_SPIN_RATE_SCALE;
    this.holoFaceMat.uniforms.uTime.value = this.elapsed;

    // Subtle vertical hover drift
    this.spinGroup.position.y = Math.sin(this.elapsed * 2.8) * 0.14;

    // Place hologram right up close to the camera FOV on Z as large as readable without clipping
    // viewport edges or the near plane; the spinning geometry passes cleanly through the player
    const perspCam = camera as THREE.PerspectiveCamera;
    const fovDeg = typeof perspCam.fov === 'number' ? perspCam.fov : 54;
    const aspect =
      typeof perspCam.aspect === 'number' && perspCam.aspect > 0
        ? perspCam.aspect
        : this.viewportAspect;
    const near = typeof perspCam.near === 'number' ? perspCam.near : 0.4;

    const dist = this.targetCamDist;
    const tanHalfV = Math.tan(THREE.MathUtils.degToRad(fovDeg * 0.5));
    const tanHalfH = tanHalfV * aspect;

    // Exact peak horizontal perspective projection for a spinning half-width r at distance dist
    // is r / sqrt(dist^2 - r^2); target 90% of viewport width so every letter stays 100% readable
    const kHoriz = 0.9 * tanHalfH;
    const rMaxHoriz = dist * (kHoriz / Math.sqrt(1 + kHoriz * kHoriz));

    // Keep outermost halo ring strictly in front of camera.near + 0.45m clearance during 360° spin
    const halfTextW = Math.max(0.5, this.currentWidth * 0.5);
    const ringRatio = Math.max(1.0, this.currentOuterRingRadius / halfTextW);
    const rMaxNear = Math.max(0.4, (dist - (near + 0.45)) / ringRatio);

    // Prevent short labels from overflowing vertically on wide screens
    const halfTextH = 0.825;
    const rMaxVert = halfTextW * ((0.36 * dist * tanHalfV) / halfTextH);

    const fittedHalfW = Math.min(rMaxHoriz, rMaxNear, rMaxVert);
    this.baseScale = fittedHalfW / halfTextW;

    camera.getWorldDirection(this.scratchCamForward);
    this.scratchCamUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
    const verticalOffset = dist * tanHalfV * 0.12;
    this.root.position
      .copy(camera.position)
      .addScaledVector(this.scratchCamForward, dist)
      .addScaledVector(this.scratchCamUp, verticalOffset);
    this.root.rotation.set(0, 0, 0);
    this.root.scale.setScalar(this.baseScale);
    this.root.updateMatrixWorld(true);

    // Mirror-safe hemisphere swap: choose front (0°) vs back (180°) based on camera direction
    // so the 3D sans-serif text NEVER reads backwards at any point during its horizontal spin
    this.spinGroup.getWorldQuaternion(this.scratchWorldQuat);
    this.scratchForward.set(0, 0, 1).applyQuaternion(this.scratchWorldQuat);
    this.spinGroup.getWorldPosition(this.scratchWorldPos);
    this.scratchToCam.subVectors(camera.position, this.scratchWorldPos);

    const facingFront = this.scratchForward.dot(this.scratchToCam) >= 0;
    this.frontGroup.visible = facingFront;
    this.backGroup.visible = !facingFront;

    // Full visibility for 2.5s, then linear fade-out over 0.5s
    const alpha =
      this.elapsed <= HOLOGRAM_HOLD_SECONDS
        ? 1.0
        : Math.max(0, 1.0 - (this.elapsed - HOLOGRAM_HOLD_SECONDS) / HOLOGRAM_FADE_SECONDS);

    this.applyOpacity(alpha);
  }

  public dispose(): void {
    for (const entry of this.cache.values()) {
      entry.textGeo.dispose();
      entry.edgesGeo.dispose();
    }
    this.cache.clear();
    this.holoFaceMat.dispose();
    this.holoEdgeMat.dispose();
    this.ringPrimaryMat.dispose();
    this.ringSecondaryMat.dispose();
    this.topRing.geometry.dispose();
    this.outerHalo.geometry.dispose();
  }
}
