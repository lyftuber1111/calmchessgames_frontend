export default {
  wave: 2,
  mode: 'desktop',
  layout: { accentColor: 0x00d4ff, baseFov: 68, cameraZ: 1.0 },
  turrets: [
    { angleDeg: -34, dist: 7.8, y: 1.9, fireInterval: 2.2, projectileSpeed: 6.0, mineChance: 0.24 },
    { angleDeg: 0, dist: 8.5, y: 2.35, fireInterval: 2.4, projectileSpeed: 6.1, mineChance: 0.22 },
    { angleDeg: 34, dist: 7.8, y: 1.9, fireInterval: 2.2, projectileSpeed: 6.0, mineChance: 0.24 },
  ],
  cores: [
    { angleDeg: -24, dist: 9.0, y: 2.2 },
    { angleDeg: 24, dist: 9.0, y: 2.2 },
    { angleDeg: -10, dist: 8.2, y: 1.4 },
    { angleDeg: 10, dist: 8.2, y: 1.4 },
  ],
};
