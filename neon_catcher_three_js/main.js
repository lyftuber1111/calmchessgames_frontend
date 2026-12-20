import * as THREE from 'three';
import { VRButton } from 'three/addons/webxr/VRButton.js';
import { ARButton } from 'three/addons/webxr/ARButton.js';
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

const hudEl = document.getElementById('hud-status');
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.1, 80);
camera.position.set(0, 1.6, 0.8);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.xr.enabled = true;
renderer.setClearColor(0x070a14, 1);
document.body.appendChild(renderer.domElement);

// Lightweight selective bloom (auto-disabled during AR passthrough / XR sessions)
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.72, 0.35, 0.75);
composer.addPass(bloomPass);

// Lighting & cyber-arena floor grid (hidden during AR passthrough)
scene.add(new THREE.HemisphereLight(0x80d8ff, 0x160a28, 1.1));
const keyLight = new THREE.DirectionalLight(0xffffff, 1.4);
keyLight.position.set(4, 9, 5);
scene.add(keyLight);

const arenaGroup = new THREE.Group();
arenaGroup.add(new THREE.GridHelper(32, 32, 0x00f0ff, 0x1c2541));
scene.add(arenaGroup);

// Pools, audio, level & combat systems
const audioPool = new SpatialAudioPool();
const graphicsPool = new GraphicsPool(scene);
const characterPool = new CharacterPool(scene, graphicsPool, audioPool);
const levelManager = new LevelManager(characterPool, graphicsPool, audioPool);
const catchSystem = new CatchThrowSystem(graphicsPool, characterPool, levelManager, audioPool);

const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
let activeMode = isTouchDevice ? 'mobile' : 'desktop';
let isARSession = false;

const desktopInput = new DesktopInput(renderer.domElement, camera, catchSystem, audioPool);
const mobileInput = new MobileInput(renderer.domElement, camera, catchSystem, audioPool);
const vrInput = new VRInput(renderer, scene, catchSystem, audioPool);
const arPlacement = new ARPlacement(renderer, scene, (pos) => levelManager.setAnchor(pos));
desktopInput.enabled = !isTouchDevice;
mobileInput.enabled = isTouchDevice;

const vrBtn = VRButton.createButton(renderer);
vrBtn.style.left = 'calc(50% - 165px)';
document.body.appendChild(vrBtn);
const arBtn = ARButton.createButton(renderer, { requiredFeatures: ['hit-test'], optionalFeatures: ['dom-overlay'], domOverlay: { root: document.getElementById('xr-overlay') } });
arBtn.style.left = 'calc(50% + 15px)';
document.body.appendChild(arBtn);

renderer.xr.addEventListener('sessionstart', () => {
  const session = renderer.xr.getSession();
  isARSession = !!(session && session.environmentBlendMode && session.environmentBlendMode !== 'opaque');
  activeMode = isARSession ? 'arcore' : 'vr';
  desktopInput.enabled = mobileInput.enabled = false;
  vrInput.enabled = true;
  arPlacement.enabled = isARSession;
  arPlacement.reset();
  arenaGroup.visible = !isARSession;
  scene.background = null;
  renderer.setClearColor(0x000000, isARSession ? 0 : 1);
  levelManager.loadLevel(activeMode, 1);
});

renderer.xr.addEventListener('sessionend', () => {
  isARSession = false;
  activeMode = isTouchDevice ? 'mobile' : 'desktop';
  vrInput.enabled = arPlacement.enabled = false;
  desktopInput.enabled = !isTouchDevice;
  mobileInput.enabled = isTouchDevice;
  arenaGroup.visible = true;
  renderer.setClearColor(0x070a14, 1);
  levelManager.loadLevel(activeMode, 1);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});

levelManager.loadLevel(activeMode, 1);

// Scratch math objects (zero per-frame allocations)
const _frustum = new THREE.Frustum();
const _projScreenMatrix = new THREE.Matrix4();
const _camPos = new THREE.Vector3();
let lastTime = 0;
let hudAcc = 0;

renderer.setAnimationLoop((timeMs, frame) => {
  const dt = Math.min(0.05, lastTime ? (timeMs - lastTime) * 0.001 : 0.016);
  const elapsed = timeMs * 0.001;
  lastTime = timeMs;

  const xrCam = renderer.xr.isPresenting ? renderer.xr.getCamera() : camera;
  xrCam.getWorldPosition(_camPos);
  _projScreenMatrix.multiplyMatrices(xrCam.projectionMatrix, xrCam.matrixWorldInverse);
  _frustum.setFromProjectionMatrix(_projScreenMatrix);

  if (renderer.xr.isPresenting) {
    vrInput.update(dt);
    arPlacement.update(dt, frame);
  } else if (isTouchDevice) {
    mobileInput.update(dt);
  } else {
    desktopInput.update(dt);
  }

  graphicsPool.update(dt, elapsed, _frustum, _camPos);
  characterPool.update(dt, elapsed, _frustum, _camPos);
  catchSystem.update(dt, _camPos);
  levelManager.update(dt);

  hudAcc += dt;
  if (hudEl && hudAcc >= 0.12) {
    hudAcc = 0;
    const alertTag = catchSystem.mineFlashTimer > 0 ? ' | MINE HIT!' : '';
    hudEl.textContent = `MODE: ${activeMode.toUpperCase()} | WAVE: ${levelManager.wave} | SCORE: ${levelManager.score} | SHIELD: ${levelManager.shield}%${alertTag}`;
  }

  if (renderer.xr.isPresenting || isARSession) {
    renderer.render(scene, camera);
  } else {
    composer.render();
  }
});
