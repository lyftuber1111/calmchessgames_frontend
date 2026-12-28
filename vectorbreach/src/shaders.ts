import * as THREE from 'three';

export function createWormholeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uSurge: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSurge;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        float angle = atan(p.y, p.x);

        float twist = angle + 4.2 / (r + 0.28) - uTime * (2.6 + uSurge * 2.4);
        float n1 = noise(vec2(cos(twist) * 3.0 + r * 5.0 - uTime * 1.4, sin(twist) * 3.0 + r * 4.0));
        float n2 = noise(vec2(r * 9.0 - uTime * 3.2, twist * 2.0));

        float ring = exp(-pow((r - 0.48) * 4.2, 2.0));
        float coreMask = smoothstep(0.14, 0.36, r);
        float outerMask = 1.0 - smoothstep(0.62, 0.98, r);

        float spiral = pow(0.5 + 0.5 * sin(twist * 3.0 + n1 * 3.5), 2.2);
        vec3 colCyan = vec3(0.0, 0.95, 1.0);
        vec3 colPink = vec3(1.0, 0.1, 0.58);
        vec3 colViolet = vec3(0.55, 0.16, 1.0);

        vec3 color = mix(colViolet, colPink, spiral);
        color = mix(color, colCyan, ring * 0.75 + n2 * 0.3);
        color *= (0.95 + uSurge * 1.15);

        float alpha = outerMask * coreMask * (0.4 + 0.52 * spiral + ring * 0.55);
        // Event-horizon rim
        float rim = exp(-pow((r - 0.22) * 18.0, 2.0));
        color += colCyan * rim * (1.1 + uSurge * 1.2);
        alpha = clamp(alpha + rim * 0.72, 0.0, 0.96);

        gl_FragColor = vec4(color, alpha);
      }
    `,
  });
}

export function createEnergyShieldMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uParryFlash: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vPosView;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vPosView = mv.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      uniform float uParryFlash;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vPosView;

      float hexDist(vec2 p) {
        p = abs(p);
        float c = dot(p, normalize(vec2(1.0, 1.7320508)));
        return max(c, p.x);
      }

      float hexGrid(vec2 uv) {
        vec2 r = vec2(1.0, 1.7320508);
        vec2 h = r * 0.5;
        vec2 a = mod(uv, r) - h;
        vec2 b = mod(uv - h, r) - h;
        vec2 gv = dot(a, a) < dot(b, b) ? a : b;
        float d = 0.5 - hexDist(gv);
        return smoothstep(0.042, 0.012, d);
      }

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float rad = length(p);
        if (rad > 1.0) discard;

        float hex = hexGrid(vUv * 13.0 + vec2(0.0, uTime * 0.35));
        float rim = smoothstep(0.68, 0.97, rad);
        float centerClear = smoothstep(0.08, 0.72, rad);

        vec3 baseCol = mix(vec3(0.0, 0.75, 0.95), vec3(0.35, 0.96, 1.0), rim);
        vec3 flashCol = vec3(0.7, 1.0, 1.0);
        vec3 col = mix(baseCol, flashCol, clamp(uParryFlash, 0.0, 1.0));

        float alpha = (0.04 + hex * 0.26 * (0.35 + 0.65 * centerClear) + rim * 0.52 + uParryFlash * 0.36) * uOpacity;
        alpha *= (1.0 - smoothstep(0.93, 1.0, rad));

        gl_FragColor = vec4(col * (0.85 + uParryFlash * 0.95), clamp(alpha, 0.0, 0.82));
      }
    `,
  });
}

