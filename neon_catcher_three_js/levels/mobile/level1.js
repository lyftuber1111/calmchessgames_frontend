export default {
  wave: 1,
  mode: 'mobile',
  layout: { accentColor: 0x00f0ff, baseFov: 68, cameraZ: 1.0, landscapeDistOffset: 2.0, landscapeHostileScale: 1.03 },
  turrets: [
    { angleDeg: -26, dist: 7.5, y: 1.8, fireInterval: 2.6, projectileSpeed: 4.8, mineChance: 0.16 },
    { angleDeg: 26, dist: 7.5, y: 1.8, fireInterval: 2.8, projectileSpeed: 4.8, mineChance: 0.16 },
  ],
  cores: [
    { angleDeg: 0, dist: 8.4, y: 2.15 },
    { angleDeg: -16, dist: 8.8, y: 1.45 },
    { angleDeg: 16, dist: 8.8, y: 1.45 },
  ],
};
