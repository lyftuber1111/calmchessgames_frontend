import * as THREE from 'three';
import { AssetLoader } from './utils/AssetLoader.js';
import { DeviceHUD } from './utils/DeviceHUD.js';
import { SpatialAudioPool } from './utils/SpatialAudioPool.js';
import { GraphicsPool } from './pools/GraphicsPool.js';
import { CharacterPool } from './pools/CharacterPool.js';
import { DesktopInput } from './systems/DesktopInput.js';
import { MobileInput } from './systems/MobileInput.js';
import { VRInput } from './systems/VRInput.js';
import { ARPlacement } from './systems/ARPlacement.js';
import { LevelManager } from './systems/LevelManager.js';

const scene = new THREE.Scene();

const playerRig = new THREE.Group();
scene.add(playerRig);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 1.6, 2);
playerRig.add(camera);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.xr.enabled = true;
document.body.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xffffff, 0x444466, 1.2));
const dirLight = new THREE.DirectionalLight(0xffffff, 1.5);
dirLight.position.set(3, 6, 4);
scene.add(dirLight);

const assetLoader = new AssetLoader();
const audioPool = new SpatialAudioPool(camera, scene, 12);
const graphicsPool = new GraphicsPool(scene, 30);
const characterPool = new CharacterPool(scene, 15);

const levelManager = new LevelManager(graphicsPool, characterPool, 2);
const deviceHUD = new DeviceHUD(renderer, (mode) => levelManager.setDeviceMode(mode));
levelManager.loadLevel(1);

const desktopInput = new DesktopInput(camera, renderer.domElement, playerRig);
const mobileInput = new MobileInput(camera, renderer.domElement, playerRig, () => {
  levelManager.nextLevel();
});
const vrInput = new VRInput(renderer, camera, playerRig, () => {
  levelManager.nextLevel();
});
const arPlacement = new ARPlacement(renderer, scene, (reticleMatrix) => {
  const spawnPos = new THREE.Vector3().setFromMatrixPosition(reticleMatrix);
  graphicsPool.acquire(spawnPos, null, { physics: false, movement: false });
});

renderer.xr.addEventListener('sessionstart', () => {
  playerRig.position.set(0, 0, 0);
  playerRig.rotation.set(0, 0, 0);
  camera.position.set(0, 0, 0);
});
renderer.xr.addEventListener('sessionend', () => {
  playerRig.position.set(0, 0, 0);
  playerRig.rotation.set(0, 0, 0);
  camera.position.set(0, 1.6, 2);
});

const _frustum = new THREE.Frustum();
const _projScreenMatrix = new THREE.Matrix4();
const _camWorldPos = new THREE.Vector3();
const clock = new THREE.Clock();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

renderer.setAnimationLoop((timestamp, frame) => {
  const deltaTime = clock.getDelta();
  const elapsedTime = clock.getElapsedTime();

  const isXR = renderer.xr.isPresenting;
  desktopInput.setEnabled(!isXR);
  mobileInput.setEnabled(!isXR);

  if (isXR) {
    vrInput.update(deltaTime);
    arPlacement.update(frame);
  } else {
    desktopInput.update(deltaTime);
    mobileInput.update(deltaTime);
  }

  const activeCam = isXR ? renderer.xr.getCamera() : camera;
  activeCam.updateMatrixWorld();
  activeCam.getWorldPosition(_camWorldPos);
  _projScreenMatrix.multiplyMatrices(activeCam.projectionMatrix, activeCam.matrixWorldInverse);
  _frustum.setFromProjectionMatrix(_projScreenMatrix);

  levelManager.update(_camWorldPos);
  graphicsPool.update(deltaTime, elapsedTime, _frustum, _camWorldPos);
  characterPool.update(deltaTime, elapsedTime, _frustum, _camWorldPos);

  renderer.render(scene, camera);
});

