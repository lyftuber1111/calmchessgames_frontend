export default {
  wave: 2,
  mode: 'mobile',
  layout: { accentColor: 0x00d9ff, baseFov: 74, cameraZ: 1.2 },
  turrets: [
    { angleDeg: -20, dist: 5.2, y: 1.7, fireInterval: 2.4, projectileSpeed: 4.2, mineChance: 0.20 },
    { angleDeg: 0, dist: 5.8, y: 2.1, fireInterval: 2.6, projectileSpeed: 4.2, mineChance: 0.20 },
    { angleDeg: 20, dist: 5.2, y: 1.7, fireInterval: 2.4, projectileSpeed: 4.2, mineChance: 0.20 },
  ],
  cores: [
    { angleDeg: -15, dist: 5.9, y: 2.0 },
    { angleDeg: 15, dist: 5.9, y: 2.0 },
    { angleDeg: -7, dist: 5.3, y: 1.35 },
    { angleDeg: 7, dist: 5.3, y: 1.35 },
  ],
};
