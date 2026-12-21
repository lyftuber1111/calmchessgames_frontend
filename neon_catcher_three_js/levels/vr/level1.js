export default {
  wave: 1,
  mode: 'vr',
  layout: { accentColor: 0x00f5d4 },
  xr: {
    headsetProfile: 'meta-quest',
    referenceSpace: 'local-floor',
    optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking', 'layers'],
    foveation: 0.5,
    handTracking: true,
    haptics: true,
    catchRadius: 0.82,
    rayCatchDist: 5.5,
    throwBoost: 2.6,
  },
  turrets: [
    { angleDeg: -50, dist: 6.2, y: 1.65, fireInterval: 2.3, projectileSpeed: 5.8, mineChance: 0.18 },
    { angleDeg: 0, dist: 7.0, y: 2.0, fireInterval: 2.4, projectileSpeed: 6.0, mineChance: 0.18 },
    { angleDeg: 50, dist: 6.2, y: 1.65, fireInterval: 2.3, projectileSpeed: 5.8, mineChance: 0.18 },
  ],
  cores: [
    { angleDeg: -34, dist: 7.4, y: 1.95 },
    { angleDeg: 34, dist: 7.4, y: 1.95 },
    { angleDeg: 0, dist: 7.8, y: 1.45 },
  ],
};
