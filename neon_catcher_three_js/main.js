import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { GraphicsPool } from './pools/GraphicsPool.js';
import { CharacterPool } from './pools/CharacterPool.js';
import { SpatialAudioPool } from './utils/SpatialAudioPool.js';
import { LevelManager } from './systems/LevelManager.js';
import { CatchThrowSystem } from './systems/CatchThrowSystem.js';
import { DesktopInput } from './systems/DesktopInput.js';
import { MobileInput } from './systems/MobileInput.js';
import { VRInput } from './systems/VRInput.js';
import { ARPlacement } from './systems/ARPlacement.js';
import { ArenaScene } from './systems/arena_scene_web_0.js';
import { XRSessionController } from './systems/xr_session_controller_vr_0.js';

const MODE_HINTS = {
  desktop: 'WASD / Arrows: Dodge | Hold & Release Mouse: Catch & Hurl Spheres | Dodge Red Mines',
  mobile: 'Tilt Phone L/R: Dodge | Hold & Release: Catch & Hurl Spheres | Landscape Pulls Arena Closer',
  vr: 'Quest Trigger / Grip / Pinch: Catch & Hurl | B / Y or Menu: Exit VR | Dodge Red Mines',
  arcore: 'Tap Floor to Anchor | Trigger or Tap & Hold: Catch & Hurl | Exit VR to Leave',
};

const hudEl = document.getElementById('hud-status');
const hintEl = document.getElementById('hud-hint');
const reticleEl = document.getElementById('aim-reticle');
const vignetteEl = document.getElementById('damage-vignette');
const btnModeDesktop = document.getElementById('btn-mode-desktop');
const btnModeMobile = document.getElementById('btn-mode-mobile');
const btnTiltDodge = document.getElementById('btn-tilt-dodge');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
} catch {
  const fb = document.getElementById('webgl-fallback');
  if (fb) fb.style.display = 'flex';
  throw new Error('WebGL initialization failed');
}
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.1, 80);
const vrRig = new THREE.Group();
vrRig.add(camera);
scene.add(vrRig);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');
renderer.setClearColor(0x070a14, 1);
document.body.appendChild(renderer.domElement);
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.72, 0.35, 0.75));
scene.add(new THREE.HemisphereLight(0xc8f0ff, 0x527394, 1.25));
const keyLight = new THREE.DirectionalLight(0xffffff, 1.2);
keyLight.position.set(4, 4.5, 5);
scene.add(keyLight);

const arenaScene = new ArenaScene(scene);
const audioPool = new SpatialAudioPool();
const graphicsPool = new GraphicsPool(scene);
const characterPool = new CharacterPool(scene, graphicsPool, audioPool);

const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
const isLandscape = () => window.innerWidth > window.innerHeight;
let flatMode = isTouchDevice || Math.min(window.innerWidth, window.innerHeight) < 768 ? 'mobile' : 'desktop';
let activeMode = flatMode;
let isARSession = false;
let vrInput = null;

function updateCameraProjection(baseFov = 68) {
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  camera.aspect = aspect;
  camera.fov = aspect < 1 ? Math.min(92, baseFov / Math.pow(aspect, 0.36)) : baseFov;
  camera.updateProjectionMatrix();
}

const levelManager = new LevelManager(characterPool, graphicsPool, audioPool, (cfg) => {
  arenaScene.applyMode(cfg.mode || activeMode, cfg, isLandscape());
  if (!renderer.xr.isPresenting && cfg.layout && typeof cfg.layout.baseFov === 'number') {
    updateCameraProjection(cfg.layout.baseFov);
  }
  if (vrInput) vrInput.applyLevelConfig(cfg);
  if (cfg.xr && typeof cfg.xr.foveation === 'number' && renderer.xr.setFoveation) {
    try { renderer.xr.setFoveation(cfg.xr.foveation); } catch {}
  }
});
const catchSystem = new CatchThrowSystem(graphicsPool, characterPool, levelManager, audioPool);

const xrUI = new XRSessionController(renderer, audioPool, {
  overlay: document.getElementById('xr-overlay'),
  toolbar: document.getElementById('xr-controls'),
  xrStatus: document.getElementById('xr-status'),
  btnEnterVR: document.getElementById('btn-enter-vr'),
  btnExitVR: document.getElementById('btn-exit-vr'),
  btnEnterAR: document.getElementById('btn-enter-ar'),
});

const updateTiltBtn = (state) => {
  if (!btnTiltDodge) return;
  const active = state === 'active' || state === 'ready';
  btnTiltDodge.setAttribute('aria-pressed', String(active));
  btnTiltDodge.textContent = state === 'active' ? 'Tilt: ON' : (state === 'needs-permission' ? 'Enable Tilt' : 'Tilt Dodge');
};

const desktopInput = new DesktopInput(renderer.domElement, camera, catchSystem, audioPool);
const mobileInput = new MobileInput(renderer.domElement, camera, catchSystem, audioPool, updateTiltBtn);
vrInput = new VRInput(renderer, vrRig, catchSystem, audioPool, () => xrUI.exitSession());
const arPlacement = new ARPlacement(renderer, scene, (pos) => { arenaScene.setAnchor(pos); levelManager.setAnchor(pos); });

function syncModeUI(presenting) {
  btnModeDesktop.setAttribute('aria-pressed', String(flatMode === 'desktop'));
  btnModeMobile.setAttribute('aria-pressed', String(flatMode === 'mobile'));
  btnModeDesktop.setAttribute('aria-disabled', String(presenting));
  btnModeMobile.setAttribute('aria-disabled', String(presenting));
  if (btnTiltDodge) btnTiltDodge.hidden = presenting || flatMode !== 'mobile';
  if (hintEl) hintEl.textContent = MODE_HINTS[activeMode] || MODE_HINTS.desktop;
}

