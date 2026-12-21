export default {
  wave: 1,
  mode: 'desktop',
  layout: { accentColor: 0x00f0ff, baseFov: 68, cameraZ: 1.0 },
  turrets: [
    { angleDeg: -26, dist: 7.5, y: 1.8, fireInterval: 2.6, projectileSpeed: 5.0, mineChance: 0.16 },
    { angleDeg: 26, dist: 7.5, y: 1.8, fireInterval: 2.8, projectileSpeed: 5.0, mineChance: 0.16 },
  ],
  cores: [
    { angleDeg: 0, dist: 8.4, y: 2.1 },
    { angleDeg: -16, dist: 8.8, y: 1.5 },
    { angleDeg: 16, dist: 8.8, y: 1.5 },
  ],
};
