export default {
  wave: 3,
  mode: 'vr',
  xr: {
    headsetProfile: 'meta-quest',
    referenceSpace: 'local-floor',
    optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking', 'layers'],
    foveation: 0.5,
    handTracking: true,
    haptics: true,
    catchRadius: 0.78,
    rayCatchDist: 5.5,
    throwBoost: 2.8,
  },
  turrets: [
    { angleDeg: -90, dist: 5.8, y: 1.75, fireInterval: 1.7, projectileSpeed: 8.0, mineChance: 0.30 },
    { angleDeg: -42, dist: 7.0, y: 2.3, fireInterval: 1.75, projectileSpeed: 8.2, mineChance: 0.28 },
    { angleDeg: 0, dist: 8.2, y: 2.45, fireInterval: 1.75, projectileSpeed: 8.2, mineChance: 0.28 },
    { angleDeg: 42, dist: 7.0, y: 2.3, fireInterval: 1.75, projectileSpeed: 8.2, mineChance: 0.28 },
    { angleDeg: 90, dist: 5.8, y: 1.75, fireInterval: 1.7, projectileSpeed: 8.0, mineChance: 0.30 },
  ],
  cores: [
    { angleDeg: -78, dist: 7.4, y: 2.0 },
    { angleDeg: -34, dist: 8.4, y: 1.6 },
    { angleDeg: 0, dist: 8.8, y: 1.8 },
    { angleDeg: 34, dist: 8.4, y: 1.6 },
    { angleDeg: 78, dist: 7.4, y: 2.0 },
  ],
};
