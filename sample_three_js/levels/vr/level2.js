import * as THREE from 'three';

export const levelData = {
  id: 2,
  mode: 'vr',
  name: 'Level 2 (VR)',
  streamRadius: 25,
  unstreamRadius: 32,
  tuning: { speedMultiplier: 1.15, targetScale: 1 },
  props: [
    { pos: new THREE.Vector3(-3, 0.25, -4.5), config: { physics: false, movement: false } },
    { pos: new THREE.Vector3(0, 0.25, -5.5), config: { physics: false, movement: false } },
    { pos: new THREE.Vector3(3, 0.25, -4.5), config: { physics: false, movement: false } }
  ],
  characters: [
    { pos: new THREE.Vector3(-2, 0, -8.5), config: { physics: true, movement: true, health: 100 } },
    { pos: new THREE.Vector3(2, 0, -8.5), config: { physics: true, movement: true, health: 100 } }
  ]
};
