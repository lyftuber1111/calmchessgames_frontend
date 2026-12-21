export default {
  wave: 3,
  mode: 'desktop',
  layout: { accentColor: 0xff2a9d, baseFov: 68, cameraZ: 1.0 },
  turrets: [
    { angleDeg: -40, dist: 7.4, y: 1.8, fireInterval: 1.85, projectileSpeed: 7.0, mineChance: 0.30 },
    { angleDeg: -15, dist: 8.8, y: 2.45, fireInterval: 2.0, projectileSpeed: 7.2, mineChance: 0.28 },
    { angleDeg: 15, dist: 8.8, y: 2.45, fireInterval: 2.0, projectileSpeed: 7.2, mineChance: 0.28 },
    { angleDeg: 40, dist: 7.4, y: 1.8, fireInterval: 1.85, projectileSpeed: 7.0, mineChance: 0.30 },
  ],
  cores: [
    { angleDeg: -28, dist: 9.2, y: 2.35 },
    { angleDeg: 0, dist: 9.4, y: 1.7 },
    { angleDeg: 28, dist: 9.2, y: 2.35 },
    { angleDeg: -14, dist: 8.0, y: 1.35 },
    { angleDeg: 14, dist: 8.0, y: 1.35 },
  ],
};
