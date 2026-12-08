/**
 * Procedural WebXR Theater Graphic Module: cinema_screen_assembly.js
 * Stored in theater/images/ and loaded through TheaterObjectPool.
 *
 * Builds the curved 2.40:1 CinemaScope projection screen, black masking frame,
 * gilded Art-Deco proscenium arch, dynamic illuminated marquee crest, and
 * motorized pleated crimson velvet stage curtains + valance.
 *
 * Tier-optimized for mobile, tablet, and desktop (adaptive geometry segments,
 * canvas resolutions, Lambert curtains on mobile, and frozen static matrices).
 */

import * as THREE from 'three';

export const metadata = {
  id: 'cinema_screen_assembly',
  name: 'Curved CinemaScope Screen, Proscenium & Motorized Velvet Curtains',
  category: 'hero_screen',
  version: '2.1.0'
};

export const SCREEN_CONFIG = {
  width: 11.76,
  height: 4.9,
  curveRadius: 19.5,
  centerY: 3.85,
  z: -9.25,
  prosceniumZ: -9.25 + 1.08
};

function createVelvetTexture(baseHex, ribHex, size = 256) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const scale = size / 256;
  ctx.save();
  ctx.scale(scale, scale);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  for (let x = 0; x < 256; x += 16) {
    const grad = ctx.createLinearGradient(x, 0, x + 16, 0);
    grad.addColorStop(0, 'rgba(0,0,0,0.34)');
    grad.addColorStop(0.45, ribHex);
    grad.addColorStop(0.55, 'rgba(255,215,180,0.10)');
    grad.addColorStop(1, 'rgba(0,0,0,0.38)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, 16, 256);
  }

  const grainCount = size <= 128 ? 400 : 1200;
  for (let i = 0; i < grainCount; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildCurvedScreenGeometry(width, height, radius, segX = 48, segY = 12) {
  const geo = new THREE.PlaneGeometry(width, height, segX, segY);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const angle = x / radius;
    const curvedX = Math.sin(angle) * radius;
    const curvedZ = radius - Math.cos(angle) * radius;
    pos.setXYZ(i, curvedX, pos.getY(i), curvedZ);
  }
  geo.computeVertexNormals();
  return geo;
}

function buildPleatedCurtainGeometry(width, height, pleats = 12, segY = 8) {
  const geo = new THREE.PlaneGeometry(width, height, pleats * 3, segY);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const u = (pos.getX(i) + width * 0.5) / width;
    const zWave = Math.sin(u * pleats * Math.PI * 2) * 0.12;
    pos.setZ(i, zWave);
  }
  geo.computeVertexNormals();
  return geo;
}

function freezeStatic(obj) {
  obj.updateMatrix();
  obj.matrixAutoUpdate = false;
  return obj;
}

