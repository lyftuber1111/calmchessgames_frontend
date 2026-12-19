import * as THREE from 'three';

export const levelData = {
  id: 1,
  mode: 'mobile',
  name: 'Level 1 (MOBILE)',
  streamRadius: 25,
  unstreamRadius: 32,
  tuning: { speedMultiplier: 0.8, targetScale: 1.15 },
  props: [
    { pos: new THREE.Vector3(-2, 0.25, -2.8), config: { physics: false, movement: false } },
    { pos: new THREE.Vector3(2, 0.25, -2.8), config: { physics: false, movement: false } }
  ],
  characters: [
    { pos: new THREE.Vector3(0, 0, -4.8), config: { physics: true, movement: true, health: 100 } }
  ]
};
