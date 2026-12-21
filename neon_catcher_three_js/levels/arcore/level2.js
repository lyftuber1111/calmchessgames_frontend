export default {
  wave: 2,
  mode: 'arcore',
  layout: { accentColor: 0x00f5d4 },
  xr: {
    headsetProfile: 'quest-passthrough-arcore',
    referenceSpace: 'local-floor',
    optionalFeatures: ['local-floor', 'bounded-floor', 'hit-test', 'plane-detection', 'hand-tracking', 'dom-overlay'],
    foveation: 0.5,
    handTracking: true,
    haptics: true,
    catchRadius: 0.82,
    rayCatchDist: 6.0,
    throwBoost: 2.5,
  },
  turrets: [
    { angleDeg: -28, dist: 4.2, y: 1.5, fireInterval: 2.4, projectileSpeed: 4.0, mineChance: 0.20 },
    { angleDeg: 0, dist: 4.8, y: 1.85, fireInterval: 2.5, projectileSpeed: 4.1, mineChance: 0.20 },
    { angleDeg: 28, dist: 4.2, y: 1.5, fireInterval: 2.4, projectileSpeed: 4.0, mineChance: 0.20 },
  ],
  cores: [
    { angleDeg: -20, dist: 4.9, y: 1.75 },
    { angleDeg: 20, dist: 4.9, y: 1.75 },
    { angleDeg: -10, dist: 4.5, y: 1.2 },
    { angleDeg: 10, dist: 4.5, y: 1.2 },
  ],
};