export function createParryBucklerMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uProgress: { value: 0 },
      uIntensity: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uProgress;
      uniform float uIntensity;
      varying vec2 vUv;

      float hexDist(vec2 p) {
        p = abs(p);
        float c = dot(p, normalize(vec2(1.0, 1.7320508)));
        return max(c, p.x);
      }

      float hexGrid(vec2 uv) {
        vec2 r = vec2(1.0, 1.7320508);
        vec2 h = r * 0.5;
        vec2 a = mod(uv, r) - h;
        vec2 b = mod(uv - h, r) - h;
        vec2 gv = dot(a, a) < dot(b, b) ? a : b;
        float d = 0.5 - hexDist(gv);
        return smoothstep(0.055, 0.012, d);
      }

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        // Flat-top hexagonal buckler silhouette
        float hd = hexDist(p);
        if (hd > 0.96) discard;

        // Crisp double hexagonal outer frame
        float outerRim = smoothstep(0.87, 0.93, hd) * (1.0 - smoothstep(0.94, 0.96, hd));
        float innerRim = exp(-pow((hd - 0.74) * 32.0, 2.0));

        // Keep center translucent so the supercharged cyan beam and target stay clearly readable
        float centerClear = smoothstep(0.12, 0.78, hd);

        // Honeycomb cyan energy lattice inside the buckler
        float lattice = hexGrid(p * 6.5 + vec2(0.0, uTime * 0.6));

        // Expanding hexagonal shockwave ring from center to rim
        float waveR = mix(0.14, 0.93, uProgress);
        float shockRing = exp(-pow((hd - waveR) * 22.0, 2.0));

        vec3 cyanDeep = vec3(0.0, 0.62, 0.92);
        vec3 cyanBright = vec3(0.05, 0.94, 1.0);
        vec3 hotCyan = vec3(0.68, 0.98, 1.0);

        vec3 col = cyanDeep * (0.22 + lattice * 0.72 * (0.35 + 0.65 * centerClear));
        col = mix(col, cyanBright, clamp(outerRim + innerRim * 0.65 + shockRing * 0.75, 0.0, 1.0));
        col += hotCyan * (outerRim * 0.45 + shockRing * 0.45);

        float edgeFade = 1.0 - smoothstep(0.92, 0.96, hd);
        float alpha = (0.04 + lattice * 0.24 * (0.3 + 0.7 * centerClear) + outerRim * 0.85 + innerRim * 0.42 + shockRing * 0.68)
          * edgeFade * uIntensity;

        gl_FragColor = vec4(col * 0.88, clamp(alpha, 0.0, 0.72));
      }
    `,
  });
}

export const VisorGlitchShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uIntensity: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uIntensity;
    varying vec2 vUv;

    float rand(float n) {
      return fract(sin(n) * 43758.5453123);
    }

    void main() {
      vec2 uv = vUv;
      if (uIntensity <= 0.001) {
        gl_FragColor = texture2D(tDiffuse, uv);
        return;
      }

      float slice = floor(uv.y * 28.0);
      float sliceRnd = rand(slice + floor(uTime * 32.0));
      float jitter = (sliceRnd - 0.5) * 0.06 * uIntensity * step(0.62, sliceRnd);
      uv.x = clamp(uv.x + jitter, 0.0, 1.0);

      float split = 0.014 * uIntensity;
      float r = texture2D(tDiffuse, clamp(uv + vec2(split, 0.0), 0.0, 1.0)).r;
      float g = texture2D(tDiffuse, uv).g;
      float b = texture2D(tDiffuse, clamp(uv - vec2(split, 0.0), 0.0, 1.0)).b;

      float scan = 1.0 - 0.16 * uIntensity * (0.5 + 0.5 * sin(uv.y * 240.0 + uTime * 40.0));
      vec3 col = vec3(r, g, b) * scan;
      col += vec3(0.08, 0.0, 0.14) * uIntensity * step(0.82, sliceRnd);

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

export function createCrackedCoreMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uDamage: { value: 0 },
      uHitFlash: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uDamage;
      uniform float uHitFlash;
      varying vec2 vUv;

      vec2 hash2(vec2 p) {
        p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
        return fract(sin(p) * 43758.5453);
      }

      // Voronoi edge distance for sharp crystalline fracture cracks
      float voronoiEdge(vec2 x) {
        vec2 n = floor(x);
        vec2 f = fract(x);
        vec2 mg, mr;
        float md = 8.0;
        for (int j = -1; j <= 1; j++) {
          for (int i = -1; i <= 1; i++) {
            vec2 g = vec2(float(i), float(j));
            vec2 o = hash2(n + g);
            vec2 r = g + o - f;
            float d = dot(r, r);
            if (d < md) {
              md = d;
              mr = r;
              mg = g;
            }
          }
        }
        md = 8.0;
        for (int j = -1; j <= 1; j++) {
          for (int i = -1; i <= 1; i++) {
            vec2 g = mg + vec2(float(i), float(j));
            vec2 o = hash2(n + g);
            vec2 r = g + o - f;
            if (dot(mr - r, mr - r) > 0.00001) {
              md = min(md, dot(0.5 * (mr + r), normalize(r - mr)));
            }
          }
        }
        return md;
      }

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float distCenter = length(p * vec2(1.0, 0.72));

        // Frame border glow
        float edgeX = smoothstep(0.84, 0.99, abs(p.x));
        float edgeY = smoothstep(0.88, 0.99, abs(p.y));
        float border = max(edgeX, edgeY);

        // Layered Voronoi cracks radiating strongest near the cyan core
        float v1 = voronoiEdge(vUv * vec2(4.2, 6.2) + vec2(0.15, -0.1));
        float v2 = voronoiEdge(vUv * vec2(8.5, 12.0) + vec2(1.7, 2.3));

        float crackWidth = 0.048 + uDamage * 0.055;
        float mainCrack = 1.0 - smoothstep(0.0, crackWidth, v1);
        float fineCrack = (1.0 - smoothstep(0.0, crackWidth * 0.65, v2)) * (0.45 + 0.55 * uDamage);
        float crackMask = clamp(mainCrack + fineCrack * (1.0 - smoothstep(0.15, 0.95, distCenter)), 0.0, 1.0);

        // Pulsing core energy
        float pulse = 0.5 + 0.5 * sin(uTime * 6.5 - distCenter * 5.0);
        float coreGlow = exp(-distCenter * distCenter * 4.5) * (0.85 + 0.35 * pulse);

        // Subtle cyan crystalline plate fill
        vec3 deepCyan = vec3(0.0, 0.42, 0.62);
        vec3 brightCyan = vec3(0.05, 0.96, 1.0);
        vec3 hotWhite = vec3(0.82, 0.99, 1.0);

        vec3 col = deepCyan * (0.34 + 0.16 * pulse);
        col = mix(col, brightCyan, clamp(border * 0.85 + coreGlow * 0.75 + crackMask * 0.85, 0.0, 1.0));
        col += hotWhite * (crackMask * (0.55 + uDamage * 0.7) + coreGlow * 0.45 + uHitFlash * 0.95);

        float alpha = clamp(0.24 + border * 0.55 + crackMask * 0.72 + coreGlow * 0.45 + uHitFlash * 0.45, 0.0, 0.96);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

export function createHexBreachMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uProgress: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uProgress;
      varying vec2 vUv;

      float hexDist(vec2 p) {
        p = abs(p);
        float c = dot(p, normalize(vec2(1.0, 1.7320508)));
        return max(c, p.x);
      }

      vec2 hexCellInfo(vec2 uv) {
        vec2 r = vec2(1.0, 1.7320508);
        vec2 h = r * 0.5;
        vec2 a = mod(uv, r) - h;
        vec2 b = mod(uv - h, r) - h;
        vec2 gv = dot(a, a) < dot(b, b) ? a : b;
        float edgeDist = 0.5 - hexDist(gv);
        float id = fract(sin(dot(uv - gv, vec2(127.1, 311.7))) * 43758.5453);
        return vec2(edgeDist, id);
      }

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float rad = length(p);

        // Implosion pinch: pulls the hexagon grid radially inward as uProgress goes 0 -> 1
        float pinch = 1.0 + uProgress * uProgress * 2.6;
        vec2 warpedUv = (vUv - 0.5) * pinch + 0.5;

        vec2 cell = hexCellInfo(warpedUv * vec2(7.0, 10.5));
        float hexEdge = smoothstep(0.085, 0.018, cell.x);
        float hexFill = smoothstep(0.04, 0.22, cell.x);

        // Imploding shock ring converging toward center
        float ringRadius = mix(1.05, 0.06, uProgress);
        float shockRing = exp(-pow((rad - ringRadius) * 7.5, 2.0));

        // Soft outer fade so the imploding hex grid dissolves cleanly at edges
        float outerMask = 1.0 - smoothstep(0.72, 1.08, rad);
        float cellFlicker = 0.65 + 0.35 * sin(uTime * 28.0 + cell.y * 19.0);

        vec3 cyan = vec3(0.0, 0.96, 1.0);
        vec3 white = vec3(0.88, 1.0, 1.0);

        vec3 col = mix(cyan, white, clamp(hexEdge * 0.6 + shockRing * 0.8 + uProgress * 0.55, 0.0, 1.0));
        col *= (1.15 + uProgress * 1.4) * cellFlicker;

        float alpha = (hexEdge * 0.92 + hexFill * 0.24 + shockRing * 0.85) * outerMask;
        alpha = clamp(alpha * (0.95 + uProgress * 0.35), 0.0, 0.98);

        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

export function createEmpDomeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uProgress: { value: 0 },
      uOpacity: { value: 1 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vPosView;
      varying vec3 vLocalPos;
      void main() {
        vUv = uv;
        vLocalPos = normalize(position);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vPosView = mv.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uProgress;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vPosView;
      varying vec3 vLocalPos;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float hexDist(vec2 p) {
        p = abs(p);
        float c = dot(p, normalize(vec2(1.0, 1.7320508)));
        return max(c, p.x);
      }

      float hexGrid(vec2 uv) {
        vec2 r = vec2(1.0, 1.7320508);
        vec2 h = r * 0.5;
        vec2 a = mod(uv, r) - h;
        vec2 b = mod(uv - h, r) - h;
        vec2 gv = dot(a, a) < dot(b, b) ? a : b;
        float d = 0.5 - hexDist(gv);
        return smoothstep(0.055, 0.012, d);
      }

      void main() {
        vec3 viewDir = normalize(-vPosView);
        vec3 n = normalize(vNormalView);
        float fresnel = pow(1.0 - abs(dot(n, viewDir)), 2.1);

        // Equatorial leading rim where dome meets tunnel walls/floor (vLocalPos.z near 0..+0.25)
        float rimBand = smoothstep(-0.35, 0.22, vLocalPos.z);
        float rimCore = exp(-pow((vLocalPos.z - 0.16) * 8.5, 2.0));

        // Scrolling hexagonal electromagnetic lattice
        float hex = hexGrid(vUv * vec2(20.0, 9.0) + vec2(uTime * 0.6, -uTime * 2.2));

        // Pulsing plasma interference rings & electric crackle
        float ripple = 0.5 + 0.5 * sin(vLocalPos.z * 22.0 - uTime * 24.0);
        float crackle = noise(vUv * vec2(24.0, 14.0) + vec2(uTime * 7.0, -uTime * 11.0));
        float arcMask = smoothstep(0.66, 0.92, crackle) * (0.45 + 0.55 * rimBand);

        vec3 deepCyan = vec3(0.0, 0.45, 0.85);
        vec3 neonCyan = vec3(0.0, 0.92, 1.0);
        vec3 hotWhite = vec3(0.55, 0.98, 1.0);

        vec3 col = mix(deepCyan, neonCyan, clamp(fresnel * 0.85 + hex * 0.65 + rimBand * 0.55, 0.0, 1.0));
        col += hotWhite * (rimCore * 0.65 + arcMask * 0.55 + fresnel * ripple * 0.25);

        float alpha = (
          0.04 +
          fresnel * 0.52 +
          hex * 0.28 * (0.35 + 0.65 * rimBand) +
          rimCore * 0.68 +
          arcMask * 0.35
        ) * uOpacity;

        // Soft fade right at the rear open edge
        float rearFade = 1.0 - smoothstep(0.2, 0.34, vLocalPos.z);
        alpha *= rearFade;

        gl_FragColor = vec4(col * 0.88, clamp(alpha, 0.0, 0.66));
      }
    `,
  });
}

