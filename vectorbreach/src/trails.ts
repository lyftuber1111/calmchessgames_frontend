import * as THREE from 'three';

export interface TrailEmitOptions {
  /** World-space segment start position */
  from: THREE.Vector3;
  /** World-space segment end position */
  to: THREE.Vector3;
  /** Approximate distance between emitted core particles along the segment */
  spacing: number;
  /** Primary neon core color (HDR multiplier applied in shader) */
  coreColor: THREE.Color;
  /** Secondary outer/fade neon color */
  tailColor: THREE.Color;
  /** Base particle lifetime in seconds */
  life: number;
  /** Initial world-space size of core particles */
  size: number;
  /** Random radial jitter radius around emission point */
  spread: number;
  /** Drift velocity magnitude away from trail axis */
  drift: number;
  /** Inherited backward exhaust velocity along segment direction */
  exhaustSpeed: number;
  /** Number of extra outer spark particles per core sample (0-2) */
  sparksPerSample?: number;
  /** Brightness boost for UnrealBloomPass (1.0 = normal, 1.8+ = strong neon bloom) */
  intensity?: number;
  /** Optional radial spiral offset for outer plasma sparks so head-on trails fan out visibly */
  swirlRadius?: number;
  /** Phase angle in radians for the helical swirl */
  swirlPhase?: number;
}

const DEFAULT_MAX_TRAIL_PARTICLES = 1400;

/**
 * High-performance pooled additive neon particle trail renderer.
 * Uses a single THREE.Points draw call with pre-allocated typed arrays and
 * custom GLSL soft-glow shader so torpedoes and missiles stand out vividly
 * against the dark zero-g trench without per-frame allocations.
 */
export class NeonTrailSystem {
  readonly points: THREE.Points;
  private readonly maxParticles: number;

  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.ShaderMaterial;

  // GPU attribute buffers
  private readonly positions: Float32Array;
  private readonly colors: Float32Array;
  private readonly sizes: Float32Array;
  private readonly alphas: Float32Array;

  // CPU simulation ring buffer
  private readonly velX: Float32Array;
  private readonly velY: Float32Array;
  private readonly velZ: Float32Array;
  private readonly age: Float32Array;
  private readonly maxLife: Float32Array;
  private readonly startSize: Float32Array;
  private readonly startR: Float32Array;
  private readonly startG: Float32Array;
  private readonly startB: Float32Array;
  private readonly endR: Float32Array;
  private readonly endG: Float32Array;
  private readonly endB: Float32Array;
  private readonly alive: Uint8Array;

  private writeCursor = 0;
  private _activeCount = 0;
  private readonly tempDir = new THREE.Vector3();

  private readonly posAttr: THREE.BufferAttribute;
  private readonly colAttr: THREE.BufferAttribute;
  private readonly sizeAttr: THREE.BufferAttribute;
  private readonly alphaAttr: THREE.BufferAttribute;

