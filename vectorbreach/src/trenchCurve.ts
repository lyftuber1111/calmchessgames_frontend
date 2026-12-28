import * as THREE from 'three';

export interface CurveFrame {
  pos: THREE.Vector3;
  right: THREE.Vector3;
  up: THREE.Vector3;
  forward: THREE.Vector3;
}

export function createCurveFrame(): CurveFrame {
  return {
    pos: new THREE.Vector3(),
    right: new THREE.Vector3(1, 0, 0),
    up: new THREE.Vector3(0, 1, 0),
    forward: new THREE.Vector3(0, 0, -1),
  };
}

/**
 * Smooth, infinitely differentiable 3D spline for the endless Vector Breach trench.
 * Parameterized by longitudinal distance `s` (meters along -Z).
 * Produces gentle horizontal S-curves and subtle vertical undulations so the trench
 * visibly bends and flows ahead toward the distant wormhole while keeping sightlines clear.
 */
export class TrenchCurve {
  private readonly worldUp = new THREE.Vector3(0, 1, 0);

  // Scratch vectors for zero-allocation queries
  private readonly p0 = new THREE.Vector3();
  private readonly r0 = new THREE.Vector3();
  private readonly u0 = new THREE.Vector3();
  private readonly f0 = new THREE.Vector3();

  private readonly p1 = new THREE.Vector3();
  private readonly r1 = new THREE.Vector3();
  private readonly u1 = new THREE.Vector3();
  private readonly f1 = new THREE.Vector3();

  private readonly delta = new THREE.Vector3();
  private readonly basisMat = new THREE.Matrix4();

  // Horizontal S-curve X(s) and derivatives
  evalX(s: number): number {
    return 15.5 * Math.sin(0.019 * s) + 7.0 * Math.sin(0.037 * s + 1.15);
  }

  evalDX(s: number): number {
    return 15.5 * 0.019 * Math.cos(0.019 * s) + 7.0 * 0.037 * Math.cos(0.037 * s + 1.15);
  }

  evalDDX(s: number): number {
    return -15.5 * 0.019 * 0.019 * Math.sin(0.019 * s) - 7.0 * 0.037 * 0.037 * Math.sin(0.037 * s + 1.15);
  }

  // Subtle vertical undulation Y(s) and derivative
  evalY(s: number): number {
    return 6.0 * Math.sin(0.016 * s + 0.35) + 2.6 * Math.cos(0.032 * s + 0.85);
  }

  evalDY(s: number): number {
    return 6.0 * 0.016 * Math.cos(0.016 * s + 0.35) - 2.6 * 0.032 * Math.sin(0.032 * s + 0.85);
  }

  /**
   * Evaluates the global 3D position and roll-free orthonormal frame (right, up, forward) at arc parameter `s`.
   * Note: `forward` points down the trench toward increasing `s` (roughly -Z).
   */
  evalGlobalFrame(
    s: number,
    outPos: THREE.Vector3,
    outRight: THREE.Vector3,
    outUp: THREE.Vector3,
    outForward: THREE.Vector3
  ): void {
    outPos.set(this.evalX(s), this.evalY(s), -s);
    outForward.set(this.evalDX(s), this.evalDY(s), -1).normalize();
    outRight.crossVectors(outForward, this.worldUp).normalize();
    outUp.crossVectors(outRight, outForward).normalize();
  }

  /**
   * Converts a frame's basis (right, up, forward) into a quaternion whose local +X=right, +Y=up, -Z=forward.
   */
  frameToQuaternion(
    right: THREE.Vector3,
    up: THREE.Vector3,
    forward: THREE.Vector3,
    outQuat: THREE.Quaternion
  ): THREE.Quaternion {
    // Three.js camera/object convention: local -Z is forward, so local +Z is -forward
    this.basisMat.makeBasis(
      right,
      up,
      this.delta.copy(forward).negate()
    );
    return outQuat.setFromRotationMatrix(this.basisMat);
  }

  /**
   * Computes the transform that maps global trench coordinates into player-relative view space
   * anchored at `s0 = travelS` (where the player is at origin looking along -Z).
   */
  getWorldToViewTransform(
    travelS: number,
    outPos: THREE.Vector3,
    outQuat: THREE.Quaternion
  ): void {
    this.evalGlobalFrame(travelS, this.p0, this.r0, this.u0, this.f0);
    // Q_frame maps local -> global; inverse maps global -> player view
    this.frameToQuaternion(this.r0, this.u0, this.f0, outQuat).invert();
    outPos.copy(this.p0).negate().applyQuaternion(outQuat);
  }

  /**
   * Returns only the inverse heading quaternion at `travelS` (used to rotate the distant starfield dome).
   */
  getViewHeadingInverseQuat(travelS: number, outQuat: THREE.Quaternion): THREE.Quaternion {
    this.evalGlobalFrame(travelS, this.p0, this.r0, this.u0, this.f0);
    return this.frameToQuaternion(this.r0, this.u0, this.f0, outQuat).invert();
  }

  /**
   * Evaluates the curve frame at `distAhead` meters ahead of `travelS`, expressed in player-relative view space.
   * At `distAhead = 0`: pos=(0,0,0), right=(1,0,0), up=(0,1,0), forward=(0,0,-1).
   */
  evalViewFrame(travelS: number, distAhead: number, out: CurveFrame): CurveFrame {
    this.evalGlobalFrame(travelS, this.p0, this.r0, this.u0, this.f0);
    this.evalGlobalFrame(travelS + distAhead, this.p1, this.r1, this.u1, this.f1);

    this.delta.subVectors(this.p1, this.p0);
    out.pos.set(
      this.delta.dot(this.r0),
      this.delta.dot(this.u0),
      -this.delta.dot(this.f0)
    );

    out.right.set(
      this.r1.dot(this.r0),
      this.r1.dot(this.u0),
      -this.r1.dot(this.f0)
    ).normalize();

    out.up.set(
      this.u1.dot(this.r0),
      this.u1.dot(this.u0),
      -this.u1.dot(this.f0)
    ).normalize();

    out.forward.set(
      this.f1.dot(this.r0),
      this.f1.dot(this.u0),
      -this.f1.dot(this.f0)
    ).normalize();

    return out;
  }

  /**
   * Maps a curve-local coordinate `(distAhead, lx, ly)` directly into player-relative 3D view space.
   */
  curveToViewPos(
    travelS: number,
    distAhead: number,
    lx: number,
    ly: number,
    out: THREE.Vector3
  ): THREE.Vector3 {
    this.evalGlobalFrame(travelS, this.p0, this.r0, this.u0, this.f0);
    this.evalGlobalFrame(travelS + distAhead, this.p1, this.r1, this.u1, this.f1);

    this.delta
      .copy(this.p1)
      .addScaledVector(this.r1, lx)
      .addScaledVector(this.u1, ly)
      .sub(this.p0);

    return out.set(
      this.delta.dot(this.r0),
      this.delta.dot(this.u0),
      -this.delta.dot(this.f0)
    );
  }
}
