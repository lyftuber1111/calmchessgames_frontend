export default {
  wave: 1,
  mode: 'arcore',
  layout: { accentColor: 0x00f5a0 },
  xr: {
    headsetProfile: 'quest-passthrough-arcore',
    referenceSpace: 'local-floor',
    optionalFeatures: ['local-floor', 'bounded-floor', 'hit-test', 'plane-detection', 'hand-tracking', 'dom-overlay'],
    foveation: 0.5,
    handTracking: true,
    haptics: true,
    catchRadius: 0.85,
    rayCatchDist: 6.0,
    throwBoost: 2.4,
  },
  turrets: [
    { angleDeg: -22, dist: 4.0, y: 1.45, fireInterval: 2.8, projectileSpeed: 3.4, mineChance: 0.14 },
    { angleDeg: 22, dist: 4.0, y: 1.45, fireInterval: 3.0, projectileSpeed: 3.4, mineChance: 0.14 },
  ],
  cores: [
    { angleDeg: 0, dist: 4.6, y: 1.65 },
    { angleDeg: -16, dist: 4.7, y: 1.25 },
    { angleDeg: 16, dist: 4.7, y: 1.25 },
  ],
};