  constructor(maxParticles = DEFAULT_MAX_TRAIL_PARTICLES) {
    this.maxParticles = Math.max(128, Math.floor(maxParticles));
    const n = this.maxParticles;

    this.positions = new Float32Array(n * 3);
    this.colors = new Float32Array(n * 3);
    this.sizes = new Float32Array(n);
    this.alphas = new Float32Array(n);

    this.velX = new Float32Array(n);
    this.velY = new Float32Array(n);
    this.velZ = new Float32Array(n);
    this.age = new Float32Array(n);
    this.maxLife = new Float32Array(n);
    this.startSize = new Float32Array(n);
    this.startR = new Float32Array(n);
    this.startG = new Float32Array(n);
    this.startB = new Float32Array(n);
    this.endR = new Float32Array(n);
    this.endG = new Float32Array(n);
    this.endB = new Float32Array(n);
    this.alive = new Uint8Array(n);

    this.geometry = new THREE.BufferGeometry();

    this.posAttr = new THREE.BufferAttribute(this.positions, 3);
    this.colAttr = new THREE.BufferAttribute(this.colors, 3);
    this.sizeAttr = new THREE.BufferAttribute(this.sizes, 1);
    this.alphaAttr = new THREE.BufferAttribute(this.alphas, 1);

    this.posAttr.setUsage(THREE.DynamicDrawUsage);
    this.colAttr.setUsage(THREE.DynamicDrawUsage);
    this.sizeAttr.setUsage(THREE.DynamicDrawUsage);
    this.alphaAttr.setUsage(THREE.DynamicDrawUsage);

    this.geometry.setAttribute('position', this.posAttr);
    this.geometry.setAttribute('aColor', this.colAttr);
    this.geometry.setAttribute('aSize', this.sizeAttr);
    this.geometry.setAttribute('aAlpha', this.alphaAttr);

    this.material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
        uSizeScale: { value: 420.0 },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aAlpha;

        uniform float uPixelRatio;
        uniform float uSizeScale;

        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          vColor = aColor;
          vAlpha = aAlpha;

          if (aAlpha <= 0.002 || aSize <= 0.001) {
            gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
            gl_PointSize = 0.0;
            return;
          }

          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          float dist = max(1.2, -mvPosition.z);
          gl_PointSize = clamp(aSize * uPixelRatio * (uSizeScale / dist), 1.5, 96.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          if (vAlpha <= 0.002) discard;

          vec2 uv = gl_PointCoord - vec2(0.5);
          float r2 = dot(uv, uv);
          if (r2 > 0.25) discard;

          float r = sqrt(r2) * 2.0;
          // Hot neon core + smooth radial plasma halo
          float core = exp(-r * r * 7.5);
          float halo = pow(max(0.0, 1.0 - r), 2.1);
          float glow = halo * 0.72 + core * 0.95;

          // Slightly white-hot center fading into saturated neon outer halo
          vec3 col = mix(vColor, vColor * 1.35 + vec3(0.45), core * 0.55);
          float alpha = clamp(glow * vAlpha, 0.0, 1.0);

          gl_FragColor = vec4(col * alpha, alpha);
        }
      `,
    });

    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 10;
  }

  get activeCount(): number {
    return this._activeCount;
  }

  setPixelRatio(ratio: number): void {
    this.material.uniforms.uPixelRatio.value = Math.min(ratio, 2);
  }

  /**
   * Emits smoothly interpolated glowing neon particles along a motion segment.
   */
  emitSegment(opts: TrailEmitOptions): void {
    const dx = opts.to.x - opts.from.x;
    const dy = opts.to.y - opts.from.y;
    const dz = opts.to.z - opts.from.z;
    const dist = Math.hypot(dx, dy, dz);

    const spacing = Math.max(0.12, opts.spacing);
    const steps = Math.min(14, Math.max(1, Math.ceil(dist / spacing)));

    if (dist > 1e-4) {
      this.tempDir.set(dx / dist, dy / dist, dz / dist);
    } else {
      this.tempDir.set(0, 0, 1);
    }

    const intensity = opts.intensity ?? 1.55;
    const sparks = opts.sparksPerSample ?? 1;
    const swirlRadius = opts.swirlRadius ?? 0;
    const swirlPhase = opts.swirlPhase ?? 0;

    for (let s = 0; s < steps; s++) {
      const frac = (s + Math.random() * 0.65) / steps;
      const px = opts.from.x + dx * frac;
      const py = opts.from.y + dy * frac;
      const pz = opts.from.z + dz * frac;

      // Primary glowing core plasma orb
      this.spawnOne(
        px + (Math.random() - 0.5) * opts.spread,
        py + (Math.random() - 0.5) * opts.spread,
        pz + (Math.random() - 0.5) * opts.spread,
        -this.tempDir.x * opts.exhaustSpeed + (Math.random() - 0.5) * opts.drift,
        -this.tempDir.y * opts.exhaustSpeed + (Math.random() - 0.5) * opts.drift,
        -this.tempDir.z * opts.exhaustSpeed + (Math.random() - 0.5) * opts.drift,
        opts.life * (0.85 + Math.random() * 0.3),
        opts.size * (0.9 + Math.random() * 0.25),
        opts.coreColor.r * intensity,
        opts.coreColor.g * intensity,
        opts.coreColor.b * intensity,
        opts.tailColor.r * intensity * 0.92,
        opts.tailColor.g * intensity * 0.92,
        opts.tailColor.b * intensity * 0.92
      );

      // Outer synthwave neon sparks with helical plasma wake so head-on trails stand out vividly
      for (let k = 0; k < sparks; k++) {
        const sparkSpread = opts.spread * 2.1 + 0.08;
        const sparkDrift = opts.drift * 2.2 + 0.9;
        let ox = (Math.random() - 0.5) * sparkSpread;
        let oy = (Math.random() - 0.5) * sparkSpread;
        let ovx = (Math.random() - 0.5) * sparkDrift;
        let ovy = (Math.random() - 0.5) * sparkDrift;

        if (swirlRadius > 0.001) {
          const ang = swirlPhase + frac * 1.4 + k * Math.PI;
          const cx = Math.cos(ang);
          const cy = Math.sin(ang);
          ox += cx * swirlRadius;
          oy += cy * swirlRadius;
          // Gentle outward expansion so the glowing corkscrew fans out behind the hull
          ovx += cx * (opts.drift * 1.35);
          ovy += cy * (opts.drift * 1.35);
        }

        this.spawnOne(
          px + ox,
          py + oy,
          pz + (Math.random() - 0.5) * sparkSpread,
          -this.tempDir.x * opts.exhaustSpeed * 1.2 + ovx,
          -this.tempDir.y * opts.exhaustSpeed * 1.2 + ovy,
          -this.tempDir.z * opts.exhaustSpeed * 1.2 + (Math.random() - 0.5) * sparkDrift,
          opts.life * (0.65 + Math.random() * 0.42),
          opts.size * (0.52 + Math.random() * 0.32),
          opts.tailColor.r * intensity * 1.2,
          opts.tailColor.g * intensity * 1.2,
          opts.tailColor.b * intensity * 1.2,
          opts.tailColor.r * intensity * 0.65,
          opts.tailColor.g * intensity * 0.65,
          opts.tailColor.b * intensity * 0.65
        );
      }
    }
  }

  private spawnOne(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    life: number,
    size: number,
    sr: number,
    sg: number,
    sb: number,
    er: number,
    eg: number,
    eb: number
  ): void {
    const idx = this.writeCursor;
    this.writeCursor = (this.writeCursor + 1) % this.maxParticles;

    if (this.alive[idx] === 0) {
      this._activeCount++;
    }
    this.alive[idx] = 1;
    this.age[idx] = 0;
    this.maxLife[idx] = Math.max(0.05, life);
    this.startSize[idx] = size;

    const i3 = idx * 3;
    this.positions[i3] = x;
    this.positions[i3 + 1] = y;
    this.positions[i3 + 2] = z;

    this.velX[idx] = vx;
    this.velY[idx] = vy;
    this.velZ[idx] = vz;

    this.startR[idx] = sr;
    this.startG[idx] = sg;
    this.startB[idx] = sb;
    this.endR[idx] = er;
    this.endG[idx] = eg;
    this.endB[idx] = eb;

    this.colors[i3] = sr;
    this.colors[i3 + 1] = sg;
    this.colors[i3 + 2] = sb;
    this.sizes[idx] = size;
    this.alphas[idx] = 1.0;
  }

  update(dt: number): void {
    if (this._activeCount === 0) return;

    const drag = Math.exp(-3.2 * dt);
    let active = 0;

    for (let i = 0; i < this.maxParticles; i++) {
      if (this.alive[i] === 0) continue;

      const nextAge = this.age[i] + dt;
      const life = this.maxLife[i];
      if (nextAge >= life) {
        this.alive[i] = 0;
        this.alphas[i] = 0;
        this.sizes[i] = 0;
        continue;
      }

      this.age[i] = nextAge;
      const t = nextAge / life; // 0 -> 1
      const invT = 1 - t;

      // Apply velocity with gentle zero-g plasma drag
      this.velX[i] *= drag;
      this.velY[i] *= drag;
      this.velZ[i] *= drag;

      const i3 = i * 3;
      this.positions[i3] += this.velX[i] * dt;
      this.positions[i3 + 1] += this.velY[i] * dt;
      this.positions[i3 + 2] += this.velZ[i] * dt;

      // Smooth color transition from hot core to saturated neon tail
      this.colors[i3] = this.startR[i] + (this.endR[i] - this.startR[i]) * t;
      this.colors[i3 + 1] = this.startG[i] + (this.endG[i] - this.startG[i]) * t;
      this.colors[i3 + 2] = this.startB[i] + (this.endB[i] - this.startB[i]) * t;

      // Smooth fade in both size and opacity
      this.sizes[i] = this.startSize[i] * (0.18 + 0.82 * invT);
      this.alphas[i] = invT * invT * 0.92;
      active++;
    }

    this._activeCount = active;
    this.posAttr.needsUpdate = true;
    this.colAttr.needsUpdate = true;
    this.sizeAttr.needsUpdate = true;
    this.alphaAttr.needsUpdate = true;
  }

  clear(): void {
    this.alive.fill(0);
    this.alphas.fill(0);
    this.sizes.fill(0);
    this._activeCount = 0;
    this.writeCursor = 0;
    this.alphaAttr.needsUpdate = true;
    this.sizeAttr.needsUpdate = true;
  }

  dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