export function createVolumetricShaftMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uSurge: { value: 0 },
      uBeat: { value: 0 },
      uColorA: { value: new THREE.Color(0x00e8ff) },
      uColorB: { value: new THREE.Color(0x9d4edd) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vPosView;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vPosView = mv.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSurge;
      uniform float uBeat;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vPosView;

      void main() {
        vec3 viewDir = normalize(-vPosView);
        float edgeSoft = pow(abs(dot(normalize(vNormalView), viewDir)), 1.35);
        // vUv.y = 1 near portal mouth, 0 streaming forward toward player
        float lenFade = smoothstep(0.0, 0.55, vUv.y) * (1.0 - smoothstep(0.86, 1.0, vUv.y));
        float streaks = 0.55 + 0.45 * sin(vUv.x * 25.1327 + uTime * 0.9) * cos(vUv.x * 12.566 - uTime * 0.6);
        vec3 col = mix(uColorB, uColorA, 0.35 + 0.65 * streaks);
        float alpha = edgeSoft * lenFade * (0.11 + streaks * 0.1 + uSurge * 0.14 + uBeat * 0.06);
        gl_FragColor = vec4(col * (1.1 + uSurge * 0.8 + uBeat * 0.35), clamp(alpha, 0.0, 0.38));
      }
    `,
  });
}

export function createPortalHazeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1.0 },
      uColor: { value: new THREE.Color(0x4b26a8) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      uniform vec3 uColor;
      varying vec2 vUv;

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        float glow = exp(-r * r * 2.2);
        float drift = 0.85 + 0.15 * sin(p.x * 3.0 + uTime * 0.7) * cos(p.y * 2.5 - uTime * 0.5);
        vec3 cyanTint = vec3(0.0, 0.75, 1.0);
        vec3 col = mix(uColor, cyanTint, smoothstep(0.55, 0.0, r) * 0.45);
        float alpha = glow * drift * 0.22 * uIntensity;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.34));
      }
    `,
  });
}
