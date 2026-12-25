import type { SectorConfig } from '../src/sectors';
import type {
  DeviceLevelTuning,
  DeviceType,
  HologramPoolConfig,
  LevelImagesManifest,
  LevelPoolCapacities,
} from '../src/types';

export interface DeviceLevelDefinition {
  levelName: string; // e.g. 'sector1'..'sector5'
  sectorIndex: number; // 1..5
  deviceType: DeviceType;
  poolFile: string; // e.g. 'pools/pool_sector1_desktop.ts'
  hologramPoolFile: string; // Dedicated hologram animation pool separate from graphics pool
  imagesDir: string; // e.g. 'levels/desktop/images_sector1_desktop'
  sector: SectorConfig;
  tuning: DeviceLevelTuning;
  images: LevelImagesManifest;
  poolCapacities: LevelPoolCapacities;
  hologramPool: HologramPoolConfig;
}

export interface DeviceLevelPack {
  deviceType: DeviceType;
  levels: readonly DeviceLevelDefinition[];
  getLevel(sectorNumber: number): DeviceLevelDefinition;
}
