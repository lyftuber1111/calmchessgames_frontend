import type { OverclockUpgradeDef, OverclockUpgradeId } from './types';

export interface SectorConfig {
  index: number; // 1..5
  code: string;
  name: string;
  speedMult: number;
  fogColor: number;
  fogDensity: number;
  bgColor: number;
  accentColor: number;
  secondaryColor: number;
  bossName: string;
  curveAmp: number;
}

export const SECTORS: readonly SectorConfig[] = [
  {
    index: 1,
    code: 'SECTOR 01',
    name: 'OUTER CAUSEWAY',
    speedMult: 1.0,
    fogColor: 0x040714,
    fogDensity: 0.0086,
    bgColor: 0x040714,
    accentColor: 0x00f0ff,
    secondaryColor: 0xff1f8e,
    bossName: 'AEGIS DREADNOUGHT',
    curveAmp: 1.0,
  },
  {
    index: 2,
    code: 'SECTOR 02',
    name: 'ORBITAL RAIL-YARD',
    speedMult: 1.15,
    fogColor: 0x050b1f,
    fogDensity: 0.0088,
    bgColor: 0x050b1f,
    accentColor: 0xff9e00,
    secondaryColor: 0x00e5ff,
    bossName: 'HYPERION RAIL-CARRIER',
    curveAmp: 1.45,
  },
  {
    index: 3,
    code: 'SECTOR 03',
    name: 'AEGIS SKY-BRIDGE',
    speedMult: 1.3,
    fogColor: 0x0c0720,
    fogDensity: 0.0085,
    bgColor: 0x0b061d,
    accentColor: 0x9e5cff,
    secondaryColor: 0x00f0ff,
    bossName: 'OBSIDIAN TWIN-VALKYRIES',
    curveAmp: 1.8,
  },
  {
    index: 4,
    code: 'SECTOR 04',
    name: 'DREADNOUGHT DRYDOCK',
    speedMult: 1.45,
    fogColor: 0x160510,
    fogDensity: 0.009,
    bgColor: 0x14040e,
    accentColor: 0xff2a6d,
    secondaryColor: 0xff9e00,
    bossName: 'FORGE-TITAN LEVIATHAN',
    curveAmp: 2.1,
  },
  {
    index: 5,
    code: 'SECTOR 05',
    name: 'SINGULARITY SPIRE',
    speedMult: 1.6,
    fogColor: 0x03050c,
    fogDensity: 0.0082,
    bgColor: 0x03050c,
    accentColor: 0x00f0ff,
    secondaryColor: 0xffb700,
    bossName: 'SINGULARITY SOVEREIGN',
    curveAmp: 2.35,
  },
];

export function getSectorConfig(sectorNumber: number): SectorConfig {
  if (sectorNumber <= SECTORS.length) {
    return SECTORS[Math.max(0, sectorNumber - 1)];
  }
  const base = SECTORS[(sectorNumber - 1) % SECTORS.length];
  const overdriveTier = sectorNumber - SECTORS.length;
  return {
    ...base,
    index: sectorNumber,
    code: `OVERDRIVE ${String(overdriveTier).padStart(2, '0')}`,
    name: `${base.name} // OMEGA`,
    speedMult: 1.6 + overdriveTier * 0.08,
    bossName: `${base.bossName} OMEGA`,
  };
}

export const OVERCLOCK_UPGRADES: readonly OverclockUpgradeDef[] = [
  {
    id: 'cryo_drift',
    name: 'CRYO-DRIFT VENTS',
    tag: 'THERMAL',
    description: 'Dodging cools 75% Spread heat & boosts passive cooling by 35%.',
  },
  {
    id: 'tri_beam',
    name: 'TRI-BEAM RAIL',
    tag: 'ORDNANCE',
    description: 'Widens piercing Rail Gun beam by 70% & increases Rail damage by 30%.',
  },
  {
    id: 'ricochet_buckler',
    name: 'RICOCHET BUCKLER',
    tag: 'DEFENSE',
    description: 'Shield Deflect chains cyan lances to 2 nearby enemies & +1 max Shield.',
  },
  {
    id: 'twin_wingman',
    name: 'TWIN WINGMAN PROTOCOL',
    tag: 'DRONES',
    description: 'Deploys dual autonomous cyan escort drones firing synced plasma bolts.',
  },
];

export function pickUpgradeChoices(owned: Set<OverclockUpgradeId>, count = 3): OverclockUpgradeDef[] {
  const unowned = OVERCLOCK_UPGRADES.filter((u) => !owned.has(u.id));
  const pool = unowned.length >= count ? [...unowned] : [...OVERCLOCK_UPGRADES];
  // Shuffle deterministically-enough via Fisher-Yates
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}
