export type LaneIndex = 0 | 1 | 2;
export type LaneMode = LaneIndex | 'auto';
export type Team = 'player' | 'enemy';

export type ShipClassId =
  | 'scout'
  | 'fighter'
  | 'corvette'
  | 'frigate'
  | 'support'
  | 'gunship';

export type EvolutionBranch = 'base' | 'A' | 'B';
export type EvolutionTier = 1 | 2 | 3 | 4;

export type ShipAbilityTag =
  | 'crit_burst'
  | 'mini_drones'
  | 'pierce_laser'
  | 'rapid_vulcan'
  | 'shield_pulse'
  | 'gravity_ram'
  | 'splash_cluster'
  | 'cryo_slow'
  | 'repair_beam'
  | 'barrier_aura'
  | 'overclock_aura'
  | 'siege_beam'
  | 'chain_lightning';

export interface ShipNodeSpec {
  id: string;
  classId: ShipClassId;
  tier: EvolutionTier;
  branch: EvolutionBranch;
  name: string;
  roleLabel: string;
  description: string;
  energyCost: number;
  cooldown: number;
  hp: number;
  shield: number;
  damage: number;
  attackRate: number;
  range: number;
  speed: number;
  radius: number;
  critChance: number;
  splashRadius: number;
  abilities: ShipAbilityTag[];
  evolveCostCredits: number;
  evolveCostCores: number;
  accentColor: string;
  projectileColor: string;
}

export interface ShipClassProgress {
  unlocked: boolean;
  tier: EvolutionTier;
  branch: EvolutionBranch;
  unlockedBranches: ('A' | 'B')[];
  upgradeLevel: number;
}

export type ModuleRarity = 'common' | 'rare' | 'epic' | 'legendary';

export type ModuleStatKey =
  | 'fleetDamagePct'
  | 'fleetHpPct'
  | 'fleetSpeedPct'
  | 'fireRatePct'
  | 'energyRegenPct'
  | 'deployDiscountPct'
  | 'vampiricPct'
  | 'critChancePct'
  | 'cryoSlowPct'
  | 'chainLightningChance'
  | 'mothershipShieldPct'
  | 'turretDpsPct';

export interface ModuleTemplate {
  templateId: string;
  name: string;
  shortDesc: string;
  statKey: ModuleStatKey;
  baseValue: number;
  perLevelValue: number;
  icon: string;
  accentColor: string;
}

export interface OwnedModule {
  uid: string;
  templateId: string;
  rarity: ModuleRarity;
  level: number;
}

export type SuperWeaponId = 'orbital_beam' | 'emp_pulse' | 'fleet_overdrive';

export interface MothershipUpgrades {
  hullLevel: number;
  turretLevel: number;
  energyLevel: number;
  superWeaponLevels: Record<SuperWeaponId, number>;
}

export type SectorId =
  | 'scrap_belt'
  | 'crimson_nebula'
  | 'obsidian_core'
  | 'endless';

export type FactionId = 'pirates' | 'bioswarm' | 'imperial';

export type EnemyArchetypeId =
  | 'pirate_skiff'
  | 'pirate_brawler'
  | 'pirate_bomber'
  | 'pirate_scrap_tank'
  | 'boss_iron_hulk'
  | 'swarm_mite'
  | 'swarm_spitter'
  | 'swarm_brood_pod'
  | 'swarm_ravager'
  | 'boss_brood_queen'
  | 'imp_striker'
  | 'imp_phalanx'
  | 'imp_rail_cruiser'
  | 'imp_obelisk'
  | 'boss_solar_dreadnought';

export interface EnemyUnitSpec {
  id: EnemyArchetypeId;
  faction: FactionId;
  name: string;
  isBoss?: boolean;
  hp: number;
  shield: number;
  damage: number;
  attackRate: number;
  range: number;
  speed: number;
  radius: number;
  splashRadius: number;
  bountyEnergy: number;
  abilities: ShipAbilityTag[];
  primaryColor: string;
  accentColor: string;
}

export interface WaveEntry {
  delaySec: number;
  enemyId: EnemyArchetypeId;
  lane: LaneIndex | 'random';
  count: number;
  spacingSec?: number;
}

export interface StageSpec {
  id: string;
  stageNumber: number;
  sectorId: Exclude<SectorId, 'endless'>;
  indexInSector: number;
  name: string;
  faction: FactionId;
  isBossStage: boolean;
  bossId?: EnemyArchetypeId;
  enemyBaseHp: number;
  enemyTurretDps: number;
  difficultyScale: number;
  recommendedPower: number;
  rewardCredits: number;
  rewardCores: number;
  moduleDropChance: number;
  guaranteedMinRarity?: ModuleRarity;
  waves: WaveEntry[];
}

export interface SaveState {
  version: number;
  credits: number;
  evoCores: number;
  ships: Record<ShipClassId, ShipClassProgress>;
  mothership: MothershipUpgrades;
  modules: OwnedModule[];
  equippedModuleUids: (string | null)[];
  stageStars: Record<string, number>;
  highestUnlockedStage: number;
  endlessBestWave: number;
  endlessBestTimeSec: number;
  soundMuted: boolean;
  playTimeSec: number;
  lastPlayedAt: number;
  slotName?: string;
}

export type SaveSlotId = 1 | 2 | 3;

export interface EvolutionProgressInfo {
  unlockedForms: number;
  totalForms: number;
  pct: number;
}

export interface LevelProgressInfo {
  stagesCleared: number;
  totalStages: number;
  highestUnlockedStage: number;
  pct: number;
  totalStars: number;
  maxStars: number;
}

