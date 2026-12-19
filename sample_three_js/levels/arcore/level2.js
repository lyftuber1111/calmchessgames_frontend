import * as THREE from 'three';

export const levelData = {
  id: 2,
  mode: 'arcore',
  name: 'Level 2 (ARCORE)',
  streamRadius: 25,
  unstreamRadius: 32,
  tuning: { speedMultiplier: 0.85, targetScale: 0.85 },
  props: [
    { pos: new THREE.Vector3(-3, 0.25, -2.5), config: { physics: false, movement: false } },
    { pos: new THREE.Vector3(0, 0.25, -3.5), config: { physics: false, movement: false } },
    { pos: new THREE.Vector3(3, 0.25, -2.5), config: { physics: false, movement: false } }
  ],
  characters: [
    { pos: new THREE.Vector3(-2, 0, -6.5), config: { physics: true, movement: true, health: 100 } },
    { pos: new THREE.Vector3(2, 0, -6.5), config: { physics: true, movement: true, health: 100 } }
  ]
};
