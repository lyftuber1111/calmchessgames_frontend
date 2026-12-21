export default {
  wave: 3,
  mode: 'arcore',
  layout: { accentColor: 0x38f9d7 },
  xr: {
    headsetProfile: 'quest-passthrough-arcore',
    referenceSpace: 'local-floor',
    optionalFeatures: ['local-floor', 'bounded-floor', 'hit-test', 'plane-detection', 'hand-tracking', 'dom-overlay'],
    foveation: 0.5,
    handTracking: true,
    haptics: true,
    catchRadius: 0.8,
    rayCatchDist: 6.0,
    throwBoost: 2.6,
  },
  turrets: [
    { angleDeg: -34, dist: 4.2, y: 1.5, fireInterval: 2.05, projectileSpeed: 4.6, mineChance: 0.26 },
    { angleDeg: 0, dist: 5.0, y: 1.95, fireInterval: 2.0, projectileSpeed: 4.7, mineChance: 0.24 },
    { angleDeg: 34, dist: 4.2, y: 1.5, fireInterval: 2.05, projectileSpeed: 4.6, mineChance: 0.26 },
  ],
  cores: [
    { angleDeg: -26, dist: 5.1, y: 1.8 },
    { angleDeg: 0, dist: 5.2, y: 1.45 },
    { angleDeg: 26, dist: 5.1, y: 1.8 },
    { angleDeg: -12, dist: 4.6, y: 1.15 },
    { angleDeg: 12, dist: 4.6, y: 1.15 },
  ],
};
