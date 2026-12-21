export default {
  wave: 2,
  mode: 'vr',
  layout: { accentColor: 0x00d9ff },
  xr: {
    headsetProfile: 'meta-quest',
    referenceSpace: 'local-floor',
    optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking', 'layers'],
    foveation: 0.5,
    handTracking: true,
    haptics: true,
    catchRadius: 0.8,
    rayCatchDist: 5.5,
    throwBoost: 2.7,
  },
  turrets: [
    { angleDeg: -70, dist: 6.0, y: 1.75, fireInterval: 1.95, projectileSpeed: 7.0, mineChance: 0.24 },
    { angleDeg: -26, dist: 7.2, y: 2.2, fireInterval: 2.05, projectileSpeed: 7.2, mineChance: 0.24 },
    { angleDeg: 26, dist: 7.2, y: 2.2, fireInterval: 2.05, projectileSpeed: 7.2, mineChance: 0.24 },
    { angleDeg: 70, dist: 6.0, y: 1.75, fireInterval: 1.95, projectileSpeed: 7.0, mineChance: 0.24 },
  ],
  cores: [
    { angleDeg: -60, dist: 7.5, y: 2.1 },
    { angleDeg: -20, dist: 8.0, y: 1.5 },
    { angleDeg: 20, dist: 8.0, y: 1.5 },
    { angleDeg: 60, dist: 7.5, y: 2.1 },
  ],
};
