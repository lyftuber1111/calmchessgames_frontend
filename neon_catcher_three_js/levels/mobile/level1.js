export default {
  wave: 1,
  mode: 'mobile',
  layout: { accentColor: 0xff2a9d, baseFov: 74, cameraZ: 1.2 },
  turrets: [
    { angleDeg: -15, dist: 5.0, y: 1.65, fireInterval: 2.8, projectileSpeed: 3.6, mineChance: 0.14 },
    { angleDeg: 15, dist: 5.0, y: 1.65, fireInterval: 3.0, projectileSpeed: 3.6, mineChance: 0.14 },
  ],
  cores: [
    { angleDeg: 0, dist: 5.6, y: 1.9 },
    { angleDeg: -12, dist: 5.7, y: 1.4 },
    { angleDeg: 12, dist: 5.7, y: 1.4 },
  ],
};
