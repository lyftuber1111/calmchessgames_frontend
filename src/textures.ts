import * as THREE from 'three';

export interface ProceduralPbrPack {
  titaniumAlbedo: THREE.CanvasTexture;
  titaniumNormal: THREE.CanvasTexture;
  titaniumRoughness: THREE.CanvasTexture;
  hexCircuitEmissive: THREE.CanvasTexture;
  chevronWarning: THREE.CanvasTexture;
  arcologyWindows: THREE.CanvasTexture;
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function configureTex(canvas: HTMLCanvasElement, repeatX: number, repeatY: number, isSRGB: boolean): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isSRGB) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates lightweight 512x512 procedural Canvas PBR textures at startup:
 * - Brushed dark titanium albedo (#161C28 base)
 * - Micro-panel tangent-space normal map
 * - Metallic/roughness plate variation
 * - Emissive hex-circuit mask
 * - Industrial amber warning chevron strip
 * - Lit sci-fi arcology window grid
 */
export function createProceduralPbrPack(): ProceduralPbrPack {
  const S = 512;

  // 1. Brushed dark titanium albedo
  const [albC, actx] = makeCanvas(S);
  actx.fillStyle = '#161c28';
  actx.fillRect(0, 0, S, S);

  // Fine brushed horizontal grain
  for (let y = 0; y < S; y += 2) {
    const shade = 20 + ((y * 17) % 14);
    actx.fillStyle = `rgba(${shade + 10}, ${shade + 18}, ${shade + 32}, 0.28)`;
    actx.fillRect(0, y, S, 1);
  }

  // Beveled armor plate tiles
  const plateCols = 4;
  const plateRows = 4;
  const pw = S / plateCols;
  const ph = S / plateRows;
  for (let r = 0; r < plateRows; r++) {
    for (let c = 0; c < plateCols; c++) {
      const x = c * pw;
      const y = r * ph;
      const v = ((r * 7 + c * 13) % 5) * 3;
      actx.fillStyle = `rgb(${22 + v}, ${29 + v}, ${42 + v})`;
      actx.fillRect(x + 3, y + 3, pw - 6, ph - 6);

      // Subtle highlight bevel on top/left, dark seam on bottom/right
      actx.strokeStyle = 'rgba(130, 175, 220, 0.16)';
      actx.lineWidth = 2;
      actx.strokeRect(x + 4, y + 4, pw - 8, ph - 8);

      actx.strokeStyle = '#090d16';
      actx.lineWidth = 3;
      actx.strokeRect(x + 1, y + 1, pw - 2, ph - 2);

      // Corner micro-rivets
      actx.fillStyle = 'rgba(120, 160, 210, 0.25)';
      for (const rx of [x + 10, x + pw - 10]) {
        for (const ry of [y + 10, y + ph - 10]) {
          actx.beginPath();
          actx.arc(rx, ry, 2.2, 0, Math.PI * 2);
          actx.fill();
        }
      }
    }
  }

  // 2. Micro-panel tangent-space normal map (neutral = rgb(128, 128, 255))
  const [nrmC, nctx] = makeCanvas(S);
  nctx.fillStyle = 'rgb(128, 128, 255)';
  nctx.fillRect(0, 0, S, S);
  for (let r = 0; r < plateRows; r++) {
    for (let c = 0; c < plateCols; c++) {
      const x = c * pw;
      const y = r * ph;
      // Top bevel (+Y normal -> green high)
      nctx.fillStyle = 'rgb(128, 185, 245)';
      nctx.fillRect(x + 2, y + 2, pw - 4, 4);
      // Bottom bevel (-Y normal -> green low)
      nctx.fillStyle = 'rgb(128, 72, 245)';
      nctx.fillRect(x + 2, y + ph - 6, pw - 4, 4);
      // Left bevel (-X -> red low)
      nctx.fillStyle = 'rgb(76, 128, 245)';
      nctx.fillRect(x + 2, y + 2, 4, ph - 4);
      // Right bevel (+X -> red high)
      nctx.fillStyle = 'rgb(180, 128, 245)';
      nctx.fillRect(x + pw - 6, y + 2, 4, ph - 4);
    }
  }

  // 3. Roughness map (lower value = shinier titanium sheen)
  const [rghC, rctx] = makeCanvas(S);
  rctx.fillStyle = 'rgb(96, 96, 96)';
  rctx.fillRect(0, 0, S, S);
  for (let r = 0; r < plateRows; r++) {
    for (let c = 0; c < plateCols; c++) {
      const x = c * pw;
      const y = r * ph;
      const tone = 68 + ((r * 11 + c * 5) % 4) * 18;
      rctx.fillStyle = `rgb(${tone}, ${tone}, ${tone})`;
      rctx.fillRect(x + 4, y + 4, pw - 8, ph - 8);
      rctx.strokeStyle = 'rgb(210, 210, 210)';
      rctx.lineWidth = 4;
      rctx.strokeRect(x + 1, y + 1, pw - 2, ph - 2);
    }
  }

  // 4. Emissive hex-circuit mask (512x512)
  const [hexC, hctx] = makeCanvas(S);
  hctx.fillStyle = '#000000';
  hctx.fillRect(0, 0, S, S);
  hctx.strokeStyle = '#00d8ff';
  hctx.lineWidth = 1.5;
  const hexR = 24;
  const dx = hexR * 1.5;
  const dy = hexR * Math.sqrt(3);
  for (let row = -1; row < S / dy + 2; row++) {
    for (let col = -1; col < S / dx + 2; col++) {
      const cx = col * dx;
      const cy = row * dy + (col % 2 === 0 ? 0 : dy * 0.5);
      const hash = ((row * 31 + col * 17) & 7);
      if (hash > 4) continue;
      hctx.globalAlpha = hash === 0 ? 0.55 : 0.22;
      hctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (Math.PI / 3) * k;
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

  // 5. Industrial Amber Warning Chevrons (for Overhead Beams)
  const [chvC, cctx] = makeCanvas(512);
  cctx.fillStyle = '#141824';
  cctx.fillRect(0, 0, 512, 512);
  cctx.fillStyle = '#ff9e00';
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
  // Downward clearance arrows along bottom half
  cctx.fillStyle = '#0d111a';
  cctx.fillRect(0, 260, 512, 252);
  cctx.fillStyle = '#ffb82e';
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

  // 6. Midground Arcology Lit Window Grid (512x512)
  const [winC, wctx] = makeCanvas(512);
  wctx.fillStyle = '#080c18';
  wctx.fillRect(0, 0, 512, 512);
  // Subtle structural vertical ribs
  wctx.fillStyle = '#0f1628';
  for (let x = 0; x < 512; x += 64) {
    wctx.fillRect(x, 0, 8, 512);
  }
  // Procedural lit cyber windows
  let seed = 1337;
  const rand = (): number => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let y = 12; y < 504; y += 16) {
    const bandLit = rand() < 0.72;
    for (let x = 14; x < 500; x += 16) {
      if (x % 64 < 10) continue;
      if (!bandLit || rand() > 0.42) continue;
      const pick = rand();
      wctx.fillStyle =
        pick < 0.62 ? '#2eeeff' : pick < 0.85 ? '#ffaa28' : '#b86bff';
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
    arcologyWindows: configureTex(winC, 1, 2, true),
  };
}

/**
 * Adds a subtle camera-facing Fresnel rim glow (default power 3.5, intensity 0.35)
 * to a MeshStandardMaterial or MeshPhysicalMaterial using onBeforeCompile with a stable cache key,
 * ensuring dark ships never disappear against dark skyboxes.
 */
export function applyFresnelRim(
  mat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
  rimColorHex = 0x4de8ff,
  power = 3.5,
  intensity = 0.35,
  cacheKey = 'fresnel_rim_v1',
): void {
  const rimCol = new THREE.Color(rimColorHex);
  mat.customProgramCacheKey = () => cacheKey;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uFresnelColor = { value: rimCol };
    shader.uniforms.uFresnelPower = { value: power };
    shader.uniforms.uFresnelIntensity = { value: intensity };

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uFresnelColor;
        uniform float uFresnelPower;
        uniform float uFresnelIntensity;`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        vec3 fViewDir = normalize( vViewPosition );
        float fDot = clamp( dot( normalize( normal ), fViewDir ), 0.0, 1.0 );
        float fRim = pow( 1.0 - fDot, uFresnelPower ) * uFresnelIntensity;
        totalEmissiveRadiance += uFresnelColor * fRim;`,
      );
  };
}
