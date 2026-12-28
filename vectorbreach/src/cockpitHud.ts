import * as THREE from 'three';

/**
 * Built-in 3D Diegetic Cockpit Display attached to the player camera:
 * - Glowing cyan Aegis Shield charge arc hugging the lower cockpit frame
 * - Subtle reactive corner Hull Integrity brackets (cyan -> amber -> pulsing magenta when critical)
 * - Directional magenta edge arcs pointing toward off-center threats
 */
export class DiegeticCockpitHud {
  readonly group = new THREE.Group();

  private readonly shieldSegments: THREE.Mesh[] = [];
  private readonly shieldSegMats: THREE.MeshBasicMaterial[] = [];
  private readonly cornerBracketMats: THREE.MeshBasicMaterial[] = [];
  private readonly threatArcMats: Record<'left' | 'right' | 'top' | 'bottom', THREE.MeshBasicMaterial>;
  private readonly threatArcTimers = { left: 0, right: 0, top: 0, bottom: 0 };

  private readonly colCyan = new THREE.Color(0x00f0ff);
  private readonly colAmber = new THREE.Color(0xffb703);
  private readonly colMagenta = new THREE.Color(0xff1e8a);
  private readonly tmpCol = new THREE.Color();

  constructor() {
    this.group.position.set(0, 0, -1.85);
    this.group.renderOrder = 920;

    // 1. Lower cockpit glowing cyan Aegis Shield charge arc (14 segmented curved ticks)
    const segCount = 14;
    const arcRadius = 0.78;
    const totalAngle = Math.PI * 0.44;
    const startAngle = -Math.PI * 0.5 - totalAngle * 0.5;
    const segArc = (totalAngle / segCount) * 0.78;

    for (let i = 0; i < segCount; i++) {
      const a0 = startAngle + (i / segCount) * totalAngle;
      const geo = new THREE.RingGeometry(arcRadius - 0.014, arcRadius + 0.014, 6, 1, a0, segArc);
      const mat = new THREE.MeshBasicMaterial({
        color: 0x00f0ff,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthTest: false,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(0, 0.14, 0);
      this.shieldSegments.push(mesh);
      this.shieldSegMats.push(mat);
      this.group.add(mesh);
    }

    // Subtle cockpit lower frame base rail behind the shield arc
    const frameRail = new THREE.Mesh(
      new THREE.RingGeometry(arcRadius - 0.022, arcRadius - 0.018, 32, 1, startAngle, totalAngle),
      new THREE.MeshBasicMaterial({
        color: 0x00a8cc,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
        depthTest: false,
        depthWrite: false,
      })
    );
    frameRail.position.set(0, 0.14, 0);
    this.group.add(frameRail);

    // 2. Reactive 4-corner Hull Integrity cockpit visor brackets
    const corners: [number, number][] = [
      [-1, 1],
      [1, 1],
      [-1, -1],
      [1, -1],
    ];
    for (const [sx, sy] of corners) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x00f0ff,
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthTest: false,
        depthWrite: false,
      });
      this.cornerBracketMats.push(mat);

      const bracket = new THREE.Group();
      const hBar = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.011), mat);
      hBar.position.set(-sx * 0.08, 0, 0);
      const vBar = new THREE.Mesh(new THREE.PlaneGeometry(0.011, 0.14), mat);
      vBar.position.set(0, -sy * 0.07, 0);
      bracket.add(hBar, vBar);
      bracket.position.set(sx * 1.48, sy * 0.78, 0);
      this.group.add(bracket);
    }

    // 3. Directional magenta edge arcs pointing toward off-center threats
    const makeThreatArc = (centerAngle: number, radius: number) => {
      const span = 0.52;
      const geo = new THREE.RingGeometry(radius - 0.018, radius + 0.018, 16, 1, centerAngle - span * 0.5, span);
      const mat = new THREE.MeshBasicMaterial({
        color: 0xff1e8a,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthTest: false,
        depthWrite: false,
      });
      const m = new THREE.Mesh(geo, mat);
      this.group.add(m);
      return mat;
    };

    this.threatArcMats = {
      right: makeThreatArc(0, 0.62),
      top: makeThreatArc(Math.PI * 0.5, 0.52),
      left: makeThreatArc(Math.PI, 0.62),
      bottom: makeThreatArc(-Math.PI * 0.5, 0.52),
    };
  }

  triggerDirectionalThreat(dir: 'left' | 'right' | 'top' | 'bottom', duration = 0.45): void {
    this.threatArcTimers[dir] = Math.max(this.threatArcTimers[dir], duration);
  }

  update(
    dt: number,
    elapsed: number,
    visible: boolean,
    aspect: number,
    hullFrac: number,
    shieldFrac: number,
    shieldActive: boolean,
    parryFlash: number
  ): void {
    this.group.visible = visible;
    if (!visible) return;

    // Adapt corner bracket horizontal span cleanly across 16:9, ultrawide 21:9, and portrait screens
    const clampedAspect = THREE.MathUtils.clamp(aspect, 0.58, 2.35);
    const scaleX = THREE.MathUtils.clamp(clampedAspect / 1.777, 0.45, 1.32);
    this.group.scale.set(scaleX, 1, 1);

    // Update glowing cyan Aegis Shield lower cockpit arc
    const activeSegs = Math.round(THREE.MathUtils.clamp(shieldFrac, 0, 1) * this.shieldSegments.length);
    for (let i = 0; i < this.shieldSegments.length; i++) {
      const filled = i < activeSegs;
      const mat = this.shieldSegMats[i];
      if (filled) {
        mat.color.setHex(parryFlash > 0.2 ? 0xffffff : shieldActive ? 0x66ffff : 0x00f0ff);
        mat.opacity = 0.52 + (shieldActive ? 0.34 : 0) + parryFlash * 0.35;
      } else {
        mat.color.setHex(0x1e3a5f);
        mat.opacity = 0.16;
      }
    }

    // Update reactive corner Hull Integrity brackets (pulse magenta when health is critical!)
    let bracketOp = 0.26;
    if (hullFrac <= 0.32) {
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 12.0);
      this.tmpCol.copy(this.colMagenta);
      bracketOp = 0.45 + pulse * 0.5;
    } else if (hullFrac <= 0.6) {
      this.tmpCol.copy(this.colAmber);
      bracketOp = 0.36;
    } else {
      this.tmpCol.copy(this.colCyan);
      bracketOp = 0.26;
    }
    for (const mat of this.cornerBracketMats) {
      mat.color.copy(this.tmpCol);
      mat.opacity = bracketOp;
    }

    // Decay directional magenta threat edge arcs
    for (const key of ['left', 'right', 'top', 'bottom'] as const) {
      if (this.threatArcTimers[key] > 0) {
        this.threatArcTimers[key] = Math.max(0, this.threatArcTimers[key] - dt);
        this.threatArcMats[key].opacity = Math.min(0.92, this.threatArcTimers[key] * 2.4);
      } else {
        this.threatArcMats[key].opacity = 0;
      }
    }
  }
}
