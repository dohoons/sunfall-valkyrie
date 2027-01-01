import type * as THREE from 'three';

export type ChassisId = 'solaris' | 'ronin' | 'titan' | 'seraphim';

export type GameMode = 'campaign' | 'boss_rush' | 'endless';

export type GameState =
  | 'title'
  | 'launching'
  | 'playing'
  | 'upgrading'
  | 'paused'
  | 'victory'
  | 'defeat';

export type BiomeId =
  | 'canyon'
  | 'caldera'
  | 'cloudsea'
  | 'orbital'
  | 'eclipse'
  | 'night'
  | 'ionstorm'
  | 'trench'
  | 'glacier'
  | 'aurora'
  | 'stratosphere'
  | 'crimsonstorm';

export type QualityTier = 'high' | 'ultra';

export interface ChassisConfig {
  id: ChassisId;
  code: string;
  name: string;
  role: string;
  description: string;
  maxHull: number;
  maxShield: number;
  shieldRegenRate: number;
  shieldRegenDelay: number;
  moveSpeed: number;
  fireRate: number; // shots per second
  primaryDamage: number;
  primarySpeed: number;
  primaryColor: number;
  primaryKind: 'autocannon' | 'raillance' | 'shredder';
  maxLocks: number;
  missileDamage: number;
  missileReloadSec: number;
  rollCooldown: number;
  boostDrain: number;
  boostRegen: number;
  stats: {
    firepower: number;
    agility: number;
    armor: number;
    lock: number;
  };
  palette: {
    primary: number;
    secondary: number;
    accent: number;
    engine: number;
    canopy: number;
  };
}

export type EnemyArchetype =
  | 'wasp'
  | 'hornet'
  | 'striker'
  | 'frost_lancer'
  | 'phantom'
  | 'bastion'
  | 'pylon_turret'
  | 'cruiser'
  | 'carrier'
  | 'rival_ace'
  | 'white_fang'
  | 'gold_seraph'
  | 'boss_turret'
  | 'boss_pylon'
  | 'boss_core';

export interface Targetable {
  id: number;
  archetype: EnemyArchetype;
  name: string;
  mesh: THREE.Object3D;
  hp: number;
  maxHp: number;
  radius: number;
  scoreValue: number;
  alive: boolean;
  isBossPart: boolean;
  invulnerable: boolean;
  hitFlash: number;
  getWorldPosition(target: THREE.Vector3): THREE.Vector3;
}

export interface UpgradeOption {
  id: string;
  code: string;
  title: string;
  description: string;
  accent: 'amber' | 'ice' | 'vermilion';
}

export type ArmoryKey =
  | 'weapon'
  | 'missile'
  | 'hull'
  | 'shield'
  | 'thruster'
  | 'reactor';

export interface SaveRecord {
  bestScore: number;
  bestRank: string;
  bestChassis: string;
  unlockedStage?: number;
  stageRanks?: Record<number, string>;
  credits?: number;
  armoryLevels?: Partial<Record<ArmoryKey, number>>;
  seraphimUnlocked?: boolean;
}

export interface GameSettings {
  quality: QualityTier;
  volume: number; // 0..1
  muted: boolean;
  invertY: boolean;
}