function applyFlatMode(mode) {
  if (renderer.xr.isPresenting) return;
  flatMode = mode;
  activeMode = mode;
  desktopInput.enabled = mode === 'desktop';
  mobileInput.enabled = mode === 'mobile';
  vrInput.enabled = arPlacement.enabled = false;
  arenaScene.resetAnchor();
  levelManager.resetAnchor();
  levelManager.isLandscape = isLandscape();
  camera.position.set(0, 1.65, 1.0);
  camera.rotation.set(0, 0, 0);
  updateCameraProjection(68);
  arenaScene.applyMode(mode, levelManager.currentConfig, isLandscape());
  renderer.setClearColor(0x070a14, 1);
  syncModeUI(false);
  levelManager.loadLevel(mode, 1);
}

btnModeDesktop.addEventListener('click', () => applyFlatMode('desktop'));
btnModeMobile.addEventListener('click', () => applyFlatMode('mobile'));
if (btnTiltDodge) {
  btnTiltDodge.addEventListener('click', async () => {
    const ok = await mobileInput.requestTiltPermission();
    if (ok) mobileInput.calibrateTilt();
  });
}

renderer.xr.addEventListener('sessionstart', () => {
  isARSession = xrUI.onSessionStart(renderer.xr.getSession());
  activeMode = isARSession ? 'arcore' : 'vr';
  desktopInput.enabled = mobileInput.enabled = false;
  vrInput.enabled = true;
  arPlacement.enabled = isARSession;
  arPlacement.reset();
  arenaScene.resetAnchor();
  levelManager.resetAnchor();
  vrRig.position.set(0, 0, 0);
  camera.position.set(0, 1.6, 0);
  camera.rotation.set(0, 0, 0);
  arenaScene.applyMode(activeMode, null, false);
  renderer.setClearColor(0x000000, isARSession ? 0 : 1);
  if (renderer.xr.setFoveation) { try { renderer.xr.setFoveation(0.5); } catch {} }
  syncModeUI(true);
  levelManager.loadLevel(activeMode, 1);
});

renderer.xr.addEventListener('sessionend', () => {
  isARSession = false;
  xrUI.onSessionEnd();
  applyFlatMode(flatMode);
});

const handleViewportChange = () => {
  const land = isLandscape();
  updateCameraProjection(68);
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
  if (!renderer.xr.isPresenting) {
    levelManager.setLandscape(land);
    arenaScene.applyMode(activeMode, levelManager.currentConfig, land);
  }
};
window.addEventListener('resize', handleViewportChange);
window.addEventListener('orientationchange', () => setTimeout(handleViewportChange, 80));

applyFlatMode(flatMode);

const _frustum = new THREE.Frustum(), _projScreenMatrix = new THREE.Matrix4(), _camPos = new THREE.Vector3();
const _reticle = { visible: false, x: 0, y: 0, holding: false };
let lastTime = 0, hudAcc = 0;

renderer.setAnimationLoop((timeMs, frame) => {
  const dt = Math.min(0.05, lastTime ? (timeMs - lastTime) * 0.001 : 0.016);
  const elapsed = timeMs * 0.001;
  lastTime = timeMs;
  const xrCam = renderer.xr.isPresenting ? renderer.xr.getCamera() : camera;
  xrCam.updateMatrixWorld();
  xrCam.getWorldPosition(_camPos);
  _projScreenMatrix.multiplyMatrices(xrCam.projectionMatrix, xrCam.matrixWorldInverse);
  _frustum.setFromProjectionMatrix(_projScreenMatrix);
  if (renderer.xr.isPresenting) { vrInput.update(dt); arPlacement.update(dt, frame); _reticle.visible = false; }
  else if (activeMode === 'mobile') { mobileInput.update(dt); mobileInput.getReticleState(_reticle); }
  else { desktopInput.update(dt); desktopInput.getReticleState(_reticle); }
  arenaScene.update(dt, elapsed);
  graphicsPool.update(dt, elapsed, _frustum, _camPos);
  characterPool.update(dt, elapsed, _frustum, _camPos);
  catchSystem.update(dt, _camPos);
  levelManager.update(dt);
  if (reticleEl) {
    reticleEl.style.display = _reticle.visible ? 'block' : 'none';
    if (_reticle.visible) { reticleEl.style.left = `${_reticle.x}px`; reticleEl.style.top = `${_reticle.y}px`; reticleEl.dataset.holding = String(_reticle.holding); }
  }
  if (vignetteEl) vignetteEl.style.opacity = catchSystem.mineFlashTimer > 0 ? String(Math.min(1, catchSystem.mineFlashTimer * 3)) : '0';
  hudAcc += dt;
  if (hudAcc >= 0.12) {
    hudAcc = 0;
    const alertTag = catchSystem.mineFlashTimer > 0 ? ' | MINE HIT!' : '';
    if (hudEl) hudEl.textContent = `MODE: ${activeMode.toUpperCase()} | WAVE: ${levelManager.wave} | SCORE: ${levelManager.score} | SHIELD: ${levelManager.shield}%${alertTag}`;
    arenaScene.updateBoard(activeMode, levelManager.wave, levelManager.score, levelManager.shield, alertTag);
  }
  if (renderer.xr.isPresenting || isARSession) renderer.render(scene, camera);
  else composer.render();
});