export function createCinemaScreenAssembly(options = {}) {
  const {
    video,
    defaultPosterUrl = 'videos/luma_short_poster.jpg',
    initialTitle = 'Luma Short',
    initialAspectLabel = '2.40:1 Scope',
    qualityProfile = {}
  } = options;

  const isMobile = qualityProfile.tier === 'mobile' || qualityProfile.materialMode === 'lambert';
  const isTablet = qualityProfile.tier === 'tablet';

  const rootGroup = new THREE.Group();
  rootGroup.name = 'ScreenAssembly';

  const disposables = [];
  const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT, curveRadius: SCREEN_CURVE_RADIUS, centerY: SCREEN_CENTER_Y, z: SCREEN_Z, prosceniumZ: PROSCENIUM_Z } = SCREEN_CONFIG;
  const BASE_SCREEN_ASPECT = SCREEN_WIDTH / SCREEN_HEIGHT;

  // Dynamic Marquee Crest Canvas (scaled for mobile VRAM savings)
  const marqueeW = isMobile ? 512 : 1024;
  const marqueeH = isMobile ? 80 : 160;
  const marqueeCanvas = document.createElement('canvas');
  marqueeCanvas.width = marqueeW;
  marqueeCanvas.height = marqueeH;
  const marqueeCtx = marqueeCanvas.getContext('2d');
  const marqueeTexture = new THREE.CanvasTexture(marqueeCanvas);
  marqueeTexture.colorSpace = THREE.SRGBColorSpace;
  disposables.push(marqueeTexture);

  function drawMarqueeCrest(titleText, aspectText) {
    if (!marqueeCtx) return;
    const ctx = marqueeCtx;
    const scale = marqueeW / 1024;
    ctx.save();
    ctx.setTransform(scale, 0, 0, scale, 0, 0);

    ctx.fillStyle = '#18080f';
    ctx.fillRect(0, 0, 1024, 160);

    ctx.strokeStyle = '#ffd700';
    ctx.lineWidth = 6;
    ctx.strokeRect(12, 12, 1000, 136);
    ctx.strokeStyle = 'rgba(255, 215, 0, 0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(22, 22, 980, 116);

    for (let x = 44; x <= 980; x += 36) {
      [22, 138].forEach((y) => {
        ctx.fillStyle = '#fff2b2';
        ctx.beginPath();
        ctx.arc(x, y, 4.5, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    ctx.fillStyle = '#ffd700';
    ctx.font = '700 44px Georgia, "Times New Roman", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('CALM CHESS GRAND CINEMA', 512, 66);

    const safeTitle = String(titleText || 'FEATURE PRESENTATION').toUpperCase().slice(0, 34);
    const safeAspect = String(aspectText || 'CINEMA FEATURE').toUpperCase();
    ctx.fillStyle = '#f5e6c4';
    ctx.font = '600 24px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`NOW SHOWING  •  ${safeTitle}  •  ${safeAspect}`, 512, 114, 930);

    ctx.restore();
    marqueeTexture.needsUpdate = true;
  }

  // Fallback Cinema Title Card Canvas
  const titleCardCanvas = document.createElement('canvas');
  titleCardCanvas.width = isMobile ? 640 : 1280;
  titleCardCanvas.height = isMobile ? 267 : 534;
  const titleCardCtx = titleCardCanvas.getContext('2d');
  const titleCardTexture = new THREE.CanvasTexture(titleCardCanvas);
  titleCardTexture.colorSpace = THREE.SRGBColorSpace;
  disposables.push(titleCardTexture);

  function drawScreenTitleCard(titleText, subtitleText) {
    if (!titleCardCtx) return;
    const ctx = titleCardCtx;
    const scale = titleCardCanvas.width / 1280;
    const W = 1280;
    const H = 534;
    ctx.save();
    ctx.setTransform(scale, 0, 0, scale, 0, 0);

    const bg = ctx.createRadialGradient(W * 0.5, H * 0.42, 40, W * 0.5, H * 0.5, W * 0.6);
    bg.addColorStop(0, '#3a0b18');
    bg.addColorStop(0.55, '#120814');
    bg.addColorStop(1, '#06040a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(255, 215, 0, 0.45)';
    ctx.lineWidth = 4;
    ctx.strokeRect(36, 36, W - 72, H - 72);

    ctx.fillStyle = '#e8b94a';
    ctx.font = '700 24px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('CALM CHESS GRAND CINEMA  •  NOW SHOWING', W * 0.5, H * 0.34);

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 62px Georgia, "Times New Roman", serif';
    ctx.fillText(String(titleText || 'Feature Presentation'), W * 0.5, H * 0.52, W - 140);

    ctx.fillStyle = '#c8bfb2';
    ctx.font = '600 24px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(subtitleText || 'Press Play to start feature presentation', W * 0.5, H * 0.68, W - 160);

    ctx.restore();
    titleCardTexture.needsUpdate = true;
  }

  drawMarqueeCrest(initialTitle, initialAspectLabel);
  drawScreenTitleCard(initialTitle, 'Press Play to start feature presentation');

  const makeMat = (params) => {
    if (isMobile) {
      const { roughness, metalness, ...rest } = params;
      return new THREE.MeshLambertMaterial(rest);
    }
    return new THREE.MeshStandardMaterial(params);
  };

  // Shared Materials
  const velvetTex = createVelvetTexture('#6e0b1b', 'rgba(165, 24, 48, 0.55)', isMobile ? 128 : 256);
  const curtainMat = makeMat({
    map: velvetTex,
    color: 0xc21b33,
    roughness: 0.86,
    metalness: 0.05,
    side: THREE.DoubleSide
  });
  const darkWoodMat = makeMat({
    color: 0x3b1f1a,
    roughness: 0.48,
    metalness: 0.14
  });
  const goldTrimMat = makeMat({
    color: 0xd9a83c,
    roughness: 0.28,
    metalness: 0.82
  });
  const blackMaskMat = isMobile
    ? new THREE.MeshBasicMaterial({ color: 0x060509 })
    : new THREE.MeshStandardMaterial({ color: 0x09080c, roughness: 0.92, metalness: 0.04 });
  disposables.push(velvetTex, curtainMat, darkWoodMat, goldTrimMat, blackMaskMat);

  // VideoTexture + PosterTexture
  const videoTexture = video ? new THREE.VideoTexture(video) : null;
  if (videoTexture) {
    videoTexture.colorSpace = THREE.SRGBColorSpace;
    videoTexture.minFilter = THREE.LinearFilter;
    videoTexture.magFilter = THREE.LinearFilter;
    videoTexture.generateMipmaps = false;
    disposables.push(videoTexture);
  }

  const posterLoader = new THREE.TextureLoader();
  posterLoader.setCrossOrigin('anonymous');

  const defaultPosterTex = posterLoader.load(defaultPosterUrl, undefined, undefined, () => {
    screenMat.map = titleCardTexture;
    screenMat.needsUpdate = true;
  });
  defaultPosterTex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(defaultPosterTex);

  let activePosterTexture = defaultPosterTex;
  let usingLiveVideoTex = false;

  const screenMat = new THREE.MeshBasicMaterial({
    map: defaultPosterTex,
    toneMapped: false,
    fog: false
  });
  const screenSegX = isMobile ? 24 : isTablet ? 32 : 48;
  const screenSegY = isMobile ? 4 : isTablet ? 6 : 12;
  const screenGeo = buildCurvedScreenGeometry(SCREEN_WIDTH, SCREEN_HEIGHT, SCREEN_CURVE_RADIUS, screenSegX, screenSegY);
  const screenMesh = new THREE.Mesh(screenGeo, screenMat);
  screenMesh.position.set(0, SCREEN_CENTER_Y, SCREEN_Z);
  screenMesh.name = 'CinemaScreen';
  screenMesh.castShadow = false;
  screenMesh.receiveShadow = false;
  rootGroup.add(screenMesh);
  disposables.push(screenGeo, screenMat);

  // Curved Black Masking Frame behind screen
  const backingGeo = buildCurvedScreenGeometry(
    SCREEN_WIDTH + 0.72,
    SCREEN_HEIGHT + 0.64,
    SCREEN_CURVE_RADIUS + 0.08,
    isMobile ? 20 : 36,
    isMobile ? 2 : 4
  );
  const backingMesh = new THREE.Mesh(backingGeo, blackMaskMat);
  backingMesh.position.set(0, SCREEN_CENTER_Y, SCREEN_Z - 0.1);
  backingMesh.castShadow = false;
  rootGroup.add(freezeStatic(backingMesh));
  disposables.push(backingGeo);

  // Ornate Gilded Proscenium Frame
  const prosceniumGroup = new THREE.Group();
  prosceniumGroup.name = 'ProsceniumFrame';

  const topArchGeo = new THREE.BoxGeometry(SCREEN_WIDTH + 2.3, 0.42, 0.52);
  const topArch = new THREE.Mesh(topArchGeo, goldTrimMat);
  topArch.position.set(0, SCREEN_CENTER_Y + SCREEN_HEIGHT * 0.5 + 0.56, PROSCENIUM_Z);
  prosceniumGroup.add(freezeStatic(topArch));

  const botArchGeo = new THREE.BoxGeometry(SCREEN_WIDTH + 2.3, 0.24, 0.48);
  const botArch = new THREE.Mesh(botArchGeo, goldTrimMat);
  botArch.position.set(0, SCREEN_CENTER_Y - SCREEN_HEIGHT * 0.5 - 0.42, PROSCENIUM_Z - 0.04);
  prosceniumGroup.add(freezeStatic(botArch));

  const pillarGeo = new THREE.BoxGeometry(0.68, 6.85, 0.72);
  const goldRibGeo = new THREE.BoxGeometry(0.15, 6.65, 0.78);
  [-1, 1].forEach((side) => {
    const pillar = new THREE.Mesh(pillarGeo, darkWoodMat);
    pillar.position.set(side * (SCREEN_WIDTH * 0.5 + 0.96), SCREEN_CENTER_Y - 0.14, PROSCENIUM_Z + 0.04);
    prosceniumGroup.add(freezeStatic(pillar));

    const goldRib = new THREE.Mesh(goldRibGeo, goldTrimMat);
    goldRib.position.set(side * (SCREEN_WIDTH * 0.5 + 0.64), SCREEN_CENTER_Y - 0.14, PROSCENIUM_Z + 0.08);
    prosceniumGroup.add(freezeStatic(goldRib));
  });

  // Illuminated Marquee Crest above Proscenium
  const marqueeMat = new THREE.MeshBasicMaterial({ map: marqueeTexture });
  const marqueeGeo = new THREE.PlaneGeometry(5.6, 0.88);
  const marqueeSign = new THREE.Mesh(marqueeGeo, marqueeMat);
  marqueeSign.position.set(0, SCREEN_CENTER_Y + SCREEN_HEIGHT * 0.5 + 1.26, PROSCENIUM_Z + 0.12);
  prosceniumGroup.add(freezeStatic(marqueeSign));

  const marqueeBackGeo = new THREE.BoxGeometry(5.85, 1.06, 0.2);
  const marqueeBacking = new THREE.Mesh(marqueeBackGeo, goldTrimMat);
  marqueeBacking.position.set(0, SCREEN_CENTER_Y + SCREEN_HEIGHT * 0.5 + 1.26, PROSCENIUM_Z);
  prosceniumGroup.add(freezeStatic(marqueeBacking));

  rootGroup.add(freezeStatic(prosceniumGroup));
  disposables.push(topArchGeo, botArchGeo, pillarGeo, goldRibGeo, marqueeMat, marqueeGeo, marqueeBackGeo);

  // Motorized Pleated Crimson Velvet Curtains
  const curtainHalfWidth = SCREEN_WIDTH * 0.55;
  const curtainHeight = SCREEN_HEIGHT + 0.88;
  const curtainPleats = isMobile ? 7 : isTablet ? 9 : 12;
  const curtainSegY = isMobile ? 2 : 6;
  const curtainGeo = buildPleatedCurtainGeometry(curtainHalfWidth, curtainHeight, curtainPleats, curtainSegY);
  const CURTAIN_Z = PROSCENIUM_Z + 0.16;
  const CURTAIN_OUTER_X = SCREEN_WIDTH * 0.5 + 0.62;

  const leftCurtainPivot = new THREE.Group();
  leftCurtainPivot.position.set(-CURTAIN_OUTER_X, SCREEN_CENTER_Y + 0.04, CURTAIN_Z);
  const leftCurtainMesh = new THREE.Mesh(curtainGeo, curtainMat);
  leftCurtainMesh.position.x = curtainHalfWidth * 0.5;
  leftCurtainPivot.add(freezeStatic(leftCurtainMesh));
  rootGroup.add(leftCurtainPivot);

  const rightCurtainPivot = new THREE.Group();
  rightCurtainPivot.position.set(CURTAIN_OUTER_X, SCREEN_CENTER_Y + 0.04, CURTAIN_Z);
  const rightCurtainMesh = new THREE.Mesh(curtainGeo, curtainMat);
  rightCurtainMesh.position.x = -curtainHalfWidth * 0.5;
  rightCurtainPivot.add(freezeStatic(rightCurtainMesh));
  rootGroup.add(rightCurtainPivot);

  const valanceGeo = buildPleatedCurtainGeometry(SCREEN_WIDTH + 1.9, 0.88, isMobile ? 12 : 22, isMobile ? 2 : 4);
  const valanceMesh = new THREE.Mesh(valanceGeo, curtainMat);
  valanceMesh.position.set(0, SCREEN_CENTER_Y + SCREEN_HEIGHT * 0.5 + 0.34, CURTAIN_Z + 0.32);
  rootGroup.add(freezeStatic(valanceMesh));

  const goldFringeGeo = new THREE.BoxGeometry(SCREEN_WIDTH + 1.92, 0.07, 0.12);
  const goldFringe = new THREE.Mesh(goldFringeGeo, goldTrimMat);
  goldFringe.position.set(0, SCREEN_CENTER_Y + SCREEN_HEIGHT * 0.5 - 0.1, CURTAIN_Z + 0.42);
  rootGroup.add(freezeStatic(goldFringe));

  disposables.push(curtainGeo, valanceGeo, goldFringeGeo);

  let lastOpenAmount = -1;
  function updateCurtains(openAmount) {
    if (Math.abs(openAmount - lastOpenAmount) < 0.0004) return;
    lastOpenAmount = openAmount;
    const scaleX = THREE.MathUtils.lerp(1.02, 0.095, openAmount);
    leftCurtainPivot.scale.x = scaleX;
    rightCurtainPivot.scale.x = scaleX;
  }

  function activateLiveVideoTexture() {
    if (!video || !videoTexture || usingLiveVideoTex) return false;
    if (video.readyState >= 2) {
      screenMat.map = videoTexture;
      screenMat.needsUpdate = true;
      usingLiveVideoTex = true;
      return true;
    }
    return false;
  }

  function setVideoAspect(videoW, videoH, titleText, aspectLabel) {
    if (!videoW || !videoH) return;
    const ratio = videoW / videoH;
    if (ratio < BASE_SCREEN_ASPECT) {
      screenMesh.scale.set(THREE.MathUtils.clamp(ratio / BASE_SCREEN_ASPECT, 0.25, 1.0), 1, 1);
    } else {
      screenMesh.scale.set(1, THREE.MathUtils.clamp(BASE_SCREEN_ASPECT / ratio, 0.4, 1.0), 1);
    }
    drawMarqueeCrest(titleText, aspectLabel);
  }

  let activeSelectionToken = 0;
  function setMovie(movie, aspectLabel, token) {
    activeSelectionToken = token;
    usingLiveVideoTex = false;
    screenMesh.scale.set(1, 1, 1);
    drawMarqueeCrest(movie.title, aspectLabel);

    if (movie.poster) {
      drawScreenTitleCard(movie.title, 'Loading movie poster & feature…');
      screenMat.map = titleCardTexture;
      screenMat.needsUpdate = true;
      posterLoader.load(
        movie.poster,
        (loadedTex) => {
          if (token !== activeSelectionToken) {
            loadedTex.dispose();
            return;
          }
          loadedTex.colorSpace = THREE.SRGBColorSpace;
          if (activePosterTexture && activePosterTexture !== defaultPosterTex) {
            activePosterTexture.dispose();
          }
          activePosterTexture = loadedTex;
          if (!usingLiveVideoTex) {
            screenMat.map = loadedTex;
            screenMat.needsUpdate = true;
          }
        },
        undefined,
        () => {}
      );
    } else {
      drawScreenTitleCard(movie.title, `${movie.sourceLabel || 'Videos'} • Ready to play`);
      screenMat.map = titleCardTexture;
      screenMat.needsUpdate = true;
    }
  }

  function dispose() {
    if (activePosterTexture && activePosterTexture !== defaultPosterTex) {
      try { activePosterTexture.dispose(); } catch (_) {}
    }
    for (const d of disposables) {
      try { if (d && typeof d.dispose === 'function') d.dispose(); } catch (_) {}
    }
  }

  rootGroup.userData.controller = {
    screenMesh,
    screenMat,
    videoTexture,
    updateCurtains,
    activateLiveVideoTexture,
    setVideoAspect,
    setMovie,
    drawMarqueeCrest,
    isUsingLiveVideoTexture: () => usingLiveVideoTex,
    dispose
  };

  return rootGroup;
}
