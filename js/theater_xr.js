/**
 * Calm Chess Computers & Games — WebXR Grand Cinema Theater
 * Interactive 3D & WebXR (VR + AR) movie theater showcasing videos/luma_short.mp4
 * on a curved 2.40:1 CinemaScope screen with dynamic screen bounce lighting,
 * motorized velvet curtains, stadium seating, volumetric projector beam,
 * spatial VR laser controls, and an embedded 2D player fallback.
 */

import * as THREE from 'three';

(function initWebXRTheater() {
  'use strict';

  // ---------------------------------------------------------------------------
  // DOM References
  // ---------------------------------------------------------------------------
  const canvas = document.getElementById('xrTheaterCanvas');
  const stageEl = document.getElementById('theaterStage');
  const video = document.getElementById('theaterVideo');
  const featureOverlay = document.getElementById('featureOverlay');
  const toastEl = document.getElementById('cinemaToast');

  const xrStatusPill = document.getElementById('xrStatusPill');
  const xrStatusText = document.getElementById('xrStatusText');
  const enterVrBtn = document.getElementById('enterVrBtn');
  const enterArBtn = document.getElementById('enterArBtn');
  const overlayVrBtn = document.getElementById('overlayVrBtn');
  const overlay2dBtn = document.getElementById('overlay2dBtn');
  const toggle2dBtn = document.getElementById('toggle2dBtn');
  const toggle2dLabel = document.getElementById('toggle2dLabel');

  const bigPlayBtn = document.getElementById('bigPlayBtn');
  const playPauseBtn = document.getElementById('playPauseBtn');
  const playIcon = document.getElementById('playIcon');
  const pauseIcon = document.getElementById('pauseIcon');
  const playPauseText = document.getElementById('playPauseText');
  const rewindBtn = document.getElementById('rewindBtn');
  const forwardBtn = document.getElementById('forwardBtn');
  const muteBtn = document.getElementById('muteBtn');
  const volOnIcon = document.getElementById('volOnIcon');
  const volOffIcon = document.getElementById('volOffIcon');
  const volumeSlider = document.getElementById('volumeSlider');
  const loopBtn = document.getElementById('loopBtn');
  const speedSelect = document.getElementById('speedSelect');
  const seekSlider = document.getElementById('seekSlider');
  const currentTimeLabel = document.getElementById('currentTimeLabel');
  const durationLabel = document.getElementById('durationLabel');

  const seatSelect = document.getElementById('seatSelect');
  const lightsBtn = document.getElementById('lightsBtn');
  const lightsLabel = document.getElementById('lightsLabel');
  const curtainsBtn = document.getElementById('curtainsBtn');
  const recenterBtn = document.getElementById('recenterBtn');
  const fullscreenBtn = document.getElementById('fullscreenBtn');
  const helpDialogBtn = document.getElementById('helpDialogBtn');
  const closeHelpDialogBtn = document.getElementById('closeHelpDialogBtn');
  const helpDialog = document.getElementById('theaterHelpDialog');

  if (!canvas || !video) return;

  // ---------------------------------------------------------------------------
  // State
  // ---------------------------------------------------------------------------
  const prefersReducedMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const SEATS = {
    prime: {
      label: 'Prime Row D',
      pos: new THREE.Vector3(0, 2.38, 0.85),
      vrFloorPos: new THREE.Vector3(0, 0.92, 0.85),
      lookAt: new THREE.Vector3(0, 3.85, -9.4)
    },
    front: {
      label: 'Front Row A',
      pos: new THREE.Vector3(0, 1.56, -3.55),
      vrFloorPos: new THREE.Vector3(0, 0.16, -3.55),
      lookAt: new THREE.Vector3(0, 3.92, -9.4)
    },
    balcony: {
      label: 'VIP Balcony',
      pos: new THREE.Vector3(0, 5.45, 5.85),
      vrFloorPos: new THREE.Vector3(0, 4.05, 5.85),
      lookAt: new THREE.Vector3(0, 3.65, -9.4)
    },
    booth: {
      label: 'Projection View',
      pos: new THREE.Vector3(0, 6.45, 8.65),
      vrFloorPos: new THREE.Vector3(0, 5.05, 8.65),
      lookAt: new THREE.Vector3(0, 3.45, -9.4)
    }
  };
  const SEAT_KEYS = Object.keys(SEATS);

  const LIGHT_MODES = ['auto', 'dim', 'bright'];
  let currentLightModeIdx = 0; // 'auto'
  let currentSeatKey = 'prime';
  let curtainsOpenTarget = 0.24; // Partially open pre-show framing
  let curtainsManualOverride = null; // null = auto with playback
  let curtainsCurrent = 0.24;
  let houseLightsCurrent = 0.78;
  let is2DMode = false;
  let isSeeking = false;
  let hasStartedOnce = false;
  let hudIdleTimer = null;
  let toastTimer = null;
  let isInXR = false;
  let xrModeType = null; // 'vr' | 'ar' | null
  let activeXrSession = null;

  // Video defaults
  video.loop = true;
  video.volume = 0.9;
  video.muted = false;
  video.playsInline = true;

  // Helper: Toast Notification
  function showToast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove('is-visible');
    }, 2200);
  }

  // Helper: Format MM:SS
  function formatTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return '0:00';
    const total = Math.floor(sec);
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  }

  // Helper: Wake HUD & schedule auto-hide during playback
  function wakeHud() {
    document.body.classList.remove('hud-idle');
    clearTimeout(hudIdleTimer);
    if (!video.paused && !is2DMode && !isInXR && !(helpDialog && helpDialog.open)) {
      hudIdleTimer = setTimeout(() => {
        if (!video.paused && !is2DMode && !isSeeking) {
          document.body.classList.add('hud-idle');
        }
      }, 3600);
    }
  }

  // ---------------------------------------------------------------------------
  // WebGL Renderer Setup (graceful fallback to 2D Theater Player if unavailable)
  // ---------------------------------------------------------------------------
  let renderer = null;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance'
    });
  } catch (err) {
    console.warn('[TheaterXR] WebGL unavailable; activating 2D theater player fallback.', err);
  }

  function apply2DMode(enable, announce = false) {
    is2DMode = Boolean(enable);
    document.body.classList.toggle('mode-2d', is2DMode);
    if (is2DMode) {
      video.controls = true;
      video.removeAttribute('tabindex');
      video.removeAttribute('aria-hidden');
      document.body.classList.remove('hud-idle');
      if (featureOverlay) featureOverlay.classList.add('is-hidden');
    } else {
      video.controls = false;
      video.setAttribute('tabindex', '-1');
      video.setAttribute('aria-hidden', 'true');
      if (!hasStartedOnce && video.paused && featureOverlay) {
        featureOverlay.classList.remove('is-hidden');
      }
      wakeHud();
    }
    if (toggle2dBtn) toggle2dBtn.setAttribute('aria-pressed', String(is2DMode));
    if (toggle2dBtn) toggle2dBtn.classList.toggle('is-active', is2DMode);
    if (toggle2dLabel) toggle2dLabel.textContent = is2DMode ? '3D Theater' : '2D Player';
    if (announce) {
      showToast(is2DMode ? 'Switched to 2D Cinema Player' : 'Returned to 3D WebXR Theater');
    }
  }

  // Initialize video accessibility attributes for 3D mode
  video.controls = false;
  video.setAttribute('tabindex', '-1');
  video.setAttribute('aria-hidden', 'true');

  if (!renderer) {
    if (xrStatusText) xrStatusText.textContent = '2D Cinema Mode';
    apply2DMode(true, false);
    bindCommonControls(null);
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.xr.enabled = true;
  renderer.xr.setReferenceSpaceType('local-floor');

  // ---------------------------------------------------------------------------
  // Scene, Camera Rig & Auditorium Lighting
  // ---------------------------------------------------------------------------
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x06040a);
  scene.fog = new THREE.FogExp2(0x07050c, 0.018);

  const camera = new THREE.PerspectiveCamera(
    54,
    window.innerWidth / Math.max(window.innerHeight, 1),
    0.08,
    90
  );

  const cameraRig = new THREE.Group();
  cameraRig.name = 'TheaterCameraRig';
  cameraRig.add(camera);
  scene.add(cameraRig);

  // Desktop/Mobile smooth look-around orientation offsets
  let lookYaw = 0;
  let lookPitch = 0;
  let targetLookYaw = 0;
  let targetLookPitch = 0;
  const currentCamPos = SEATS[currentSeatKey].pos.clone();
  const currentLookTarget = SEATS[currentSeatKey].lookAt.clone();
  function updateResponsiveCameraFov() {
    const aspect = window.innerWidth / Math.max(window.innerHeight, 1);
    camera.aspect = aspect;
    // Keep the full 2.40:1 CinemaScope screen cleanly framed even on narrow portrait phones
    if (aspect < 1.25) {
      const targetHalfW = 7.4;
      const dist = 10.6;
      const hFovRad = 2 * Math.atan(targetHalfW / dist);
      const vFovRad = 2 * Math.atan(Math.tan(hFovRad * 0.5) / Math.max(aspect, 0.42));
      camera.fov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(vFovRad), 54, 92);
    } else {
      camera.fov = 54;
    }
    camera.updateProjectionMatrix();
  }
  updateResponsiveCameraFov();
  camera.position.copy(currentCamPos);
  camera.lookAt(currentLookTarget);

  // Root groups so AR mode can cleanly hide room enclosure while keeping screen
  const auditoriumShellGroup = new THREE.Group();
  auditoriumShellGroup.name = 'AuditoriumShell';
  scene.add(auditoriumShellGroup);

  const screenAssemblyGroup = new THREE.Group();
  screenAssemblyGroup.name = 'ScreenAssembly';
  scene.add(screenAssemblyGroup);

  // ---------------------------------------------------------------------------
  // Procedural Texture Generators (Velvet, Carpet, Wood, Ceiling Coffer, Marquee)
  // ---------------------------------------------------------------------------
  function createVelvetTexture(baseHex, ribHex) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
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

    // Subtle fabric grain
    for (let i = 0; i < 1600; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.05)';
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createCinemaCarpetTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#2d0710';
    ctx.fillRect(0, 0, 256, 256);

    // Classic Art-Deco geometric gold diamond pattern
    ctx.strokeStyle = 'rgba(218, 168, 56, 0.28)';
    ctx.lineWidth = 2;
    const step = 64;
    for (let y = 0; y <= 256; y += step) {
      for (let x = 0; x <= 256; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, y - 22);
        ctx.lineTo(x + 22, y);
        ctx.lineTo(x, y + 22);
        ctx.lineTo(x - 22, y);
        ctx.closePath();
        ctx.stroke();

        ctx.fillStyle = 'rgba(130, 16, 36, 0.45)';
        ctx.beginPath();
        ctx.arc(x, y, 6, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(7, 9);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createAcousticWallTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#2d1220';
    ctx.fillRect(0, 0, 256, 256);

    for (let y = 0; y < 256; y += 8) {
      ctx.fillStyle = y % 16 === 0 ? 'rgba(255,205,150,0.05)' : 'rgba(0,0,0,0.18)';
      ctx.fillRect(0, y, 256, 4);
    }

    // Subtle damask vertical sheen
    const grad = ctx.createLinearGradient(0, 0, 256, 0);
    grad.addColorStop(0, 'rgba(0,0,0,0.22)');
    grad.addColorStop(0.5, 'rgba(155, 32, 54, 0.22)');
    grad.addColorStop(1, 'rgba(0,0,0,0.22)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 2);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createMarqueeCrestTexture() {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 160;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#18080f';
    ctx.fillRect(0, 0, 1024, 160);

    // Ornate Art-Deco gold frame
    ctx.strokeStyle = '#ffd700';
    ctx.lineWidth = 6;
    ctx.strokeRect(12, 12, 1000, 136);
    ctx.strokeStyle = 'rgba(255, 215, 0, 0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(22, 22, 980, 116);

    // Marquee bulbs along top & bottom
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

    ctx.fillStyle = '#f5e6c4';
    ctx.font = '600 24px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('NOW SHOWING  •  LUMA SHORT  •  2.40:1 SCOPE', 512, 114);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createExitSignTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 112;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#0c1b12';
    ctx.fillRect(0, 0, 256, 112);
    ctx.strokeStyle = '#1f5a38';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, 248, 104);
    ctx.fillStyle = '#34d399';
    ctx.font = '800 58px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('EXIT', 128, 59);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createSoftGlowSpriteTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255, 240, 200, 1)');
    g.addColorStop(0.35, 'rgba(255, 200, 110, 0.45)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // Shared Theater Materials
  const velvetTex = createVelvetTexture('#6e0b1b', 'rgba(165, 24, 48, 0.55)');
  velvetTex.repeat.set(3, 1);

  const curtainMat = new THREE.MeshStandardMaterial({
    map: velvetTex,
    color: 0xc21b33,
    roughness: 0.86,
    metalness: 0.05,
    side: THREE.DoubleSide
  });

  const seatVelvetMat = new THREE.MeshStandardMaterial({
    color: 0x871024,
    roughness: 0.88,
    metalness: 0.04
  });

  const darkWoodMat = new THREE.MeshStandardMaterial({
    color: 0x3b1f1a,
    roughness: 0.48,
    metalness: 0.14
  });

  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xd9a83c,
    roughness: 0.3,
    metalness: 0.82
  });

  const blackMaskMat = new THREE.MeshStandardMaterial({
    color: 0x070609,
    roughness: 0.95,
    metalness: 0.02
  });

  const wallMat = new THREE.MeshStandardMaterial({
    map: createAcousticWallTexture(),
    roughness: 0.9,
    metalness: 0.05
  });

  const carpetMat = new THREE.MeshStandardMaterial({
    map: createCinemaCarpetTexture(),
    roughness: 0.94,
    metalness: 0.02
  });

  const ceilingMat = new THREE.MeshStandardMaterial({
    color: 0x110a16,
    roughness: 0.92,
    metalness: 0.06
  });

  // ---------------------------------------------------------------------------
  // Curved 2.40:1 CinemaScope Projection Screen + VideoTexture
  // ---------------------------------------------------------------------------
  const SCREEN_WIDTH = 11.76;
  const SCREEN_HEIGHT = 4.9; // 11.76 / 4.9 = 2.40 (exact 1920x800 aspect!)
  const SCREEN_CURVE_RADIUS = 19.5;
  const SCREEN_CENTER_Y = 3.85;
  const SCREEN_Z = -9.25;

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

  // VideoTexture + PosterTexture
  const videoTexture = new THREE.VideoTexture(video);
  videoTexture.colorSpace = THREE.SRGBColorSpace;
  videoTexture.minFilter = THREE.LinearFilter;
  videoTexture.magFilter = THREE.LinearFilter;
  videoTexture.generateMipmaps = false;

  const posterTexture = new THREE.TextureLoader().load('videos/luma_short_poster.jpg');
  posterTexture.colorSpace = THREE.SRGBColorSpace;

  let usingLiveVideoTex = false;

  const screenMat = new THREE.MeshBasicMaterial({
    map: posterTexture,
    toneMapped: false
  });

  const screenGeo = buildCurvedScreenGeometry(SCREEN_WIDTH, SCREEN_HEIGHT, SCREEN_CURVE_RADIUS);
  const screenMesh = new THREE.Mesh(screenGeo, screenMat);
  screenMesh.position.set(0, SCREEN_CENTER_Y, SCREEN_Z);
  screenMesh.name = 'CinemaScreen';
  screenAssemblyGroup.add(screenMesh);

  // Curved Black Masking Backing Frame slightly behind screen
  const backingGeo = buildCurvedScreenGeometry(
    SCREEN_WIDTH + 0.72,
    SCREEN_HEIGHT + 0.64,
    SCREEN_CURVE_RADIUS + 0.08,
    36,
    4
  );
  const backingMesh = new THREE.Mesh(backingGeo, blackMaskMat);
  backingMesh.position.set(0, SCREEN_CENTER_Y, SCREEN_Z - 0.1);
  screenAssemblyGroup.add(backingMesh);

  // Ornate Gilded Proscenium Frame around Screen (placed cleanly ahead of screen curve max Z +0.91m)
  const PROSCENIUM_Z = SCREEN_Z + 1.08;
  const prosceniumGroup = new THREE.Group();
  const topArch = new THREE.Mesh(new THREE.BoxGeometry(SCREEN_WIDTH + 2.3, 0.42, 0.52), goldTrimMat);
  topArch.position.set(0, SCREEN_CENTER_Y + SCREEN_HEIGHT * 0.5 + 0.56, PROSCENIUM_Z);
  prosceniumGroup.add(topArch);

  const botArch = new THREE.Mesh(new THREE.BoxGeometry(SCREEN_WIDTH + 2.3, 0.24, 0.48), goldTrimMat);
  botArch.position.set(0, SCREEN_CENTER_Y - SCREEN_HEIGHT * 0.5 - 0.42, PROSCENIUM_Z - 0.04);
  prosceniumGroup.add(botArch);

  [-1, 1].forEach((side) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.68, 6.85, 0.72), darkWoodMat);
    pillar.position.set(side * (SCREEN_WIDTH * 0.5 + 0.96), SCREEN_CENTER_Y - 0.14, PROSCENIUM_Z + 0.04);
    prosceniumGroup.add(pillar);

    const goldRib = new THREE.Mesh(new THREE.BoxGeometry(0.15, 6.65, 0.78), goldTrimMat);
    goldRib.position.set(side * (SCREEN_WIDTH * 0.5 + 0.64), SCREEN_CENTER_Y - 0.14, PROSCENIUM_Z + 0.08);
    prosceniumGroup.add(goldRib);
  });

  // Illuminated Marquee Crest above Proscenium
  const marqueeMat = new THREE.MeshBasicMaterial({
    map: createMarqueeCrestTexture()
  });
  const marqueeSign = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 0.88), marqueeMat);
  marqueeSign.position.set(0, SCREEN_CENTER_Y + SCREEN_HEIGHT * 0.5 + 1.26, PROSCENIUM_Z + 0.12);
  prosceniumGroup.add(marqueeSign);

  const marqueeBacking = new THREE.Mesh(new THREE.BoxGeometry(5.85, 1.06, 0.2), goldTrimMat);
  marqueeBacking.position.set(0, SCREEN_CENTER_Y + SCREEN_HEIGHT * 0.5 + 1.26, PROSCENIUM_Z);
  prosceniumGroup.add(marqueeBacking);

  screenAssemblyGroup.add(prosceniumGroup);

  // ---------------------------------------------------------------------------
  // Motorized Pleated Crimson Velvet Stage Curtains
  // ---------------------------------------------------------------------------
  function buildPleatedCurtainGeometry(width, height, pleats = 14) {
    const geo = new THREE.PlaneGeometry(width, height, pleats * 4, 8);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const u = (pos.getX(i) + width * 0.5) / width;
      const zWave = Math.sin(u * pleats * Math.PI * 2) * 0.12;
      pos.setZ(i, zWave);
    }
    geo.computeVertexNormals();
    return geo;
  }

  const curtainHalfWidth = SCREEN_WIDTH * 0.55;
  const curtainHeight = SCREEN_HEIGHT + 0.88;
  const curtainGeo = buildPleatedCurtainGeometry(curtainHalfWidth, curtainHeight, 12);
  const CURTAIN_Z = PROSCENIUM_Z + 0.16;
  const CURTAIN_OUTER_X = SCREEN_WIDTH * 0.5 + 0.62;

  const leftCurtainPivot = new THREE.Group();
  leftCurtainPivot.position.set(-CURTAIN_OUTER_X, SCREEN_CENTER_Y + 0.04, CURTAIN_Z);
  const leftCurtainMesh = new THREE.Mesh(curtainGeo, curtainMat);
  leftCurtainMesh.position.x = curtainHalfWidth * 0.5;
  leftCurtainPivot.add(leftCurtainMesh);
  screenAssemblyGroup.add(leftCurtainPivot);

  const rightCurtainPivot = new THREE.Group();
  rightCurtainPivot.position.set(CURTAIN_OUTER_X, SCREEN_CENTER_Y + 0.04, CURTAIN_Z);
  const rightCurtainMesh = new THREE.Mesh(curtainGeo, curtainMat);
  rightCurtainMesh.position.x = -curtainHalfWidth * 0.5;
  rightCurtainPivot.add(rightCurtainMesh);
  screenAssemblyGroup.add(rightCurtainPivot);

  // Upper Velvet Valance / Pelmet + Gold Fringe
  const valanceGeo = buildPleatedCurtainGeometry(SCREEN_WIDTH + 1.9, 0.88, 22);
  const valanceMesh = new THREE.Mesh(valanceGeo, curtainMat);
  valanceMesh.position.set(0, SCREEN_CENTER_Y + SCREEN_HEIGHT * 0.5 + 0.34, CURTAIN_Z + 0.16);
  screenAssemblyGroup.add(valanceMesh);

  const goldFringe = new THREE.Mesh(new THREE.BoxGeometry(SCREEN_WIDTH + 1.92, 0.07, 0.12), goldTrimMat);
  goldFringe.position.set(0, SCREEN_CENTER_Y + SCREEN_HEIGHT * 0.5 - 0.1, CURTAIN_Z + 0.22);
  screenAssemblyGroup.add(goldFringe);

  function updateCurtains(openAmount) {
    // openAmount: 0 = fully closed over screen, 1 = gathered neatly outside the screen borders
    const scaleX = THREE.MathUtils.lerp(1.02, 0.095, openAmount);
    leftCurtainPivot.scale.x = scaleX;
    rightCurtainPivot.scale.x = scaleX;
  }
  updateCurtains(curtainsCurrent);

  // ---------------------------------------------------------------------------
  // Auditorium Shell: Stage Apron, Sloped Floor, Walls, Sconces, Ceiling & Booth
  // ---------------------------------------------------------------------------
  const ROOM_W = 18.4;
  const ROOM_H = 9.6;
  const ROOM_D = 22.0;

  // Stage Deck Apron under screen
  const stageDeck = new THREE.Mesh(new THREE.BoxGeometry(15.6, 1.05, 3.8), darkWoodMat);
  stageDeck.position.set(0, 0.525, -8.35);
  auditoriumShellGroup.add(stageDeck);

  const stageLipGold = new THREE.Mesh(new THREE.BoxGeometry(15.66, 0.09, 0.12), goldTrimMat);
  stageLipGold.position.set(0, 1.02, -6.44);
  auditoriumShellGroup.add(stageLipGold);

  // Stage Footlight Housings
  const footlightMat = new THREE.MeshBasicMaterial({ color: 0xffd27d });
  for (let i = -3; i <= 3; i++) {
    const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.18, 10, 1, false, 0, Math.PI), goldTrimMat);
    hood.rotation.z = Math.PI * 0.5;
    hood.position.set(i * 1.85, 1.09, -6.72);
    auditoriumShellGroup.add(hood);

    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), footlightMat);
    bulb.position.set(i * 1.85, 1.1, -6.78);
    auditoriumShellGroup.add(bulb);
  }

  // Front Flat Floor + Sloped Stadium Seating Risers
  const frontFloor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, 5.4), carpetMat);
  frontFloor.rotation.x = -Math.PI * 0.5;
  frontFloor.position.set(0, 0.0, -7.2);
  auditoriumShellGroup.add(frontFloor);

  // Center Carpet Runner (deep crimson with gold edge trim)
  const runnerMat = new THREE.MeshStandardMaterial({ color: 0x620c1a, roughness: 0.92 });
  const centerRunner = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 5.4), runnerMat);
  centerRunner.rotation.x = -Math.PI * 0.5;
  centerRunner.position.set(0, 0.008, -7.2);
  auditoriumShellGroup.add(centerRunner);

  // Auditorium Side & Rear & Front Walls
  const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_D, ROOM_H), wallMat);
  leftWall.rotation.y = Math.PI * 0.5;
  leftWall.position.set(-ROOM_W * 0.5, ROOM_H * 0.5, 0.6);
  auditoriumShellGroup.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_D, ROOM_H), wallMat);
  rightWall.rotation.y = -Math.PI * 0.5;
  rightWall.position.set(ROOM_W * 0.5, ROOM_H * 0.5, 0.6);
  auditoriumShellGroup.add(rightWall);

  const frontWall = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, ROOM_H), wallMat);
  frontWall.position.set(0, ROOM_H * 0.5, -10.35);
  auditoriumShellGroup.add(frontWall);

  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, ROOM_H), wallMat);
  backWall.rotation.y = Math.PI;
  backWall.position.set(0, ROOM_H * 0.5, 11.4);
  auditoriumShellGroup.add(backWall);

  // Coffered Ceiling + Gilded Beams
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, ROOM_D), ceilingMat);
  ceiling.rotation.x = Math.PI * 0.5;
  ceiling.position.set(0, ROOM_H, 0.6);
  auditoriumShellGroup.add(ceiling);

  for (let z = -7.5; z <= 9.0; z += 3.3) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(ROOM_W, 0.32, 0.36), darkWoodMat);
    beam.position.set(0, ROOM_H - 0.16, z);
    auditoriumShellGroup.add(beam);

    const beamGold = new THREE.Mesh(new THREE.BoxGeometry(ROOM_W - 0.4, 0.06, 0.4), goldTrimMat);
    beamGold.position.set(0, ROOM_H - 0.33, z);
    auditoriumShellGroup.add(beamGold);
  }

  // Subtle Starlight Ceiling Dome Twinkle Points
  const starCount = 160;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    starPos[i * 3] = (Math.random() - 0.5) * (ROOM_W - 2.2);
    starPos[i * 3 + 1] = ROOM_H - 0.08;
    starPos[i * 3 + 2] = -8.2 + Math.random() * 17.5;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xffe9b0,
    size: 0.11,
    transparent: true,
    opacity: 0.55,
    depthWrite: false
  });
  const starCeiling = new THREE.Points(starGeo, starMat);
  auditoriumShellGroup.add(starCeiling);

  // Side Wall Pilasters & Art-Deco Frosted-Glass Sconces
  const sconceGlowMats = [];
  const sconceGlowTex = createSoftGlowSpriteTexture();
  const sconceSprites = [];

  for (let z = -6.2; z <= 8.2; z += 3.6) {
    [-1, 1].forEach((side) => {
      const wx = side * (ROOM_W * 0.5 - 0.18);

      // Mahogany fluted pilaster
      const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.36, ROOM_H, 0.64), darkWoodMat);
      pilaster.position.set(wx, ROOM_H * 0.5, z);
      auditoriumShellGroup.add(pilaster);

      // Gold capital
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.78), goldTrimMat);
      cap.position.set(wx, ROOM_H - 0.55, z);
      auditoriumShellGroup.add(cap);

      // Art-Deco Wall Sconce fixture
      const sx = side * (ROOM_W * 0.5 - 0.42);
      const sy = 4.65;
      const sconceBack = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.85, 0.34), goldTrimMat);
      sconceBack.position.set(sx, sy, z);
      auditoriumShellGroup.add(sconceBack);

      const shadeMat = new THREE.MeshStandardMaterial({
        color: 0xfff0c8,
        emissive: 0xffaa3b,
        emissiveIntensity: 1.4,
        roughness: 0.35
      });
      sconceGlowMats.push(shadeMat);

      const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.08, 0.58, 8), shadeMat);
      shade.position.set(sx - side * 0.12, sy + 0.04, z);
      auditoriumShellGroup.add(shade);

      const glowSpriteMat = new THREE.SpriteMaterial({
        map: sconceGlowTex,
        color: 0xffb347,
        transparent: true,
        opacity: 0.48,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const glowSprite = new THREE.Sprite(glowSpriteMat);
      glowSprite.position.set(sx - side * 0.22, sy + 0.14, z);
      glowSprite.scale.set(1.65, 1.65, 1);
      auditoriumShellGroup.add(glowSprite);
      sconceSprites.push(glowSpriteMat);
    });
  }

  // Subtle Architectural EXIT Signs near front side exits
  const exitTex = createExitSignTexture();
  const exitMat = new THREE.MeshBasicMaterial({ map: exitTex });
  [-1, 1].forEach((side) => {
    const exitSign = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.34), exitMat);
    exitSign.rotation.y = -side * Math.PI * 0.5;
    exitSign.position.set(side * (ROOM_W * 0.5 - 0.08), 3.15, -7.85);
    auditoriumShellGroup.add(exitSign);
  });

  // ---------------------------------------------------------------------------
  // Tiered Stadium Plush Velvet Seating (InstancedMesh for crisp 90fps VR!)
  // ---------------------------------------------------------------------------
  const ROW_COUNT = 6;
  const ROW_START_Z = -3.8;
  const ROW_STEP_Z = 1.56;
  const ROW_RISE_Y = 0.28;
  const SEAT_COLS = [-6.2, -5.0, -3.8, -2.6, -1.45, 1.45, 2.6, 3.8, 5.0, 6.2];

  // Build stepped floor risers & glowing amber aisle step strips
  const stepStripMat = new THREE.MeshBasicMaterial({ color: 0xffb84d });

  for (let r = 0; r < ROW_COUNT; r++) {
    const rowY = r * ROW_RISE_Y;
    const rowZ = ROW_START_Z + r * ROW_STEP_Z;

    const riser = new THREE.Mesh(
      new THREE.BoxGeometry(ROOM_W - 0.2, rowY + 0.26, ROW_STEP_Z + 0.06),
      carpetMat
    );
    riser.position.set(0, (rowY + 0.26) * 0.5 - 0.26, rowZ + 0.18);
    auditoriumShellGroup.add(riser);

    // Center crimson aisle carpet segment
    const aisleSeg = new THREE.Mesh(new THREE.PlaneGeometry(1.9, ROW_STEP_Z), runnerMat);
    aisleSeg.rotation.x = -Math.PI * 0.5;
    aisleSeg.position.set(0, rowY + 0.012, rowZ + 0.18);
    auditoriumShellGroup.add(aisleSeg);

    // Warm LED aisle edge markers
    [-0.95, 0.95].forEach((ax) => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.025, 0.55), stepStripMat);
      strip.position.set(ax, rowY + 0.015, rowZ - ROW_STEP_Z * 0.34);
      auditoriumShellGroup.add(strip);
    });
  }

  // VIP Balcony Deck & Curved Balustrade
  const balconyDeck = new THREE.Mesh(new THREE.BoxGeometry(ROOM_W - 0.2, 0.48, 6.4), darkWoodMat);
  balconyDeck.position.set(0, 3.82, 8.2);
  auditoriumShellGroup.add(balconyDeck);

  const balconyRailWood = new THREE.Mesh(new THREE.BoxGeometry(ROOM_W - 0.6, 0.72, 0.22), darkWoodMat);
  balconyRailWood.position.set(0, 4.42, 5.08);
  auditoriumShellGroup.add(balconyRailWood);

  const balconyRailGold = new THREE.Mesh(new THREE.BoxGeometry(ROOM_W - 0.5, 0.09, 0.28), goldTrimMat);
  balconyRailGold.position.set(0, 4.82, 5.08);
  auditoriumShellGroup.add(balconyRailGold);

  // Collect all seat transforms (6 main rows + 2 VIP balcony rows)
  const seatTransforms = [];
  for (let r = 0; r < ROW_COUNT; r++) {
    const y = r * ROW_RISE_Y;
    const z = ROW_START_Z + r * ROW_STEP_Z;
    for (const x of SEAT_COLS) {
      seatTransforms.push({ x, y, z });
    }
  }
  const BALCONY_COLS = [-5.4, -4.1, -2.8, -1.5, 1.5, 2.8, 4.1, 5.4];
  for (let br = 0; br < 2; br++) {
    const y = 4.06 + br * 0.34;
    const z = 5.95 + br * 1.55;
    for (const x of BALCONY_COLS) {
      seatTransforms.push({ x, y, z });
    }
  }

  // Instanced Plush Theater Chair Parts (cushion, backrest, armrests, base)
  const seatCount = seatTransforms.length;
  const seatCushionInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.74, 0.18, 0.62), seatVelvetMat, seatCount);
  const seatBackInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.76, 0.88, 0.16), seatVelvetMat, seatCount);
  const seatArmLInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.11, 0.34, 0.62), darkWoodMat, seatCount);
  const seatArmRInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.11, 0.34, 0.62), darkWoodMat, seatCount);
  const seatPedestalInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.46, 0.34, 0.34), blackMaskMat, seatCount);
  const seatHeadGoldInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.72, 0.04, 0.17), goldTrimMat, seatCount);

  const dummy = new THREE.Object3D();
  seatTransforms.forEach((st, idx) => {
    const yawToScreen = Math.atan2(-st.x, 12.5) * 0.28;

    dummy.position.set(st.x, st.y + 0.42, st.z);
    dummy.rotation.set(0, yawToScreen, 0);
    dummy.updateMatrix();
    seatCushionInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(st.x, st.y + 0.82, st.z + 0.28);
    dummy.rotation.set(-0.14, yawToScreen, 0);
    dummy.updateMatrix();
    seatBackInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(st.x, st.y + 1.26, st.z + 0.34);
    dummy.rotation.set(-0.14, yawToScreen, 0);
    dummy.updateMatrix();
    seatHeadGoldInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(st.x - 0.41, st.y + 0.56, st.z + 0.02);
    dummy.rotation.set(0, yawToScreen, 0);
    dummy.updateMatrix();
    seatArmLInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(st.x + 0.41, st.y + 0.56, st.z + 0.02);
    dummy.rotation.set(0, yawToScreen, 0);
    dummy.updateMatrix();
    seatArmRInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(st.x, st.y + 0.17, st.z + 0.04);
    dummy.rotation.set(0, yawToScreen, 0);
    dummy.updateMatrix();
    seatPedestalInst.setMatrixAt(idx, dummy.matrix);
  });

  auditoriumShellGroup.add(
    seatCushionInst,
    seatBackInst,
    seatArmLInst,
    seatArmRInst,
    seatPedestalInst,
    seatHeadGoldInst
  );

  // ---------------------------------------------------------------------------
  // Rear Projection Booth & Volumetric Cinema Light Beam + Dust Motes
  // ---------------------------------------------------------------------------
  const boothWindowFrame = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.95, 0.25), goldTrimMat);
  boothWindowFrame.position.set(0, 7.15, 11.24);
  auditoriumShellGroup.add(boothWindowFrame);

  const boothGlassMat = new THREE.MeshBasicMaterial({ color: 0xffe9c2 });
  const boothGlass = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.68), boothGlassMat);
  boothGlass.rotation.y = Math.PI;
  boothGlass.position.set(0, 7.15, 11.1);
  auditoriumShellGroup.add(boothGlass);

  // Volumetric Projector Beam Cone from booth (0, 7.15, 10.9) to screen (0, 3.85, -9.2)
  const beamStart = new THREE.Vector3(0, 7.12, 10.95);
  const beamEnd = new THREE.Vector3(0, SCREEN_CENTER_Y, SCREEN_Z + 0.15);
  const beamVec = new THREE.Vector3().subVectors(beamEnd, beamStart);
  const beamLen = beamVec.length();

  const beamGeo = new THREE.CylinderGeometry(0.28, 3.9, beamLen, 24, 1, true);
  // Orient cylinder along Z axis from start to end
  beamGeo.translate(0, -beamLen * 0.5, 0);
  beamGeo.rotateX(-Math.PI * 0.5);

  const beamMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(0xfff1d6) },
      uOpacity: { value: 0.065 },
      uTime: { value: 0 }
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        float edgeFade = pow(abs(dot(vNormalView, vViewDir)), 1.6);
        float lengthFade = smoothstep(0.0, 0.18, vUv.y) * smoothstep(1.0, 0.12, vUv.y);
        float shimmer = 0.88 + 0.12 * sin(vUv.y * 18.0 - uTime * 2.4 + vUv.x * 6.2831);
        float alpha = edgeFade * lengthFade * uOpacity * shimmer;
        gl_FragColor = vec4(uColor, alpha);
      }
    `
  });

  const projectorBeam = new THREE.Mesh(beamGeo, beamMat);
  projectorBeam.position.copy(beamStart);
  projectorBeam.lookAt(beamEnd);
  auditoriumShellGroup.add(projectorBeam);

  // Subtle Dust Motes drifting through the Projector Beam
  const moteCount = 95;
  const motePositions = new Float32Array(moteCount * 3);
  const motePhases = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    const t = Math.random();
    const spread = THREE.MathUtils.lerp(0.35, 3.8, t);
    motePositions[i * 3] = (Math.random() - 0.5) * spread * 2;
    motePositions[i * 3 + 1] = THREE.MathUtils.lerp(beamStart.y, beamEnd.y, t) + (Math.random() - 0.5) * spread * 0.7;
    motePositions[i * 3 + 2] = THREE.MathUtils.lerp(beamStart.z, beamEnd.z, t);
    motePhases[i] = Math.random() * Math.PI * 2;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const moteMat = new THREE.PointsMaterial({
    map: sconceGlowTex,
    color: 0xffe4b8,
    size: 0.12,
    transparent: true,
    opacity: 0.28,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const dustMotes = new THREE.Points(moteGeo, moteMat);
  auditoriumShellGroup.add(dustMotes);

  // ---------------------------------------------------------------------------
  // Theater Lighting Rig: House Sconces + Dynamic Real-Time Screen Bounce Lights
  // ---------------------------------------------------------------------------
  const ambientLight = new THREE.HemisphereLight(0xffe1b8, 0x1a0b16, 0.62);
  scene.add(ambientLight);

  const houseLightLeft = new THREE.PointLight(0xffb562, 16, 20, 1.4);
  houseLightLeft.position.set(-7.6, 5.2, -1.2);
  auditoriumShellGroup.add(houseLightLeft);

  const houseLightRight = new THREE.PointLight(0xffb562, 16, 20, 1.4);
  houseLightRight.position.set(7.6, 5.2, -1.2);
  auditoriumShellGroup.add(houseLightRight);

  const houseLightRear = new THREE.PointLight(0xffaa52, 14, 18, 1.4);
  houseLightRear.position.set(0, 7.6, 6.2);
  auditoriumShellGroup.add(houseLightRear);

  const stageUplight = new THREE.PointLight(0xffcc70, 9, 14, 1.5);
  stageUplight.position.set(0, 1.5, -6.7);
  auditoriumShellGroup.add(stageUplight);

  // Dynamic Screen Bounce Lights (color-sampled live from the playing video!)
  const screenBounceCenter = new THREE.PointLight(0x9fc8ff, 12, 26, 1.25);
  screenBounceCenter.position.set(0, SCREEN_CENTER_Y, SCREEN_Z + 2.4);
  screenAssemblyGroup.add(screenBounceCenter);

  const screenBounceLeft = new THREE.PointLight(0x88b4f0, 7, 16, 1.4);
  screenBounceLeft.position.set(-4.4, SCREEN_CENTER_Y, SCREEN_Z + 1.8);
  screenAssemblyGroup.add(screenBounceLeft);

  const screenBounceRight = new THREE.PointLight(0xffc987, 7, 16, 1.4);
  screenBounceRight.position.set(4.4, SCREEN_CENTER_Y, SCREEN_Z + 1.8);
  screenAssemblyGroup.add(screenBounceRight);

  // Offscreen tiny 16x8 sampler for real-time screen bounce color
  const sampleCanvas = document.createElement('canvas');
  sampleCanvas.width = 16;
  sampleCanvas.height = 8;
  const sampleCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });
  const targetBounceLeft = new THREE.Color(0x7caae6);
  const targetBounceCenter = new THREE.Color(0xb2d2ff);
  const targetBounceRight = new THREE.Color(0xf2c27c);
  let targetBounceLum = 0.45;
  let lastSampleTime = 0;

  function sampleVideoBounceColor(nowMs) {
    if (nowMs - lastSampleTime < 90) return;
    lastSampleTime = nowMs;
    if (!sampleCtx || video.readyState < 2 || video.paused) return;

    try {
      sampleCtx.drawImage(video, 0, 0, 16, 8);
      const data = sampleCtx.getImageData(0, 0, 16, 8).data;
      let lr = 0, lg = 0, lb = 0, lc = 0;
      let cr = 0, cg = 0, cb = 0, cc = 0;
      let rr = 0, rg = 0, rb = 0, rc = 0;

      for (let y = 0; y < 8; y++) {
        for (let x = 0; x < 16; x++) {
          const i = (y * 16 + x) * 4;
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          if (x < 5) {
            lr += r; lg += g; lb += b; lc++;
          } else if (x > 10) {
            rr += r; rg += g; rb += b; rc++;
          } else {
            cr += r; cg += g; cb += b; cc++;
          }
        }
      }

      targetBounceLeft.setRGB(lr / (lc * 255), lg / (lc * 255), lb / (lc * 255));
      targetBounceCenter.setRGB(cr / (cc * 255), cg / (cc * 255), cb / (cc * 255));
      targetBounceRight.setRGB(rr / (rc * 255), rg / (rc * 255), rb / (rc * 255));
      targetBounceLum =
        (targetBounceCenter.r * 0.299 + targetBounceCenter.g * 0.587 + targetBounceCenter.b * 0.114);
    } catch (e) {
      // Ignore cross-origin canvas tainting if ever run from file://
    }
  }

  // ---------------------------------------------------------------------------
  // 3D Spatial Floating VR/AR Control Console (for WebXR Headsets & Lasers)
  // ---------------------------------------------------------------------------
  const vrHudGroup = new THREE.Group();
  vrHudGroup.name = 'VRSpatialConsole';
  vrHudGroup.visible = false;
  scene.add(vrHudGroup);

  const vrInteractiveMeshes = [];

  const vrHudCanvas = document.createElement('canvas');
  vrHudCanvas.width = 1024;
  vrHudCanvas.height = 200;
  const vrHudCtx = vrHudCanvas.getContext('2d');
  const vrHudTexture = new THREE.CanvasTexture(vrHudCanvas);
  vrHudTexture.colorSpace = THREE.SRGBColorSpace;

  const vrPanelGeo = new THREE.PlaneGeometry(3.2, 0.625);
  const vrPanelMat = new THREE.MeshBasicMaterial({
    map: vrHudTexture,
    transparent: true,
    side: THREE.DoubleSide
  });
  const vrPanelMesh = new THREE.Mesh(vrPanelGeo, vrPanelMat);
  vrPanelMesh.name = 'VRControlPanel';
  vrHudGroup.add(vrPanelMesh);
  vrInteractiveMeshes.push(vrPanelMesh, screenMesh);

  // Normalized UV regions for the VR Spatial Control Console
  const VR_BUTTONS = [
    { id: 'play', label: () => (video.paused ? 'PLAY' : 'PAUSE'), x: 0.04, y: 0.44, w: 0.14, h: 0.42 },
    { id: 'rew', label: () => '-10s', x: 0.20, y: 0.44, w: 0.10, h: 0.42 },
    { id: 'fwd', label: () => '+10s', x: 0.32, y: 0.44, w: 0.10, h: 0.42 },
    { id: 'mute', label: () => (video.muted ? 'UNMUTE' : 'MUTE'), x: 0.44, y: 0.44, w: 0.12, h: 0.42 },
    { id: 'seat', label: () => 'SEAT', x: 0.58, y: 0.44, w: 0.11, h: 0.42 },
    { id: 'lights', label: () => 'LIGHTS', x: 0.71, y: 0.44, w: 0.12, h: 0.42 },
    { id: 'exit', label: () => 'EXIT XR', x: 0.85, y: 0.44, w: 0.11, h: 0.42 }
  ];
  const VR_SEEK_RECT = { x: 0.04, y: 0.14, w: 0.92, h: 0.18 };
  let hoveredVrButtonId = null;

  function drawVrSpatialConsole() {
    if (!vrHudCtx) return;
    const W = vrHudCanvas.width;
    const H = vrHudCanvas.height;
    vrHudCtx.clearRect(0, 0, W, H);

    // Rounded dark cinema glass background
    vrHudCtx.fillStyle = 'rgba(15, 10, 20, 0.90)';
    vrHudCtx.strokeStyle = 'rgba(255, 215, 0, 0.55)';
    vrHudCtx.lineWidth = 4;
    vrHudCtx.beginPath();
    vrHudCtx.roundRect(6, 6, W - 12, H - 12, 26);
    vrHudCtx.fill();
    vrHudCtx.stroke();

    // Seek Bar
    const sx = VR_SEEK_RECT.x * W;
    const sy = VR_SEEK_RECT.y * H;
    const sw = VR_SEEK_RECT.w * W;
    const sh = VR_SEEK_RECT.h * H;
    const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 32;
    const frac = THREE.MathUtils.clamp(video.currentTime / dur, 0, 1);

    vrHudCtx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    vrHudCtx.beginPath();
    vrHudCtx.roundRect(sx, sy + sh * 0.3, sw, sh * 0.4, 10);
    vrHudCtx.fill();

    vrHudCtx.fillStyle = '#ffd700';
    vrHudCtx.beginPath();
    vrHudCtx.roundRect(sx, sy + sh * 0.3, Math.max(12, sw * frac), sh * 0.4, 10);
    vrHudCtx.fill();

    // Time text right above bar
    vrHudCtx.fillStyle = '#f5e6c4';
    vrHudCtx.font = '700 22px "Segoe UI", system-ui, sans-serif';
    vrHudCtx.textAlign = 'left';
    vrHudCtx.fillText(`LUMA SHORT  •  ${SEATS[currentSeatKey].label}`, sx, sy - 2);
    vrHudCtx.textAlign = 'right';
    vrHudCtx.fillText(`${formatTime(video.currentTime)} / ${formatTime(dur)}`, sx + sw, sy - 2);

    // Buttons
    VR_BUTTONS.forEach((btn) => {
      const bx = btn.x * W;
      const by = btn.y * H;
      const bw = btn.w * W;
      const bh = btn.h * H;
      const isHovered = hoveredVrButtonId === btn.id;
      const isPrimary = btn.id === 'play';

      vrHudCtx.fillStyle = isHovered
        ? '#ffd700'
        : isPrimary
          ? 'rgba(255, 215, 0, 0.85)'
          : 'rgba(92, 16, 30, 0.86)';
      vrHudCtx.strokeStyle = isHovered ? '#ffffff' : 'rgba(255, 215, 0, 0.45)';
      vrHudCtx.lineWidth = 3;
      vrHudCtx.beginPath();
      vrHudCtx.roundRect(bx, by, bw, bh, 16);
      vrHudCtx.fill();
      vrHudCtx.stroke();

      vrHudCtx.fillStyle = isHovered || isPrimary ? '#120b05' : '#fff8dc';
      vrHudCtx.font = '800 22px "Segoe UI", system-ui, sans-serif';
      vrHudCtx.textAlign = 'center';
      vrHudCtx.textBaseline = 'middle';
      vrHudCtx.fillText(btn.label(), bx + bw * 0.5, by + bh * 0.52);
    });

    vrHudTexture.needsUpdate = true;
  }

  function handleVrPanelClickAtUv(uv) {
    // Convert Three.js UV (origin bottom-left) to canvas top-left
    const u = uv.x;
    const v = 1 - uv.y;

    // Check seek bar
    if (
      u >= VR_SEEK_RECT.x &&
      u <= VR_SEEK_RECT.x + VR_SEEK_RECT.w &&
      v >= VR_SEEK_RECT.y - 0.04 &&
      v <= VR_SEEK_RECT.y + VR_SEEK_RECT.h + 0.04
    ) {
      const frac = THREE.MathUtils.clamp((u - VR_SEEK_RECT.x) / VR_SEEK_RECT.w, 0, 1);
      const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 32;
      video.currentTime = frac * dur;
      drawVrSpatialConsole();
      return;
    }

    for (const btn of VR_BUTTONS) {
      if (u >= btn.x && u <= btn.x + btn.w && v >= btn.y && v <= btn.y + btn.h) {
        switch (btn.id) {
          case 'play':
            togglePlayPause();
            break;
          case 'rew':
            seekRelative(-10);
            break;
          case 'fwd':
            seekRelative(10);
            break;
          case 'mute':
            toggleMute();
            break;
          case 'seat': {
            const nextIdx = (SEAT_KEYS.indexOf(currentSeatKey) + 1) % SEAT_KEYS.length;
            setSeat(SEAT_KEYS[nextIdx], true);
            break;
          }
          case 'lights':
            cycleHouseLights();
            break;
          case 'exit':
            if (activeXrSession) activeXrSession.end().catch(() => {});
            break;
        }
        drawVrSpatialConsole();
        return;
      }
    }
  }

  // WebXR Controllers + Golden Laser Pointers
  const xrRaycaster = new THREE.Raycaster();
  const tempMatrix = new THREE.Matrix4();
  const xrControllers = [];

  function buildXrController(index) {
    const controller = renderer.xr.getController(index);
    const lineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, -10)
    ]);
    const lineMat = new THREE.LineBasicMaterial({
      color: 0xffd700,
      transparent: true,
      opacity: 0.72
    });
    const laser = new THREE.Line(lineGeo, lineMat);
    laser.name = 'XRLaser';
    laser.visible = false;
    controller.add(laser);

    const reticle = new THREE.Mesh(
      new THREE.RingGeometry(0.015, 0.032, 20),
      new THREE.MeshBasicMaterial({ color: 0xffd700, side: THREE.DoubleSide })
    );
    reticle.visible = false;
    scene.add(reticle);

    controller.addEventListener('connected', () => {
      laser.visible = true;
    });
    controller.addEventListener('disconnected', () => {
      laser.visible = false;
      reticle.visible = false;
    });

    controller.addEventListener('selectstart', () => {
      tempMatrix.identity().extractRotation(controller.matrixWorld);
      xrRaycaster.ray.origin.setFromMatrixPosition(controller.matrixWorld);
      xrRaycaster.ray.direction.set(0, 0, -1).applyMatrix4(tempMatrix);
      const hits = xrRaycaster.intersectObjects(vrInteractiveMeshes, false);
      if (hits.length > 0) {
        const hit = hits[0];
        if (hit.object === vrPanelMesh && hit.uv) {
          handleVrPanelClickAtUv(hit.uv);
        } else if (hit.object === screenMesh) {
          togglePlayPause();
        }
      }
    });

    cameraRig.add(controller);
    xrControllers.push({ controller, laser, reticle });
  }

  buildXrController(0);
  buildXrController(1);

  // ---------------------------------------------------------------------------
  // Playback, Seating, Lighting & Curtain Control Functions
  // ---------------------------------------------------------------------------
  function activateLiveVideoTexture() {
    if (usingLiveVideoTex) return;
    if (video.readyState >= 2) {
      screenMat.map = videoTexture;
      screenMat.needsUpdate = true;
      usingLiveVideoTex = true;
    }
  }

  function syncPlayUi() {
    const playing = !video.paused && !video.ended;
    if (playIcon) playIcon.toggleAttribute('hidden', playing);
    if (pauseIcon) pauseIcon.toggleAttribute('hidden', !playing);
    if (playPauseText) playPauseText.textContent = playing ? 'Pause' : 'Play';
    if (playPauseBtn) {
      playPauseBtn.setAttribute('aria-pressed', String(playing));
      playPauseBtn.setAttribute('aria-label', playing ? 'Pause video' : 'Play video');
    }
    if (playing) {
      hasStartedOnce = true;
      if (featureOverlay) featureOverlay.classList.add('is-hidden');
      if (curtainsManualOverride === null) curtainsOpenTarget = 1.0;
      wakeHud();
    } else {
      document.body.classList.remove('hud-idle');
      clearTimeout(hudIdleTimer);
    }
    if (isInXR) drawVrSpatialConsole();
  }

  function syncAudioUi() {
    const muted = video.muted || video.volume === 0;
    if (volOnIcon) volOnIcon.toggleAttribute('hidden', muted);
    if (volOffIcon) volOffIcon.toggleAttribute('hidden', !muted);
    if (muteBtn) {
      muteBtn.setAttribute('aria-pressed', String(muted));
      muteBtn.setAttribute('aria-label', muted ? 'Unmute audio' : 'Mute audio');
    }
    if (volumeSlider) {
      const val = video.muted ? 0 : video.volume;
      volumeSlider.value = String(val);
      volumeSlider.style.setProperty('--progress', `${val * 100}%`);
    }
  }

  function syncTimelineUi() {
    const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 32;
    const cur = video.currentTime || 0;
    if (durationLabel) durationLabel.textContent = formatTime(dur);
    if (currentTimeLabel) currentTimeLabel.textContent = formatTime(cur);
    if (seekSlider && !isSeeking) {
      seekSlider.max = String(dur);
      seekSlider.value = String(cur);
      const pct = THREE.MathUtils.clamp((cur / dur) * 100, 0, 100);
      seekSlider.style.setProperty('--progress', `${pct}%`);
    }
    if (seekSlider && video.buffered && video.buffered.length > 0) {
      const bufEnd = video.buffered.end(video.buffered.length - 1);
      const bufPct = THREE.MathUtils.clamp((bufEnd / dur) * 100, 0, 100);
      seekSlider.style.setProperty('--buffered', `${bufPct}%`);
    }
  }

  function playVideo() {
    activateLiveVideoTexture();
    const p = video.play();
    if (p && typeof p.then === 'function') {
      p.then(() => {
        activateLiveVideoTexture();
        syncPlayUi();
      }).catch((err) => {
        console.warn('[TheaterXR] Playback start requires user gesture or unmute:', err);
        showToast('Click Play again to start audio playback');
      });
    }
  }

  function togglePlayPause() {
    if (video.paused || video.ended) {
      playVideo();
    } else {
      video.pause();
      syncPlayUi();
    }
  }

  function seekRelative(deltaSec) {
    const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 32;
    video.currentTime = THREE.MathUtils.clamp(video.currentTime + deltaSec, 0, dur);
    syncTimelineUi();
    showToast(`${deltaSec > 0 ? '+' : ''}${deltaSec}s (${formatTime(video.currentTime)})`);
  }

  function toggleMute() {
    video.muted = !video.muted;
    if (!video.muted && video.volume === 0) video.volume = 0.7;
    syncAudioUi();
    showToast(video.muted ? 'Audio Muted' : `Volume ${Math.round(video.volume * 100)}%`);
  }

  function setSeat(seatKey, announce = true) {
    if (!SEATS[seatKey]) return;
    currentSeatKey = seatKey;
    targetLookYaw = 0;
    targetLookPitch = 0;
    if (seatSelect) seatSelect.value = seatKey;
    if (isInXR && xrModeType === 'vr') {
      cameraRig.position.copy(SEATS[seatKey].vrFloorPos);
      positionVrHudForSeat();
    }
    if (announce) showToast(`Seat: ${SEATS[seatKey].label}`);
  }

  function cycleHouseLights() {
    currentLightModeIdx = (currentLightModeIdx + 1) % LIGHT_MODES.length;
    const mode = LIGHT_MODES[currentLightModeIdx];
    const labelMap = { auto: 'Lights: Auto', dim: 'Lights: Cinema', bright: 'Lights: House' };
    if (lightsLabel) lightsLabel.textContent = labelMap[mode];
    showToast(labelMap[mode]);
  }

  function toggleCurtains() {
    const isCurrentlyOpen = curtainsOpenTarget > 0.6;
    curtainsManualOverride = !isCurrentlyOpen;
    curtainsOpenTarget = curtainsManualOverride ? 1.0 : 0.0;
    if (curtainsBtn) curtainsBtn.setAttribute('aria-pressed', String(curtainsManualOverride));
    showToast(curtainsManualOverride ? 'Opening Velvet Curtains' : 'Closing Velvet Curtains');
  }

  function recenterView() {
    targetLookYaw = 0;
    targetLookPitch = 0;
    showToast('View Centered on Screen');
  }

  function positionVrHudForSeat() {
    if (xrModeType === 'ar') {
      vrHudGroup.position.set(0, 0.92, -2.55);
      vrHudGroup.scale.setScalar(0.55);
      vrHudGroup.rotation.set(-0.22, 0, 0);
    } else {
      const seatFloor = SEATS[currentSeatKey].vrFloorPos;
      vrHudGroup.position.set(0, seatFloor.y + 0.85, seatFloor.z - 2.95);
      vrHudGroup.scale.setScalar(0.72);
      vrHudGroup.rotation.set(-0.26, 0, 0);
    }
  }

  // ---------------------------------------------------------------------------
  // Native WebXR Session Management (Immersive VR & Immersive AR)
  // ---------------------------------------------------------------------------
  async function startXRSession(mode) {
    if (!navigator.xr) {
      showToast('WebXR is not available in this browser');
      return;
    }
    if (activeXrSession) {
      await activeXrSession.end().catch(() => {});
      return;
    }
    try {
      const sessionInit = {
        optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking']
      };
      const session = await navigator.xr.requestSession(mode, sessionInit);
      activeXrSession = session;
      isInXR = true;
      xrModeType = mode === 'immersive-ar' ? 'ar' : 'vr';
      apply2DMode(false, false);

      if (xrModeType === 'ar') {
        auditoriumShellGroup.visible = false;
        scene.background = null;
        scene.fog = null;
        renderer.setClearAlpha(0);
        // Bring the floating cinema screen to comfortable living-room AR scale
        screenAssemblyGroup.position.set(0, -0.55, 4.9);
        screenAssemblyGroup.scale.setScalar(0.42);
        cameraRig.position.set(0, 0, 0);
      } else {
        auditoriumShellGroup.visible = true;
        scene.background = new THREE.Color(0x06040a);
        scene.fog = new THREE.FogExp2(0x07050c, 0.018);
        renderer.setClearAlpha(1);
        screenAssemblyGroup.position.set(0, 0, 0);
        screenAssemblyGroup.scale.setScalar(1);
        cameraRig.position.copy(SEATS[currentSeatKey].vrFloorPos);
      }

      vrHudGroup.visible = true;
      positionVrHudForSeat();
      drawVrSpatialConsole();

      session.addEventListener('end', () => {
        activeXrSession = null;
        isInXR = false;
        xrModeType = null;
        vrHudGroup.visible = false;
        auditoriumShellGroup.visible = true;
        scene.background = new THREE.Color(0x06040a);
        scene.fog = new THREE.FogExp2(0x07050c, 0.018);
        renderer.setClearAlpha(1);
        screenAssemblyGroup.position.set(0, 0, 0);
        screenAssemblyGroup.scale.setScalar(1);
        cameraRig.position.set(0, 0, 0);
        camera.position.copy(SEATS[currentSeatKey].pos);
        camera.lookAt(SEATS[currentSeatKey].lookAt);
        wakeHud();
      });

      await renderer.xr.setSession(session);
      // Automatically open curtains & start feature when entering XR
      if (video.paused) playVideo();
    } catch (err) {
      console.warn(`[TheaterXR] Could not start ${mode} session:`, err);
      showToast(`Unable to start ${mode === 'immersive-ar' ? 'AR' : 'VR'} session`);
    }
  }

  async function detectWebXRSupport() {
    let vrOk = false;
    let arOk = false;
    if (navigator.xr && typeof navigator.xr.isSessionSupported === 'function') {
      [vrOk, arOk] = await Promise.all([
        navigator.xr.isSessionSupported('immersive-vr').catch(() => false),
        navigator.xr.isSessionSupported('immersive-ar').catch(() => false)
      ]);
    }
    if (enterVrBtn) enterVrBtn.hidden = !vrOk;
    if (overlayVrBtn) overlayVrBtn.hidden = !vrOk;
    if (enterArBtn) enterArBtn.hidden = !arOk;

    if (xrStatusPill && xrStatusText) {
      if (vrOk || arOk) {
        xrStatusPill.classList.add('is-ready');
        xrStatusText.textContent = vrOk && arOk ? 'WebXR VR & AR Ready' : vrOk ? 'WebXR VR Ready' : 'WebXR AR Ready';
      } else {
        xrStatusText.textContent = '3D WebXR Cinema';
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Pointer Look-Around & Click-to-Play on the 3D Cinema Screen
  // ---------------------------------------------------------------------------
  const pointerRaycaster = new THREE.Raycaster();
  let isDragging = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let dragMoved = 0;
  let dragStartYaw = 0;
  let dragStartPitch = 0;

  canvas.addEventListener('pointerdown', (e) => {
    if (isInXR || is2DMode) return;
    isDragging = true;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    dragMoved = 0;
    dragStartYaw = targetLookYaw;
    dragStartPitch = targetLookPitch;
    canvas.setPointerCapture(e.pointerId);
    wakeHud();
  });

  canvas.addEventListener('pointermove', (e) => {
    wakeHud();
    if (!isDragging || isInXR || is2DMode) return;
    const dx = e.clientX - dragStartX;
    const dy = e.clientY - dragStartY;
    dragMoved = Math.max(dragMoved, Math.hypot(dx, dy));
    targetLookYaw = THREE.MathUtils.clamp(dragStartYaw + dx * 0.0032, -0.92, 0.92);
    targetLookPitch = THREE.MathUtils.clamp(dragStartPitch + dy * 0.0024, -0.32, 0.52);
  });

  canvas.addEventListener('pointerup', (e) => {
    if (!isDragging) return;
    isDragging = false;
    try {
      canvas.releasePointerCapture(e.pointerId);
    } catch (err) {}

    // If tap/click without dragging, raycast against Cinema Screen to toggle play/pause
    if (dragMoved < 7 && !isInXR && !is2DMode) {
      const rect = canvas.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1,
        -((e.clientY - rect.top) / Math.max(rect.height, 1)) * 2 + 1
      );
      pointerRaycaster.setFromCamera(ndc, camera);
      const hits = pointerRaycaster.intersectObject(screenMesh, false);
      if (hits.length > 0) {
        togglePlayPause();
      }
    }
  });

  // ---------------------------------------------------------------------------
  // Event Binding (Video Events, UI Buttons, Keyboard Shortcuts)
  // ---------------------------------------------------------------------------
  function bindCommonControls(api) {
    video.addEventListener('loadedmetadata', () => {
      syncTimelineUi();
      activateLiveVideoTexture();
    });
    video.addEventListener('loadeddata', activateLiveVideoTexture);
    video.addEventListener('canplay', activateLiveVideoTexture);
    video.addEventListener('timeupdate', syncTimelineUi);
    video.addEventListener('progress', syncTimelineUi);
    video.addEventListener('play', syncPlayUi);
    video.addEventListener('pause', syncPlayUi);
    video.addEventListener('ended', syncPlayUi);
    video.addEventListener('volumechange', syncAudioUi);

    if (bigPlayBtn) bigPlayBtn.addEventListener('click', playVideo);
    if (playPauseBtn) playPauseBtn.addEventListener('click', togglePlayPause);
    if (rewindBtn) rewindBtn.addEventListener('click', () => seekRelative(-10));
    if (forwardBtn) forwardBtn.addEventListener('click', () => seekRelative(10));
    if (muteBtn) muteBtn.addEventListener('click', toggleMute);

    if (volumeSlider) {
      volumeSlider.addEventListener('input', () => {
        const v = Number(volumeSlider.value);
        video.volume = v;
        video.muted = v === 0;
        syncAudioUi();
      });
    }

    if (seekSlider) {
      seekSlider.addEventListener('pointerdown', () => {
        isSeeking = true;
      });
      seekSlider.addEventListener('input', () => {
        const val = Number(seekSlider.value);
        const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 32;
        if (currentTimeLabel) currentTimeLabel.textContent = formatTime(val);
        seekSlider.style.setProperty('--progress', `${(val / dur) * 100}%`);
      });
      seekSlider.addEventListener('change', () => {
        video.currentTime = Number(seekSlider.value);
        isSeeking = false;
        syncTimelineUi();
      });
    }

    if (loopBtn) {
      loopBtn.classList.toggle('is-active', video.loop);
      loopBtn.addEventListener('click', () => {
        video.loop = !video.loop;
        loopBtn.setAttribute('aria-pressed', String(video.loop));
        loopBtn.classList.toggle('is-active', video.loop);
        showToast(video.loop ? 'Loop Enabled' : 'Loop Disabled');
      });
    }

    if (speedSelect) {
      speedSelect.addEventListener('change', () => {
        const rate = Number(speedSelect.value) || 1;
        video.playbackRate = rate;
        showToast(`Speed: ${rate}x`);
      });
    }

    if (seatSelect) {
      seatSelect.addEventListener('change', () => setSeat(seatSelect.value, true));
    }

    if (lightsBtn) lightsBtn.addEventListener('click', cycleHouseLights);
    if (curtainsBtn) curtainsBtn.addEventListener('click', toggleCurtains);
    if (recenterBtn) recenterBtn.addEventListener('click', recenterView);

    if (toggle2dBtn) {
      toggle2dBtn.addEventListener('click', () => apply2DMode(!is2DMode, true));
    }
    if (overlay2dBtn) {
      overlay2dBtn.addEventListener('click', () => {
        apply2DMode(true, true);
        playVideo();
      });
    }

    if (enterVrBtn) enterVrBtn.addEventListener('click', () => startXRSession('immersive-vr'));
    if (overlayVrBtn) overlayVrBtn.addEventListener('click', () => startXRSession('immersive-vr'));
    if (enterArBtn) enterArBtn.addEventListener('click', () => startXRSession('immersive-ar'));

    if (fullscreenBtn) {
      fullscreenBtn.addEventListener('click', () => {
        if (!document.fullscreenElement) {
          (document.documentElement.requestFullscreen || stageEl.requestFullscreen)
            .call(document.documentElement)
            .catch(() => {});
        } else {
          document.exitFullscreen().catch(() => {});
        }
      });
      document.addEventListener('fullscreenchange', () => {
        const isFs = Boolean(document.fullscreenElement);
        fullscreenBtn.setAttribute('aria-pressed', String(isFs));
        fullscreenBtn.classList.toggle('is-active', isFs);
      });
    }

    if (helpDialogBtn && helpDialog) {
      helpDialogBtn.addEventListener('click', () => {
        document.body.classList.remove('hud-idle');
        helpDialog.showModal();
      });
    }
    if (closeHelpDialogBtn && helpDialog) {
      closeHelpDialogBtn.addEventListener('click', () => helpDialog.close());
    }

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if (helpDialog && helpDialog.open) return;
      const tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'select' || tag === 'textarea') return;

      wakeHud();
      switch (e.key.toLowerCase()) {
        case ' ':
        case 'k':
          e.preventDefault();
          togglePlayPause();
          break;
        case 'arrowleft':
          e.preventDefault();
          seekRelative(-5);
          break;
        case 'arrowright':
          e.preventDefault();
          seekRelative(5);
          break;
        case 'j':
          seekRelative(-10);
          break;
        case 'l':
          seekRelative(10);
          break;
        case 'm':
          toggleMute();
          break;
        case 'h':
          cycleHouseLights();
          break;
        case 'c':
          toggleCurtains();
          break;
        case 'f':
          if (fullscreenBtn) fullscreenBtn.click();
          break;
        case 'r':
          recenterView();
          break;
        case '1':
          setSeat('prime', true);
          break;
        case '2':
          setSeat('front', true);
          break;
        case '3':
          setSeat('balcony', true);
          break;
        case '4':
          setSeat('booth', true);
          break;
      }
    });

    window.addEventListener('mousemove', wakeHud, { passive: true });
    window.addEventListener('touchstart', wakeHud, { passive: true });

    if (api) {
      window.addEventListener('resize', () => {
        updateResponsiveCameraFov();
        renderer.setSize(window.innerWidth, window.innerHeight, false);
      });
    }

    syncAudioUi();
    syncTimelineUi();
    syncPlayUi();
  }

  bindCommonControls(true);
  detectWebXRSupport();

  // ---------------------------------------------------------------------------
  // Main Render Loop (Desktop 3D + WebXR VR/AR)
  // ---------------------------------------------------------------------------
  const clock = new THREE.Clock();
  const desiredLookPoint = new THREE.Vector3();
  const baseLookDir = new THREE.Vector3();
  let lastVrHudRedraw = 0;

  renderer.setAnimationLoop((timestamp) => {
    const dt = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.elapsedTime;

    // 1. Live Video Bounce Sampling & Texture Swap
    if (!video.paused && video.readyState >= 2) {
      activateLiveVideoTexture();
      sampleVideoBounceColor(timestamp);
    }

    // 2. Smooth Curtain Animation
    const curtainLerp = prefersReducedMotion ? 1 : Math.min(1, dt * 2.6);
    curtainsCurrent += (curtainsOpenTarget - curtainsCurrent) * curtainLerp;
    updateCurtains(curtainsCurrent);

    // 3. Smooth House Lighting Dimming (Auto dims gently like a real cinema when playing)
    const lightMode = LIGHT_MODES[currentLightModeIdx];
    const targetHouseLevel =
      lightMode === 'bright'
        ? 1.0
        : lightMode === 'dim'
          ? 0.22
          : video.paused
            ? 0.84
            : 0.28;

    houseLightsCurrent += (targetHouseLevel - houseLightsCurrent) * Math.min(1, dt * 2.2);

    ambientLight.intensity = THREE.MathUtils.lerp(0.32, 0.85, houseLightsCurrent);
    houseLightLeft.intensity = houseLightsCurrent * 20;
    houseLightRight.intensity = houseLightsCurrent * 20;
    houseLightRear.intensity = houseLightsCurrent * 16;
    stageUplight.intensity = houseLightsCurrent * 11;

    for (let i = 0; i < sconceGlowMats.length; i++) {
      sconceGlowMats[i].emissiveIntensity = THREE.MathUtils.lerp(0.28, 1.5, houseLightsCurrent);
      sconceSprites[i].opacity = THREE.MathUtils.lerp(0.1, 0.5, houseLightsCurrent);
    }

    // 4. Smooth Screen Bounce Spill Lighting & Volumetric Projector Beam
    const playingFactor = video.paused ? 0.55 : 1.0;
    const bounceLerp = Math.min(1, dt * 4.5);
    screenBounceLeft.color.lerp(targetBounceLeft, bounceLerp);
    screenBounceCenter.color.lerp(targetBounceCenter, bounceLerp);
    screenBounceRight.color.lerp(targetBounceRight, bounceLerp);

    const lumScale = (0.45 + targetBounceLum * 0.95) * playingFactor * (0.25 + curtainsCurrent * 0.75);
    screenBounceCenter.intensity = 15 * lumScale;
    screenBounceLeft.intensity = 9 * lumScale;
    screenBounceRight.intensity = 9 * lumScale;

    beamMat.uniforms.uTime.value = elapsed;
    beamMat.uniforms.uColor.value.copy(screenBounceCenter.color).lerp(new THREE.Color(0xfff4dd), 0.45);
    beamMat.uniforms.uOpacity.value = (video.paused ? 0.025 : 0.068) * (0.5 + targetBounceLum * 0.7) * curtainsCurrent;

    // Gentle drifting dust motes inside projector beam
    if (!prefersReducedMotion && auditoriumShellGroup.visible) {
      const mArr = moteGeo.attributes.position.array;
      for (let i = 0; i < moteCount; i++) {
        mArr[i * 3 + 1] += Math.sin(elapsed * 0.45 + motePhases[i]) * dt * 0.035;
      }
      moteGeo.attributes.position.needsUpdate = true;
      starMat.opacity = 0.35 + 0.25 * (1 - houseLightsCurrent) + Math.sin(elapsed * 1.4) * 0.08;
    }

    // 5. Desktop/Mobile Camera Seating & Smooth Look-Around
    if (!isInXR) {
      const seat = SEATS[currentSeatKey];
      const seatLerp = prefersReducedMotion ? 1 : Math.min(1, dt * 4.2);
      currentCamPos.lerp(seat.pos, seatLerp);
      currentLookTarget.lerp(seat.lookAt, seatLerp);

      lookYaw += (targetLookYaw - lookYaw) * Math.min(1, dt * 8.5);
      lookPitch += (targetLookPitch - lookPitch) * Math.min(1, dt * 8.5);

      camera.position.copy(currentCamPos);
      baseLookDir.subVectors(currentLookTarget, currentCamPos).normalize();
      const euler = new THREE.Euler(lookPitch, lookYaw, 0, 'YXZ');
      baseLookDir.applyEuler(euler);
      desiredLookPoint.copy(currentCamPos).add(baseLookDir);
      camera.lookAt(desiredLookPoint);
    } else {
      // 6. WebXR Controller Laser Hover + Spatial Console Updates
      let nextHovered = null;
      for (const item of xrControllers) {
        if (!item.laser.visible) continue;
        tempMatrix.identity().extractRotation(item.controller.matrixWorld);
        xrRaycaster.ray.origin.setFromMatrixPosition(item.controller.matrixWorld);
        xrRaycaster.ray.direction.set(0, 0, -1).applyMatrix4(tempMatrix);
        const hits = xrRaycaster.intersectObjects(vrInteractiveMeshes, false);
        if (hits.length > 0) {
          const hit = hits[0];
          item.reticle.visible = true;
          item.reticle.position.copy(hit.point);
          item.reticle.lookAt(camera.position);
          if (hit.object === vrPanelMesh && hit.uv) {
            const u = hit.uv.x;
            const v = 1 - hit.uv.y;
            for (const btn of VR_BUTTONS) {
              if (u >= btn.x && u <= btn.x + btn.w && v >= btn.y && v <= btn.y + btn.h) {
                nextHovered = btn.id;
                break;
              }
            }
          }
        } else {
          item.reticle.visible = false;
        }
      }

      if (nextHovered !== hoveredVrButtonId || timestamp - lastVrHudRedraw > 250) {
        hoveredVrButtonId = nextHovered;
        lastVrHudRedraw = timestamp;
        drawVrSpatialConsole();
      }
    }

    renderer.render(scene, camera);
  });

  // Expose clean diagnostic/control handle
  window.CalmChessTheaterXR = {
    play: playVideo,
    pause: () => {
      video.pause();
      syncPlayUi();
    },
    togglePlayPause,
    setSeat,
    set2DMode: apply2DMode,
    cycleHouseLights,
    toggleCurtains,
    recenterView,
    getState: () => ({
      currentSeatKey,
      lightMode: LIGHT_MODES[currentLightModeIdx],
      curtainsOpenTarget,
      is2DMode,
      isInXR,
      xrModeType,
      usingLiveVideoTex,
      paused: video.paused,
      currentTime: video.currentTime,
      duration: video.duration,
      videoWidth: video.videoWidth,
      videoHeight: video.videoHeight,
      readyState: video.readyState
    })
  };
})();