export interface SaveSlotSummary {
  slotId: SaveSlotId;
  isEmpty: boolean;
  slotName: string;
  lastPlayedAt: number | null;
  playTimeSec: number;
  level: LevelProgressInfo;
  evo: EvolutionProgressInfo;
  fleetPower: number;
  credits: number;
  evoCores: number;
  endlessBestWave: number;
  save: SaveState | null;
}

export interface SaveStoreBundle {
  version: number;
  activeSlotId: SaveSlotId;
  slots: Record<SaveSlotId, SaveState | null>;
}

export type AdminPresetId = 'starter' | 'midgame' | 'apex_max';

export interface ComputedFleetBonuses {
  fleetDamageMult: number;
  fleetHpMult: number;
  fleetSpeedMult: number;
  fireRateMult: number;
  energyRegenMult: number;
  deployCostMult: number;
  vampiricPct: number;
  critChanceBonus: number;
  cryoSlowPct: number;
  chainLightningChance: number;
  mothershipShieldMult: number;
  turretDpsMult: number;
}

export interface BattleUnit {
  uid: number;
  team: Team;
  lane: LaneIndex;
  x: number;
  y: number;
  vx: number;
  radius: number;
  shipClassId?: ShipClassId;
  tier?: EvolutionTier;
  branch?: EvolutionBranch;
  enemyId?: EnemyArchetypeId;
  isBoss?: boolean;
  isMiniDrone?: boolean;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  damage: number;
  attackRate: number;
  attackCooldown: number;
  range: number;
  speed: number;
  critChance: number;
  splashRadius: number;
  abilities: ShipAbilityTag[];
  bountyEnergy: number;
  slowTimer: number;
  overclockTimer: number;
  barrierTimer: number;
  empStunTimer: number;
  hitFlashTimer: number;
  recoilOffset: number;
  specialTimer: number;
  accentColor: string;
  projectileColor: string;
}

export interface BattleProjectile {
  id: number;
  team: Team;
  lane: LaneIndex;
  kind:
    | 'bolt'
    | 'laser'
    | 'missile'
    | 'plasma'
    | 'cryo'
    | 'turret'
    | 'drone_shot';
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetX: number;
  targetY: number;
  damage: number;
  isCrit: boolean;
  splashRadius: number;
  pierceRemaining: number;
  hitUnitIds: number[];
  applyCryo: boolean;
  applyKnockback: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface BattleEffect {
  id: number;
  kind:
    | 'explosion'
    | 'hit_spark'
    | 'beam'
    | 'lightning'
    | 'shield_pulse'
    | 'cryo_ring'
    | 'heal_beam'
    | 'orbital_beam'
    | 'emp_wave'
    | 'overdrive_flash'
    | 'floating_text';
  x: number;
  y: number;
  x2?: number;
  y2?: number;
  radius?: number;
  color: string;
  text?: string;
  life: number;
  maxLife: number;
}

export interface MothershipState {
  team: Team;
  x: number;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  turretDps: number;
  turretCooldown: number;
  turretAngle: number;
  hitFlashTimer: number;
  faction?: FactionId;
}

export interface BattleOutcome {
  victory: boolean;
  isEndless: boolean;
  stageId: string;
  stars: number;
  creditsEarned: number;
  coresEarned: number;
  droppedModule: OwnedModule | null;
  enemiesDestroyed: number;
  unitsDeployed: number;
  durationSec: number;
  endlessWaveReached?: number;
  isFirstClear?: boolean;
}

export interface BattleState {
  stageId: string;
  sectorId: SectorId;
  stageName: string;
  isEndless: boolean;
  elapsedSec: number;
  speedMultiplier: 1 | 2;
  paused: boolean;
  status: 'running' | 'victory' | 'defeat';
  arenaWidth: number;
  arenaHeight: number;
  laneYs: [number, number, number];
  energy: number;
  maxEnergy: number;
  energyRegen: number;
  reactorLevel: number;
  reactorUpgradeCost: number;
  selectedLane: LaneMode;
  nextAutoLane: LaneIndex;
  shipCooldowns: Record<ShipClassId, number>;
  shipMaxCooldowns: Record<ShipClassId, number>;
  superWeaponCooldowns: Record<SuperWeaponId, number>;
  superWeaponMaxCooldowns: Record<SuperWeaponId, number>;
  overdriveActiveTimer: number;
  playerBase: MothershipState;
  enemyBase: MothershipState;
  units: BattleUnit[];
  projectiles: BattleProjectile[];
  effects: BattleEffect[];
  waveIndex: number;
  totalWaves: number;
  bossActive: boolean;
  bossName: string | null;
  bossHpRatio: number;
  screenShake: number;
  enemiesDestroyed: number;
  unitsDeployed: number;
  outcome: BattleOutcome | null;
}

export interface BattleHudSnapshot {
  stageName: string;
  sectorId: SectorId;
  isEndless: boolean;
  elapsedSec: number;
  speedMultiplier: 1 | 2;
  paused: boolean;
  status: 'running' | 'victory' | 'defeat';
  energy: number;
  maxEnergy: number;
  energyRegen: number;
  reactorLevel: number;
  reactorUpgradeCost: number;
  selectedLane: LaneMode;
  playerHp: number;
  playerMaxHp: number;
  playerShield: number;
  playerMaxShield: number;
  enemyHp: number;
  enemyMaxHp: number;
  shipCooldowns: Record<ShipClassId, number>;
  shipMaxCooldowns: Record<ShipClassId, number>;
  superWeaponCooldowns: Record<SuperWeaponId, number>;
  superWeaponMaxCooldowns: Record<SuperWeaponId, number>;
  overdriveActiveTimer: number;
  waveIndex: number;
  totalWaves: number;
  bossActive: boolean;
  bossName: string | null;
  bossHpRatio: number;
  outcome: BattleOutcome | null;
}
