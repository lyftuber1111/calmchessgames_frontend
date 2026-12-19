import * as THREE from 'three';

export const levelData = {
  id: 1,
  mode: 'desktop',
  name: 'Level 1 (DESKTOP)',
  streamRadius: 25,
  unstreamRadius: 32,
  tuning: { speedMultiplier: 1, targetScale: 1 },
  props: [
    { pos: new THREE.Vector3(-2, 0.25, -4), config: { physics: false, movement: false } },
    { pos: new THREE.Vector3(2, 0.25, -4), config: { physics: false, movement: false } }
  ],
  characters: [
    { pos: new THREE.Vector3(0, 0, -6), config: { physics: true, movement: true, health: 100 } }
  ]
};
