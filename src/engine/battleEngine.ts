import { computeFleetBonuses, rollModuleDrop } from '../data/modules';
import { getMothershipStats, SUPER_WEAPON_ORDER } from '../data/mothership';
import { getShipStats, SHIP_CLASS_ORDER } from '../data/ships';
import { ENEMY_SPECS } from '../data/stages';
import type {
  BattleEffect,
  BattleHudSnapshot,
  BattleOutcome,
  BattleProjectile,
  BattleState,
  BattleUnit,
  ComputedFleetBonuses,
  EnemyArchetypeId,
  FactionId,
  LaneIndex,
  LaneMode,
  MothershipState,
  OwnedModule,
  SaveState,
  ShipAbilityTag,
  ShipClassId,
  ShipNodeSpec,
  StageSpec,
  SuperWeaponId,
} from '../types/game';
import { sfx } from './audio';

export const ARENA_WIDTH = 1280;
export const ARENA_HEIGHT = 540;
export const LANE_YS: [number, number, number] = [135, 270, 405];
export const PLAYER_BASE_X = 88;
export const ENEMY_BASE_X = 1192;

const MAX_REACTOR_LEVEL = 6;
const MAX_MINI_DRONES_PER_TEAM = 6;
const TURRET_RANGE = 540;
const TURRET_INTERVAL = 0.72;

interface ScheduledSpawn {
  spawnAtSec: number;
  enemyId: EnemyArchetypeId;
  lane: LaneIndex | 'random';
  waveIdx: number;
}

interface ProjectileMeta {
  sourceUnitId: number;
  isSiege: boolean;
  hasChainAbility: boolean;
  hasGravityRam: boolean;
  hasCritBurst: boolean;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function getReactorUpgradeCost(level: number): number {
  if (level >= MAX_REACTOR_LEVEL) return 0;
  return 45 + (level - 1) * 30;
}

function pickRandomLane(): LaneIndex {
  return Math.floor(Math.random() * 3) as LaneIndex;
}

export class BattleEngine {
  public readonly state: BattleState;
  public adminGodMode = false;
  public adminZeroCooldown = false;
  public adminInfiniteEnergy = false;

  private readonly save: SaveState;
  private readonly stage: StageSpec | null;
  private readonly bonuses: ComputedFleetBonuses;
  private readonly mothershipStats: ReturnType<typeof getMothershipStats>;
  private readonly shipStatsByClass: Record<ShipClassId, ShipNodeSpec>;
  private readonly unlockedClasses: Record<ShipClassId, boolean>;

  private nextUid = 1;
  private scheduledSpawns: ScheduledSpawn[] = [];
  private nextSpawnCursor = 0;
  private nextEndlessWaveAt = 1.5;
  private nextReinforcementAt = 999999;
  private bossDefeated = false;
  private bossEscortTimers = new Map<number, number>();
  private projectileMeta = new Map<number, ProjectileMeta>();

  constructor(save: SaveState, stageOrEndless: StageSpec | 'endless') {
    this.save = save;
    this.stage = stageOrEndless === 'endless' ? null : stageOrEndless;
    this.bonuses = computeFleetBonuses(save);
    this.mothershipStats = getMothershipStats(save.mothership, this.bonuses);

    const shipStats = {} as Record<ShipClassId, ShipNodeSpec>;
    const unlocked = {} as Record<ShipClassId, boolean>;
    const shipCooldowns = {} as Record<ShipClassId, number>;
    const shipMaxCooldowns = {} as Record<ShipClassId, number>;

    for (const classId of SHIP_CLASS_ORDER) {
      const progress = save.ships[classId];
      unlocked[classId] = Boolean(progress?.unlocked);
      const stats = getShipStats(
        classId,
        progress ?? {
          unlocked: false,
          tier: 1,
          branch: 'base',
          unlockedBranches: [],
          upgradeLevel: 1,
        },
        this.bonuses,
      );
      shipStats[classId] = stats;
      shipCooldowns[classId] = 0;
      shipMaxCooldowns[classId] = stats.cooldown;
    }

    this.shipStatsByClass = shipStats;
    this.unlockedClasses = unlocked;

    const superWeaponCooldowns = {} as Record<SuperWeaponId, number>;
    const superWeaponMaxCooldowns = {} as Record<SuperWeaponId, number>;
    for (const id of SUPER_WEAPON_ORDER) {
      superWeaponCooldowns[id] = 0;
      superWeaponMaxCooldowns[id] = this.mothershipStats.superWeapons[id].cooldown;
    }

    const isEndless = this.stage === null;
    const enemyBaseMaxHp = isEndless ? 25000 : this.stage!.enemyBaseHp;
    const enemyBaseShield = isEndless
      ? 2500
      : this.stage!.isBossStage
        ? Math.round(this.stage!.enemyBaseHp * 0.15)
        : Math.round(Math.max(0, this.stage!.stageNumber - 1) * 28);
    const enemyTurretDps = isEndless ? 44 : this.stage!.enemyTurretDps;
    const enemyFaction: FactionId = isEndless ? 'imperial' : this.stage!.faction;

    this.state = {
      stageId: isEndless ? 'endless' : this.stage!.id,
      sectorId: isEndless ? 'endless' : this.stage!.sectorId,
      stageName: isEndless ? 'Endless Frontier' : this.stage!.name,
      isEndless,
      elapsedSec: 0,
      speedMultiplier: 1,
      paused: false,
      status: 'running',
      arenaWidth: ARENA_WIDTH,
      arenaHeight: ARENA_HEIGHT,
      laneYs: [...LANE_YS] as [number, number, number],
      energy: this.mothershipStats.startEnergy,
      maxEnergy: this.mothershipStats.maxEnergy,
      energyRegen: this.mothershipStats.energyRegen,
      reactorLevel: 1,
      reactorUpgradeCost: getReactorUpgradeCost(1),
      selectedLane: 'auto',
      nextAutoLane: 0,
      shipCooldowns,
      shipMaxCooldowns,
      superWeaponCooldowns,
      superWeaponMaxCooldowns,
      overdriveActiveTimer: 0,
      playerBase: {
        team: 'player',
        x: PLAYER_BASE_X,
        hp: this.mothershipStats.maxHp,
        maxHp: this.mothershipStats.maxHp,
        shield: this.mothershipStats.maxShield,
        maxShield: this.mothershipStats.maxShield,
        turretDps: this.mothershipStats.turretDps,
        turretCooldown: 0.4,
        turretAngle: 0,
        hitFlashTimer: 0,
      },
      enemyBase: {
        team: 'enemy',
        x: ENEMY_BASE_X,
        hp: enemyBaseMaxHp,
        maxHp: enemyBaseMaxHp,
        shield: enemyBaseShield,
        maxShield: enemyBaseShield,
        turretDps: enemyTurretDps,
        turretCooldown: 0.9,
        turretAngle: Math.PI,
        hitFlashTimer: 0,
        faction: enemyFaction,
      },
      units: [],
      projectiles: [],
      effects: [],
      waveIndex: 0,
      totalWaves: isEndless ? 0 : this.stage!.waves.length,
      bossActive: false,
      bossName: null,
      bossHpRatio: 0,
      screenShake: 0,
      enemiesDestroyed: 0,
      unitsDeployed: 0,
      outcome: null,
    };

    if (this.stage) {
      let lastWaveEnd = 0;
      this.stage.waves.forEach((entry, idx) => {
        const spacing = entry.spacingSec ?? 1.5;
        for (let i = 0; i < entry.count; i += 1) {
          const spawnAtSec = entry.delaySec + i * spacing;
          lastWaveEnd = Math.max(lastWaveEnd, spawnAtSec);
          this.scheduledSpawns.push({
            spawnAtSec,
            enemyId: entry.enemyId,
            lane: entry.lane,
            waveIdx: idx + 1,
          });
        }
      });
      this.scheduledSpawns.sort((a, b) => a.spawnAtSec - b.spawnAtSec);
      this.nextReinforcementAt = lastWaveEnd + 11;
    }
  }

  public setLane(lane: LaneMode): void {
    this.state.selectedLane = lane;
  }

  public setSpeed(mult: 1 | 2): void {
    this.state.speedMultiplier = mult;
  }

  public setPaused(paused: boolean): void {
    this.state.paused = paused;
  }

  public upgradeReactor(): boolean {
    if (this.state.status !== 'running') return false;
    if (this.state.reactorLevel >= MAX_REACTOR_LEVEL) return false;
    const cost = this.state.reactorUpgradeCost;
    if (cost <= 0 || this.state.energy < cost) return false;

    this.state.energy -= cost;
    this.state.reactorLevel += 1;
    this.state.reactorUpgradeCost = getReactorUpgradeCost(this.state.reactorLevel);
    this.state.maxEnergy += 30;
    this.state.energyRegen = Number(
      (this.state.energyRegen + 2.6 * this.bonuses.energyRegenMult).toFixed(2),
    );

    this.spawnEffect({
      kind: 'floating_text',
      x: this.state.playerBase.x + 30,
      y: 205,
      color: '#34d399',
      text: `REACTOR LV.${this.state.reactorLevel}`,
      life: 1.0,
      maxLife: 1.0,
    });
    sfx.playUpgrade();
    return true;
  }

  public deployShip(classId: ShipClassId, laneOverride?: LaneIndex): boolean {
    if (this.state.status !== 'running') return false;
    if (!this.unlockedClasses[classId]) return false;
    if (this.state.shipCooldowns[classId] > 0) return false;

    const stats = this.shipStatsByClass[classId];
    if (!stats || this.state.energy < stats.energyCost) return false;

    const lane = this.resolveDeployLane(laneOverride);
    this.state.energy -= stats.energyCost;
    this.state.shipCooldowns[classId] = stats.cooldown;
    this.state.unitsDeployed += 1;

    const progress = this.save.ships[classId];
    const yJitter = ((this.state.unitsDeployed % 3) - 1) * 4;
    const unit: BattleUnit = {
      uid: this.nextUid++,
      team: 'player',
      lane,
      x: PLAYER_BASE_X + 54,
      y: this.state.laneYs[lane] + yJitter,
      vx: stats.speed,
      radius: stats.radius,
      shipClassId: classId,
      tier: progress?.tier ?? 1,
      branch: progress?.branch ?? 'base',
      hp: stats.hp,
      maxHp: stats.hp,
      shield: stats.shield,
      maxShield: stats.shield,
      damage: stats.damage,
      attackRate: stats.attackRate,
      attackCooldown: 0.15,
      range: stats.range,
      speed: stats.speed,
      critChance: stats.critChance,
      splashRadius: stats.splashRadius,
      abilities: [...stats.abilities],
      bountyEnergy: 0,
      slowTimer: 0,
      overclockTimer: this.state.overdriveActiveTimer > 0 ? 1.5 : 0,
      barrierTimer: 0,
      empStunTimer: 0,
      hitFlashTimer: 0,
      recoilOffset: 0,
      specialTimer: this.getInitialSpecialTimer(stats.abilities),
      accentColor: stats.accentColor,
      projectileColor: stats.projectileColor,
    };

    this.state.units.push(unit);
    sfx.playDeploy();
    return true;
  }

  public triggerSuperWeapon(id: SuperWeaponId): boolean {
    if (this.state.status !== 'running') return false;
    if (this.state.superWeaponCooldowns[id] > 0) return false;

    const weapon = this.mothershipStats.superWeapons[id];
    this.state.superWeaponCooldowns[id] = weapon.cooldown;

    if (id === 'orbital_beam') {
      const targetLane = this.pickOrbitalBeamLane();
      const laneY = this.state.laneYs[targetLane];
      const laneEnemies = this.state.units.filter(
        (u) => u.team === 'enemy' && u.lane === targetLane && u.hp > 0,
      );

      let focalX = 640;
      if (laneEnemies.length > 0) {
        focalX =
          laneEnemies.reduce((sum, u) => sum + u.x, 0) / laneEnemies.length;
      }

      for (const enemy of laneEnemies) {
        this.applyDamageToUnit(enemy, weapon.power, null, false);
        this.spawnEffect({
          kind: 'hit_spark',
          x: enemy.x,
          y: enemy.y,
          radius: 18,
          color: '#7dd3fc',
          life: 0.3,
          maxLife: 0.3,
        });
      }

      const baseDmg = Math.round(weapon.power * 0.45);
      this.applyDamageToBase(this.state.enemyBase, baseDmg);
      this.spawnEffect({
        kind: 'orbital_beam',
        x: Math.max(220, focalX),
        y: laneY,
        radius: 58,
        color: '#38bdf8',
        life: weapon.durationSec,
        maxLife: weapon.durationSec,
      });
      this.spawnEffect({
        kind: 'floating_text',
        x: this.state.enemyBase.x - 45,
        y: laneY - 24,
        color: '#38bdf8',
        text: `-${baseDmg}!`,
        life: 0.9,
        maxLife: 0.9,
      });
      this.state.screenShake = Math.max(this.state.screenShake, 12);
      sfx.playOrbitalBeam();
    } else if (id === 'emp_pulse') {
      this.spawnEffect({
        kind: 'emp_wave',
        x: ARENA_WIDTH * 0.5,
        y: ARENA_HEIGHT * 0.5,
        radius: 720,
        color: '#a855f7',
        life: 0.75,
        maxLife: 0.75,
      });

      for (const enemy of this.state.units) {
        if (enemy.team !== 'enemy' || enemy.hp <= 0) continue;
        enemy.shield = enemy.shield * 0.5;
        const stunSec = enemy.isBoss
          ? weapon.durationSec * 0.55
          : weapon.durationSec;
        enemy.empStunTimer = Math.max(enemy.empStunTimer, stunSec);
        this.applyDamageToUnit(enemy, weapon.power, null, false);
      }

      this.state.enemyBase.shield = this.state.enemyBase.shield * 0.5;
      this.state.screenShake = Math.max(this.state.screenShake, 9);
      sfx.playEmp();
    } else if (id === 'fleet_overdrive') {
      this.state.overdriveActiveTimer = Math.max(
        this.state.overdriveActiveTimer,
        weapon.durationSec,
      );
      this.state.energy = Math.min(
        this.state.maxEnergy,
        this.state.energy + weapon.power,
      );

      for (const ally of this.state.units) {
        if (ally.team === 'player' && ally.hp > 0) {
          ally.overclockTimer = Math.max(ally.overclockTimer, weapon.durationSec);
        }
      }

      this.spawnEffect({
        kind: 'overdrive_flash',
        x: 0,
        y: 0,
        color: '#facc15',
        life: 0.65,
        maxLife: 0.65,
      });
      this.spawnEffect({
        kind: 'floating_text',
        x: this.state.playerBase.x + 56,
        y: 205,
        color: '#facc15',
        text: `+${weapon.power} ENERGY!`,
        life: 1.0,
        maxLife: 1.0,
      });
      sfx.playOverdrive();
    }

    this.cleanupDeadUnits();
    return true;
  }

  public step(dtSec: number): void {
    const safeDt = clamp(dtSec, 0, 0.05);
    if (safeDt <= 0 || this.state.paused) return;

    if (this.state.status !== 'running') {
      this.stepEffectsOnly(safeDt);
      return;
    }

    const totalSimDt = safeDt * this.state.speedMultiplier;
    const subSteps = totalSimDt > 0.032 ? Math.ceil(totalSimDt / 0.032) : 1;
    const subDt = totalSimDt / subSteps;

    for (let i = 0; i < subSteps; i += 1) {
      if (this.state.status !== 'running') break;
      this.stepSimulation(subDt);
    }
  }

  public getHudSnapshot(): BattleHudSnapshot {
    return {
      stageName: this.state.stageName,
      sectorId: this.state.sectorId,
      isEndless: this.state.isEndless,
      elapsedSec: this.state.elapsedSec,
      speedMultiplier: this.state.speedMultiplier,
      paused: this.state.paused,
      status: this.state.status,
      energy: this.state.energy,
      maxEnergy: this.state.maxEnergy,
      energyRegen: this.state.energyRegen,
      reactorLevel: this.state.reactorLevel,
      reactorUpgradeCost: this.state.reactorUpgradeCost,
      selectedLane: this.state.selectedLane,
      playerHp: Math.max(0, Math.round(this.state.playerBase.hp)),
      playerMaxHp: this.state.playerBase.maxHp,
      playerShield: Math.max(0, Math.round(this.state.playerBase.shield)),
      playerMaxShield: this.state.playerBase.maxShield,
      enemyHp: Math.max(0, Math.round(this.state.enemyBase.hp)),
      enemyMaxHp: this.state.enemyBase.maxHp,
      shipCooldowns: { ...this.state.shipCooldowns },
      shipMaxCooldowns: { ...this.state.shipMaxCooldowns },
      superWeaponCooldowns: { ...this.state.superWeaponCooldowns },
      superWeaponMaxCooldowns: { ...this.state.superWeaponMaxCooldowns },
      overdriveActiveTimer: this.state.overdriveActiveTimer,
      waveIndex: this.state.waveIndex,
      totalWaves: this.state.totalWaves,
      bossActive: this.state.bossActive,
      bossName: this.state.bossName,
      bossHpRatio: this.state.bossHpRatio,
      outcome: this.state.outcome,
    };
  }

  private resolveDeployLane(laneOverride?: LaneIndex): LaneIndex {
    if (laneOverride !== undefined) return laneOverride;
    if (this.state.selectedLane !== 'auto') return this.state.selectedLane;

    // Pick lane with closest unopposed enemy threat
    let bestThreatLane: LaneIndex | null = null;
    let closestThreatX = Infinity;

    for (let l = 0; l < 3; l += 1) {
      const lane = l as LaneIndex;
      let minEnemyX = Infinity;
      let hasPlayerDefender = false;
      let minPlayerX = Infinity;

      for (const u of this.state.units) {
        if (u.hp <= 0 || u.lane !== lane) continue;
        if (u.team === 'enemy') {
          if (u.x < minEnemyX) minEnemyX = u.x;
        } else if (!u.isMiniDrone) {
          hasPlayerDefender = true;
          if (u.x < minPlayerX) minPlayerX = u.x;
        }
      }

      const unopposed =
        minEnemyX < Infinity && (!hasPlayerDefender || minEnemyX < minPlayerX - 40);
      if (unopposed && minEnemyX < closestThreatX) {
        closestThreatX = minEnemyX;
        bestThreatLane = lane;
      }
    }

    if (bestThreatLane !== null) {
      return bestThreatLane;
    }

    const chosen = this.state.nextAutoLane;
    this.state.nextAutoLane = ((this.state.nextAutoLane + 1) % 3) as LaneIndex;
    return chosen;
  }

  private pickOrbitalBeamLane(): LaneIndex {
    if (this.state.selectedLane !== 'auto') {
      return this.state.selectedLane;
    }
    const laneTotals = [0, 0, 0];
    for (const u of this.state.units) {
      if (u.team === 'enemy' && u.hp > 0) {
        laneTotals[u.lane] += u.hp + u.shield;
      }
    }
    let bestLane: LaneIndex = 1;
    let bestScore = -1;
    for (let l = 0; l < 3; l += 1) {
      if (laneTotals[l] > bestScore) {
        bestScore = laneTotals[l];
        bestLane = l as LaneIndex;
      }
    }
    return bestLane;
  }

  private getInitialSpecialTimer(abilities: ShipAbilityTag[]): number {
    if (abilities.includes('overclock_aura')) return 0.7;
    if (abilities.includes('barrier_aura')) return 1.1;
    if (abilities.includes('shield_pulse')) return 1.5;
    if (abilities.includes('mini_drones')) return 1.8;
    return 2.5;
  }

  private stepEffectsOnly(dt: number): void {
    this.state.screenShake = Math.max(0, this.state.screenShake - dt * 24);
    for (let i = this.state.effects.length - 1; i >= 0; i -= 1) {
      const fx = this.state.effects[i];
      fx.life -= dt;
      if (fx.life <= 0) {
        this.state.effects.splice(i, 1);
      }
    }
  }

  private stepSimulation(dt: number): void {
    this.state.elapsedSec += dt;
    this.state.screenShake = Math.max(0, this.state.screenShake - dt * 26);

    // Energy & Cooldowns
    this.state.energy = Math.min(
      this.state.maxEnergy,
      this.state.energy + this.state.energyRegen * dt,
    );

    for (const classId of SHIP_CLASS_ORDER) {
      if (this.state.shipCooldowns[classId] > 0) {
        this.state.shipCooldowns[classId] = Math.max(
          0,
          this.state.shipCooldowns[classId] - dt,
        );
      }
    }

    for (const id of SUPER_WEAPON_ORDER) {
      if (this.state.superWeaponCooldowns[id] > 0) {
        this.state.superWeaponCooldowns[id] = Math.max(
          0,
          this.state.superWeaponCooldowns[id] - dt,
        );
      }
    }

    if (this.adminInfiniteEnergy) {
      this.state.energy = this.state.maxEnergy;
    }

    if (this.adminZeroCooldown) {
      for (const classId of SHIP_CLASS_ORDER) {
        this.state.shipCooldowns[classId] = 0;
      }
      for (const id of SUPER_WEAPON_ORDER) {
        this.state.superWeaponCooldowns[id] = 0;
      }
    }

    if (this.state.overdriveActiveTimer > 0) {
      this.state.overdriveActiveTimer = Math.max(
        0,
        this.state.overdriveActiveTimer - dt,
      );
    }

    if (this.state.playerBase.hitFlashTimer > 0) {
      this.state.playerBase.hitFlashTimer = Math.max(
        0,
        this.state.playerBase.hitFlashTimer - dt,
      );
    }
    if (this.state.enemyBase.hitFlashTimer > 0) {
      this.state.enemyBase.hitFlashTimer = Math.max(
        0,
        this.state.enemyBase.hitFlashTimer - dt,
      );
    }

    // Wave Spawner
    this.stepSpawns(dt);

    // Mothership Auto-Turrets
    this.stepMothershipTurret(this.state.playerBase, dt);
    this.stepMothershipTurret(this.state.enemyBase, dt);

    // Units Update (iterate over snapshot index so newly spawned drones step cleanly next frame)
    const unitCount = this.state.units.length;
    for (let i = 0; i < unitCount; i += 1) {
      const unit = this.state.units[i];
      if (unit.hp <= 0) continue;
      this.stepUnit(unit, dt);
    }

    // Projectiles
    this.stepProjectiles(dt);

    // Cleanup dead units & expired effects
    this.cleanupDeadUnits();
    for (let i = this.state.effects.length - 1; i >= 0; i -= 1) {
      const fx = this.state.effects[i];
      fx.life -= dt;
      if (fx.life <= 0) {
        this.state.effects.splice(i, 1);
      }
    }

    // Update Boss Status
    this.updateBossStatus();

    // Check Victory / Defeat
    this.checkBattleEnd();
  }

  private stepSpawns(dt: number): void {
    if (this.state.isEndless) {
      if (this.state.elapsedSec >= this.nextEndlessWaveAt) {
        this.spawnEndlessWave();
      }
    } else if (this.stage) {
      while (
        this.nextSpawnCursor < this.scheduledSpawns.length &&
        this.state.elapsedSec >= this.scheduledSpawns[this.nextSpawnCursor].spawnAtSec
      ) {
        const s = this.scheduledSpawns[this.nextSpawnCursor];
        this.nextSpawnCursor += 1;
        this.state.waveIndex = Math.max(this.state.waveIndex, s.waveIdx);
        const lane = s.lane === 'random' ? pickRandomLane() : s.lane;
        const hpScale = 0.65 + this.stage.difficultyScale * 0.35;
        const dmgScale = 0.72 + this.stage.difficultyScale * 0.28;
        this.spawnEnemy(s.enemyId, lane, hpScale, dmgScale);
      }

      // Ongoing light reinforcements if battle lasts past final scripted wave
      if (
        this.nextSpawnCursor >= this.scheduledSpawns.length &&
        this.state.elapsedSec >= this.nextReinforcementAt
      ) {
        this.nextReinforcementAt = this.state.elapsedSec + 10.5;
        const candidates = this.stage.waves.filter((w) => !ENEMY_SPECS[w.enemyId].isBoss);
        if (candidates.length > 0) {
          const pick = candidates[Math.floor(Math.random() * candidates.length)];
          const lane = pick.lane === 'random' ? pickRandomLane() : pick.lane;
          const hpScale = 0.65 + this.stage.difficultyScale * 0.35;
          const dmgScale = 0.72 + this.stage.difficultyScale * 0.28;
          this.spawnEnemy(pick.enemyId, lane, hpScale, dmgScale);
          if (Math.random() < 0.6) {
            this.spawnEnemy(pick.enemyId, pickRandomLane(), hpScale, dmgScale);
          }
        }
      }
    }

    // Boss periodic escort spawns
    for (const unit of this.state.units) {
      if (unit.team !== 'enemy' || !unit.isBoss || unit.hp <= 0) continue;
      const timer = (this.bossEscortTimers.get(unit.uid) ?? 12) - dt;
      if (timer <= 0) {
        this.bossEscortTimers.set(unit.uid, 16);
        const escortId: EnemyArchetypeId =
          unit.enemyId === 'boss_iron_hulk'
            ? 'pirate_skiff'
            : unit.enemyId === 'boss_brood_queen'
              ? 'swarm_mite'
              : 'imp_striker';
        const lanes: LaneIndex[] = [
          ((unit.lane + 1) % 3) as LaneIndex,
          ((unit.lane + 2) % 3) as LaneIndex,
        ];
        const scale = this.stage ? this.stage.difficultyScale : 1 + this.state.waveIndex * 0.14;
        const hpScale = 0.65 + scale * 0.35;
        const dmgScale = 0.72 + scale * 0.28;
        for (const l of lanes) {
          this.spawnEnemy(escortId, l, hpScale, dmgScale);
        }
      } else {
        this.bossEscortTimers.set(unit.uid, timer);
      }
    }
  }

  private spawnEndlessWave(): void {
    this.state.waveIndex += 1;
    const wave = this.state.waveIndex;
    const hpScale = 0.85 + wave * 0.17;
    const dmgScale = 0.85 + wave * 0.11;

    // Escalate enemy turret slightly in endless
    this.state.enemyBase.turretDps = Math.round(40 + wave * 4.5);

    const factionIdx = Math.floor((wave - 1) / 3) % 3;
    const piratePool: EnemyArchetypeId[] = [
      'pirate_skiff',
      'pirate_brawler',
      'pirate_bomber',
      'pirate_scrap_tank',
    ];
    const swarmPool: EnemyArchetypeId[] = [
      'swarm_mite',
      'swarm_spitter',
      'swarm_brood_pod',
      'swarm_ravager',
    ];
    const impPool: EnemyArchetypeId[] = [
      'imp_striker',
      'imp_phalanx',
      'imp_rail_cruiser',
      'imp_obelisk',
    ];

    const pool =
      wave >= 10
        ? [...piratePool, ...swarmPool, ...impPool]
        : factionIdx === 0
          ? piratePool
          : factionIdx === 1
            ? swarmPool
            : impPool;

    const count = Math.min(10, 2 + Math.floor(wave * 0.85));
    for (let i = 0; i < count; i += 1) {
      const maxIdx = Math.min(pool.length, 2 + Math.floor(wave / 2));
      const enemyId = pool[Math.floor(Math.random() * maxIdx)];
      const lane = (i % 3) as LaneIndex;
      this.spawnEnemy(enemyId, lane, hpScale, dmgScale, i * 16);
    }

    if (wave % 5 === 0) {
      const bossList: EnemyArchetypeId[] = [
        'boss_iron_hulk',
        'boss_brood_queen',
        'boss_solar_dreadnought',
      ];
      const bossId = bossList[Math.floor(wave / 5 - 1) % bossList.length];
      this.spawnEnemy(bossId, 1, hpScale * 0.9, dmgScale * 0.9, 24);
      this.spawnEffect({
        kind: 'floating_text',
        x: 640,
        y: 80,
        color: '#f59e0b',
        text: `WAVE ${wave} — BOSS INCOMING!`,
        life: 1.8,
        maxLife: 1.8,
      });
    } else {
      this.spawnEffect({
        kind: 'floating_text',
        x: 640,
        y: 80,
        color: '#22d3ee',
        text: `ENDLESS WAVE ${wave}`,
        life: 1.3,
        maxLife: 1.3,
      });
    }

    this.nextEndlessWaveAt = this.state.elapsedSec + Math.max(10, 15.5 - wave * 0.25);
  }

  private spawnEnemy(
    enemyId: EnemyArchetypeId,
    lane: LaneIndex,
    hpScale: number,
    dmgScale: number,
    extraOffsetX = 0,
  ): BattleUnit {
    const spec = ENEMY_SPECS[enemyId];
    const hp = Math.max(12, Math.round(spec.hp * hpScale));
    const shield = Math.round(spec.shield * hpScale);
    const damage = Math.max(4, Math.round(spec.damage * dmgScale));
    const yJitter = spec.isBoss ? 0 : ((this.nextUid % 3) - 1) * 4;

    const unit: BattleUnit = {
      uid: this.nextUid++,
      team: 'enemy',
      lane,
      x: ENEMY_BASE_X - 54 + extraOffsetX,
      y: this.state.laneYs[lane] + yJitter,
      vx: -spec.speed,
      radius: spec.radius,
      enemyId,
      isBoss: Boolean(spec.isBoss),
      hp,
      maxHp: hp,
      shield,
      maxShield: shield,
      damage,
      attackRate: spec.attackRate,
      attackCooldown: 0.2,
      range: spec.range,
      speed: spec.speed,
      critChance: spec.abilities.includes('crit_burst') ? 0.2 : 0.05,
      splashRadius: spec.splashRadius,
      abilities: [...spec.abilities],
      bountyEnergy: spec.bountyEnergy,
      slowTimer: 0,
      overclockTimer: 0,
      barrierTimer: 0,
      empStunTimer: 0,
      hitFlashTimer: 0,
      recoilOffset: 0,
      specialTimer: this.getInitialSpecialTimer(spec.abilities),
      accentColor: spec.accentColor,
      projectileColor: spec.accentColor,
    };

    if (unit.isBoss) {
      this.bossEscortTimers.set(unit.uid, 12);
    }

    this.state.units.push(unit);
    return unit;
  }

  private stepMothershipTurret(base: MothershipState, dt: number): void {
    if (base.turretDps <= 0) return;
    base.turretCooldown = Math.max(0, base.turretCooldown - dt);

    const isPlayer = base.team === 'player';
    const originX = isPlayer ? base.x + 14 : base.x - 16;
    const originY = 270;

    let nearest: BattleUnit | null = null;
    let nearestDist = TURRET_RANGE;

    for (const u of this.state.units) {
      if (u.hp <= 0 || u.team === base.team) continue;
      const d = Math.hypot(u.x - originX, u.y - originY);
      if (d <= nearestDist) {
        nearestDist = d;
        nearest = u;
      }
    }

    const restAngle = isPlayer ? 0 : Math.PI;
    const desiredAngle = nearest
      ? Math.atan2(nearest.y - originY, nearest.x - originX)
      : restAngle;

    // Shortest-angle smooth interpolation
    let delta = desiredAngle - base.turretAngle;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    base.turretAngle += delta * Math.min(1, dt * 10);

    if (nearest && base.turretCooldown <= 0) {
      base.turretCooldown = TURRET_INTERVAL;
      const dmg = Math.max(5, Math.round(base.turretDps * TURRET_INTERVAL));
      const speed = 640;
      const dx = nearest.x - originX;
      const dy = nearest.y - originY;
      const dist = Math.hypot(dx, dy) || 1;
      const muzzleX = originX + (dx / dist) * 26;
      const muzzleY = originY + (dy / dist) * 26;

      this.spawnProjectile(
        {
          team: base.team,
          lane: nearest.lane,
          kind: 'turret',
          x: muzzleX,
          y: muzzleY,
          vx: (dx / dist) * speed,
          vy: (dy / dist) * speed,
          targetX: nearest.x,
          targetY: nearest.y,
          damage: dmg,
          isCrit: false,
          splashRadius: 0,
          pierceRemaining: 1,
          hitUnitIds: [],
          applyCryo: false,
          applyKnockback: 0,
          color: isPlayer ? '#38bdf8' : '#fb7185',
          life: 1.2,
          maxLife: 1.2,
        },
        {
          sourceUnitId: -1,
          isSiege: false,
          hasChainAbility: false,
          hasGravityRam: false,
          hasCritBurst: false,
        },
      );
      sfx.playLaser();
    }
  }

  private stepUnit(unit: BattleUnit, dt: number): void {
    if (unit.hitFlashTimer > 0) unit.hitFlashTimer = Math.max(0, unit.hitFlashTimer - dt);
    if (unit.recoilOffset > 0) unit.recoilOffset = Math.max(0, unit.recoilOffset - dt * 38);
    if (unit.slowTimer > 0) unit.slowTimer = Math.max(0, unit.slowTimer - dt);
    if (unit.overclockTimer > 0) unit.overclockTimer = Math.max(0, unit.overclockTimer - dt);
    if (unit.barrierTimer > 0) unit.barrierTimer = Math.max(0, unit.barrierTimer - dt);

    if (unit.empStunTimer > 0) {
      unit.empStunTimer = Math.max(0, unit.empStunTimer - dt);
      unit.vx = 0;
      return;
    }

    const isPlayer = unit.team === 'player';
    const dir = isPlayer ? 1 : -1;

    // Effective modifiers
    const hasGlobalOverdrive = isPlayer && this.state.overdriveActiveTimer > 0;
    const overclockMult = unit.overclockTimer > 0 || hasGlobalOverdrive ? 1.38 : 1;
    const slowFactor =
      unit.slowTimer > 0
        ? isPlayer
          ? 0.34
          : Math.min(0.65, 0.35 + this.bonuses.cryoSlowPct)
        : 0;
    const speedMult = overclockMult * (1 - slowFactor);
    const rateMult = overclockMult * (1 - slowFactor * 0.75);

    // Periodic special abilities (auras, shield pulses, mini drones)
    this.stepUnitSpecials(unit, dt);

    unit.attackCooldown = Math.max(0, unit.attackCooldown - dt * rateMult);

    // Find targets in lane
    const enemyTarget = this.findNearestEnemyInLane(unit);
    const opposingBase = isPlayer ? this.state.enemyBase : this.state.playerBase;
    const baseHitX = isPlayer ? opposingBase.x - 46 : opposingBase.x + 46;
    const distToBase = (baseHitX - unit.x) * dir;
    const enemyInRange =
      enemyTarget !== null && (enemyTarget.x - unit.x) * dir <= unit.range + enemyTarget.radius;
    const baseInRange = distToBase <= unit.range;

    // Check repair_beam ally target
    const isMedic = unit.abilities.includes('repair_beam');
    const healTarget = isMedic ? this.findDamagedAlly(unit) : null;
    const shouldHoldForHeal =
      healTarget !== null &&
      ((enemyTarget !== null && (enemyTarget.x - unit.x) * dir <= unit.range + 150) ||
        distToBase <= unit.range + 140 ||
        (healTarget.x - unit.x) * dir > -20);

    const hasCombatTarget = enemyInRange || baseInRange || shouldHoldForHeal;

    if (hasCombatTarget) {
      unit.vx = 0;
      if (unit.attackCooldown <= 0) {
        unit.attackCooldown = 1 / Math.max(0.2, unit.attackRate);
        if (healTarget) {
          this.performHealBeam(unit, healTarget);
        } else if (enemyInRange && enemyTarget) {
          this.performAttack(unit, enemyTarget.x, enemyTarget.y, enemyTarget);
        } else if (baseInRange) {
          this.performAttack(unit, baseHitX, unit.y, null);
        }
      }
    } else {
      const moveSpeed = unit.speed * speedMult;
      unit.vx = dir * moveSpeed;
      unit.x += unit.vx * dt;
      unit.x = clamp(unit.x, PLAYER_BASE_X + 46, ENEMY_BASE_X - 46);
    }
  }

  private stepUnitSpecials(unit: BattleUnit, dt: number): void {
    const hasPulse = unit.abilities.includes('shield_pulse');
    const hasBarrier = unit.abilities.includes('barrier_aura');
    const hasOverclock = unit.abilities.includes('overclock_aura');
    const hasDrones = unit.abilities.includes('mini_drones');

    if (!hasPulse && !hasBarrier && !hasOverclock && !hasDrones) return;

    unit.specialTimer -= dt;
    if (unit.specialTimer > 0) return;

    let nextDelay = 5.0;

    if (hasPulse) {
      nextDelay = Math.min(nextDelay, 5.0);
      const restoreAmt = Math.max(24, Math.round(unit.maxShield * 0.2));
      for (const ally of this.state.units) {
        if (ally.team !== unit.team || ally.hp <= 0) continue;
        if (Math.hypot(ally.x - unit.x, ally.y - unit.y) <= 170) {
          const cap = Math.max(ally.maxShield, 30);
          ally.shield = Math.min(cap, ally.shield + restoreAmt);
        }
      }
      // Small defensive pushback on close foes
      const dir = unit.team === 'player' ? 1 : -1;
      for (const foe of this.state.units) {
        if (foe.team === unit.team || foe.hp <= 0) continue;
        if (Math.hypot(foe.x - unit.x, foe.y - unit.y) <= 100) {
          const push = foe.isBoss ? 8 : 22;
          foe.x = clamp(foe.x + dir * push, PLAYER_BASE_X + 52, ENEMY_BASE_X - 52);
        }
      }
      this.spawnEffect({
        kind: 'shield_pulse',
        x: unit.x,
        y: unit.y,
        radius: 120,
        color: unit.accentColor || '#38bdf8',
        life: 0.45,
        maxLife: 0.45,
      });
      sfx.playShield();
    }

    if (hasBarrier) {
      nextDelay = Math.min(nextDelay, 4.4);
      for (const ally of this.state.units) {
        if (ally.team !== unit.team || ally.hp <= 0) continue;
        if (Math.hypot(ally.x - unit.x, ally.y - unit.y) <= 175) {
          ally.barrierTimer = Math.max(ally.barrierTimer, 3.6);
          const cap = Math.max(ally.maxShield, 45);
          const bonusShield = Math.max(18, Math.round(cap * 0.15));
          ally.shield = Math.min(cap, ally.shield + bonusShield);
        }
      }
      this.spawnEffect({
        kind: 'shield_pulse',
        x: unit.x,
        y: unit.y,
        radius: 135,
        color: '#2dd4bf',
        life: 0.45,
        maxLife: 0.45,
      });
    }

    if (hasOverclock) {
      nextDelay = Math.min(nextDelay, 3.6);
      for (const ally of this.state.units) {
        if (ally.team !== unit.team || ally.hp <= 0) continue;
        if (Math.hypot(ally.x - unit.x, ally.y - unit.y) <= 185) {
          ally.overclockTimer = Math.max(ally.overclockTimer, 3.2);
        }
      }
      this.spawnEffect({
        kind: 'shield_pulse',
        x: unit.x,
        y: unit.y,
        radius: 140,
        color: '#facc15',
        life: 0.42,
        maxLife: 0.42,
      });
    }

    if (hasDrones) {
      nextDelay = Math.min(nextDelay, 5.6);
      const activeDrones = this.state.units.filter(
        (u) => u.team === unit.team && u.isMiniDrone && u.hp > 0,
      ).length;
      if (activeDrones < MAX_MINI_DRONES_PER_TEAM) {
        const spawnCount = activeDrones + 2 <= MAX_MINI_DRONES_PER_TEAM ? 2 : 1;
        const dir = unit.team === 'player' ? 1 : -1;
        for (let d = 0; d < spawnCount; d += 1) {
          const offsetY = d === 0 ? -12 : 12;
          this.state.units.push({
            uid: this.nextUid++,
            team: unit.team,
            lane: unit.lane,
            x: clamp(unit.x + dir * 16, PLAYER_BASE_X + 48, ENEMY_BASE_X - 48),
            y: this.state.laneYs[unit.lane] + offsetY,
            vx: dir * 145,
            radius: 8,
            shipClassId: unit.shipClassId,
            tier: unit.tier,
            branch: unit.branch,
            enemyId: unit.enemyId,
            isMiniDrone: true,
            hp: Math.max(22, Math.round(unit.maxHp * 0.22)),
            maxHp: Math.max(22, Math.round(unit.maxHp * 0.22)),
            shield: 0,
            maxShield: 0,
            damage: Math.max(5, Math.round(unit.damage * 0.28)),
            attackRate: 1.85,
            attackCooldown: 0.2,
            range: 135,
            speed: 145,
            critChance: 0.08,
            splashRadius: 0,
            abilities: [],
            bountyEnergy: 2,
            slowTimer: 0,
            overclockTimer: 0,
            barrierTimer: 0,
            empStunTimer: 0,
            hitFlashTimer: 0,
            recoilOffset: 0,
            specialTimer: 99,
            accentColor: unit.accentColor,
            projectileColor: unit.projectileColor,
          });
        }
      }
    }

    unit.specialTimer = nextDelay;
  }

  private findNearestEnemyInLane(unit: BattleUnit): BattleUnit | null {
    const dir = unit.team === 'player' ? 1 : -1;
    let best: BattleUnit | null = null;
    let bestDist = Infinity;

    for (const other of this.state.units) {
      if (other.hp <= 0 || other.team === unit.team || other.lane !== unit.lane) continue;
      const forwardDist = (other.x - unit.x) * dir;
      if (forwardDist >= -other.radius && forwardDist < bestDist) {
        bestDist = forwardDist;
        best = other;
      }
    }
    return best;
  }

  private findDamagedAlly(unit: BattleUnit): BattleUnit | null {
    let best: BattleUnit | null = null;
    let lowestRatio = 0.99;
    const maxDist = unit.range + 45;

    for (const ally of this.state.units) {
      if (ally.team !== unit.team || ally.hp <= 0 || ally.uid === unit.uid) continue;
      if (ally.hp >= ally.maxHp) continue;
      const dist = Math.hypot(ally.x - unit.x, ally.y - unit.y);
      if (dist <= maxDist) {
        const ratio = ally.hp / ally.maxHp;
        if (ratio < lowestRatio) {
          lowestRatio = ratio;
          best = ally;
        }
      }
    }
    return best;
  }

  private performHealBeam(healer: BattleUnit, target: BattleUnit): void {
    const healAmount = Math.max(8, Math.round(healer.damage * 1.25));
    target.hp = Math.min(target.maxHp, target.hp + healAmount);
    healer.recoilOffset = 4;

    this.spawnEffect({
      kind: 'heal_beam',
      x: healer.x,
      y: healer.y,
      x2: target.x,
      y2: target.y,
      color: '#34d399',
      life: 0.28,
      maxLife: 0.28,
    });
    this.spawnEffect({
      kind: 'floating_text',
      x: target.x,
      y: target.y - target.radius - 10,
      color: '#34d399',
      text: `+${healAmount}`,
      life: 0.65,
      maxLife: 0.65,
    });
    sfx.playShield();
  }

  private performAttack(
    unit: BattleUnit,
    targetX: number,
    targetY: number,
    targetUnit: BattleUnit | null,
  ): void {
    const isPlayer = unit.team === 'player';
    const dir = isPlayer ? 1 : -1;
    unit.recoilOffset = unit.isMiniDrone ? 3 : 6;

    const hasCritBurst = unit.abilities.includes('crit_burst');
    const hasPierce = unit.abilities.includes('pierce_laser');
    const hasSiege = unit.abilities.includes('siege_beam');
    const hasRapid = unit.abilities.includes('rapid_vulcan');
    const hasSplash = unit.abilities.includes('splash_cluster') || unit.splashRadius > 0;
    const hasCryo = unit.abilities.includes('cryo_slow');
    const hasGravity = unit.abilities.includes('gravity_ram');
    const hasChain = unit.abilities.includes('chain_lightning');

    const effectiveCritChance = hasCritBurst
      ? Math.min(0.85, unit.critChance + 0.08)
      : unit.critChance;
    const isCrit = Math.random() < effectiveCritChance;
    const critMult = isCrit ? (hasCritBurst ? 2.0 : 1.6) : 1.0;

    let baseDamage = unit.damage;
    if (unit.abilities.includes('repair_beam')) {
      baseDamage = Math.round(unit.damage * 0.75);
    }

    const kind = this.resolveProjectileKind(unit);
    const speed =
      kind === 'laser'
        ? 760
        : kind === 'bolt'
          ? 560
          : kind === 'drone_shot'
            ? 520
            : kind === 'plasma'
              ? 470
              : kind === 'cryo'
                ? 460
                : 390;

    const pierceCount = hasPierce ? 3 : hasSiege ? 2 : 1;
    const splashRadius = hasSplash
      ? Math.max(46, unit.splashRadius)
      : 0;
    const knockback = hasGravity ? 26 : 0;

    const meta: ProjectileMeta = {
      sourceUnitId: unit.uid,
      isSiege: hasSiege,
      hasChainAbility: hasChain,
      hasGravityRam: hasGravity,
      hasCritBurst: hasCritBurst,
    };

    if (hasRapid) {
      const boltDmg = Math.max(3, Math.round(baseDamage * 0.62 * critMult));
      for (let b = 0; b < 2; b += 1) {
        const yOff = b === 0 ? -5 : 5;
        const xOff = b === 0 ? 4 : -4;
        this.spawnProjectile(
          {
            team: unit.team,
            lane: unit.lane,
            kind: 'bolt',
            x: unit.x + dir * (unit.radius + 4) + xOff,
            y: unit.y + yOff,
            vx: dir * speed,
            vy: 0,
            targetX,
            targetY: targetY + yOff,
            damage: boltDmg,
            isCrit: b === 0 && isCrit,
            splashRadius,
            pierceRemaining: 1,
            hitUnitIds: [],
            applyCryo: hasCryo || (isPlayer && this.bonuses.cryoSlowPct > 0),
            applyKnockback: knockback,
            color: unit.projectileColor,
            life: 1.5,
            maxLife: 1.5,
          },
          meta,
        );
      }
      sfx.playLaser();
      return;
    }

    const finalDamage = Math.max(3, Math.round(baseDamage * critMult));

    if (hasSiege) {
      const endX = targetUnit ? targetUnit.x : targetX;
      this.spawnEffect({
        kind: 'beam',
        x: unit.x + dir * unit.radius,
        y: unit.y,
        x2: endX,
        y2: unit.y,
        color: unit.projectileColor,
        life: 0.22,
        maxLife: 0.22,
      });
    }

    this.spawnProjectile(
      {
        team: unit.team,
        lane: unit.lane,
        kind,
        x: unit.x + dir * (unit.radius + 4),
        y: unit.y,
        vx: dir * speed,
        vy: 0,
        targetX,
        targetY,
        damage: finalDamage,
        isCrit,
        splashRadius,
        pierceRemaining: pierceCount,
        hitUnitIds: [],
        applyCryo: hasCryo || (isPlayer && this.bonuses.cryoSlowPct > 0),
        applyKnockback: knockback,
        color: unit.projectileColor,
        life: 1.8,
        maxLife: 1.8,
      },
      meta,
    );

    if (kind === 'missile') sfx.playMissile();
    else if (kind === 'plasma') sfx.playPlasma();
    else sfx.playLaser();
  }

  private resolveProjectileKind(unit: BattleUnit): BattleProjectile['kind'] {
    if (unit.isMiniDrone) return 'drone_shot';
    if (unit.abilities.includes('cryo_slow')) return 'cryo';
    if (unit.abilities.includes('splash_cluster') || unit.shipClassId === 'frigate') {
      return 'missile';
    }
    if (
      unit.abilities.includes('pierce_laser') ||
      unit.abilities.includes('siege_beam')
    ) {
      return 'laser';
    }
    if (
      unit.abilities.includes('rapid_vulcan') ||
      unit.shipClassId === 'scout' ||
      unit.shipClassId === 'support'
    ) {
      return 'bolt';
    }
    if (
      unit.shipClassId === 'fighter' ||
      unit.shipClassId === 'corvette' ||
      unit.shipClassId === 'gunship' ||
      unit.enemyId === 'swarm_spitter' ||
      unit.enemyId === 'imp_obelisk' ||
      unit.isBoss
    ) {
      return 'plasma';
    }
    return 'bolt';
  }

  private spawnProjectile(
    proj: Omit<BattleProjectile, 'id'>,
    meta: ProjectileMeta,
  ): void {
    const id = this.nextUid++;
    this.state.projectiles.push({ id, ...proj });
    this.projectileMeta.set(id, meta);
  }

  private spawnEffect(effect: Omit<BattleEffect, 'id'>): void {
    this.state.effects.push({
      id: this.nextUid++,
      ...effect,
    });
  }

  private stepProjectiles(dt: number): void {
    for (let i = this.state.projectiles.length - 1; i >= 0; i -= 1) {
      const p = this.state.projectiles[i];
      const prevX = p.x;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;

      const meta = this.projectileMeta.get(p.id);
      let remove = p.life <= 0 || p.x < 40 || p.x > ARENA_WIDTH - 40;

      // Unit collisions
      const isTurret = p.kind === 'turret';
      const minX = Math.min(prevX, p.x);
      const maxX = Math.max(prevX, p.x);

      for (const u of this.state.units) {
        if (u.hp <= 0 || u.team === p.team) continue;
        if (p.hitUnitIds.includes(u.uid)) continue;

        let hit = false;
        if (isTurret) {
          hit = Math.hypot(u.x - p.x, u.y - p.y) <= u.radius + 13;
        } else if (u.lane === p.lane) {
          hit = maxX >= u.x - u.radius - 6 && minX <= u.x + u.radius + 6;
        }

        if (hit) {
          p.hitUnitIds.push(u.uid);
          this.resolveProjectileImpact(p, u, meta);
          p.pierceRemaining -= 1;
          if (p.pierceRemaining <= 0) {
            remove = true;
            break;
          }
        }
      }

      // Mothership collision (only non-turret lane projectiles)
      if (!remove && !isTurret && !p.hitUnitIds.includes(-1)) {
        const hitEnemyBase = p.team === 'player' && p.x >= ENEMY_BASE_X - 44;
        const hitPlayerBase = p.team === 'enemy' && p.x <= PLAYER_BASE_X + 44;
        if (hitEnemyBase || hitPlayerBase) {
          p.hitUnitIds.push(-1);
          const targetBase = hitEnemyBase
            ? this.state.enemyBase
            : this.state.playerBase;
          const siegeMult = meta?.isSiege ? 0.8 : 0.44;
          const bossWardMult =
            hitEnemyBase && this.stage?.isBossStage && !this.bossDefeated
              ? 0.25
              : 1;
          const baseDmg = Math.max(
            2,
            Math.round(p.damage * siegeMult * bossWardMult),
          );
          this.applyDamageToBase(targetBase, baseDmg);
          this.applyVampiric(meta, baseDmg);
          this.spawnEffect({
            kind: 'hit_spark',
            x: hitEnemyBase ? ENEMY_BASE_X - 40 : PLAYER_BASE_X + 40,
            y: p.y,
            radius: meta?.isSiege ? 22 : 14,
            color: p.color,
            life: 0.22,
            maxLife: 0.22,
          });
          sfx.playHit();
          remove = true;
        }
      }

      if (remove) {
        this.projectileMeta.delete(p.id);
        this.state.projectiles.splice(i, 1);
      }
    }
  }

  private resolveProjectileImpact(
    p: BattleProjectile,
    target: BattleUnit,
    meta?: ProjectileMeta,
  ): void {
    let dmg = p.damage;

    // Gravity ram bonus vs heavy frontline / tanks
    if (meta?.hasGravityRam) {
      const isHeavy =
        target.maxHp >= 240 ||
        target.abilities.includes('shield_pulse') ||
        target.abilities.includes('barrier_aura') ||
        target.abilities.includes('gravity_ram');
      if (isHeavy) {
        dmg = Math.round(dmg * 1.35);
      }
    }

    this.applyDamageToUnit(target, dmg, meta, p.isCrit);

    // Knockback (Gravity Ram)
    if (p.applyKnockback > 0) {
      const dir = p.team === 'player' ? 1 : -1;
      const push = target.isBoss ? p.applyKnockback * 0.35 : p.applyKnockback;
      target.x = clamp(
        target.x + dir * push,
        PLAYER_BASE_X + 50,
        ENEMY_BASE_X - 50,
      );
      this.spawnEffect({
        kind: 'hit_spark',
        x: target.x,
        y: target.y,
        radius: 16,
        color: '#c084fc',
        life: 0.22,
        maxLife: 0.22,
      });
    }

    // Cryo slow
    if (p.applyCryo) {
      target.slowTimer = Math.max(target.slowTimer, 2.7);
      this.spawnEffect({
        kind: 'cryo_ring',
        x: target.x,
        y: target.y,
        radius: 38,
        color: '#67e8f9',
        life: 0.32,
        maxLife: 0.32,
      });
    }

    // Splash Cluster AoE
    if (p.splashRadius > 0) {
      const splashDmg = Math.max(4, Math.round(dmg * 0.65));
      for (const other of this.state.units) {
        if (other.hp <= 0 || other.team === p.team || other.uid === target.uid) continue;
        if (Math.hypot(other.x - target.x, other.y - target.y) <= p.splashRadius) {
          this.applyDamageToUnit(other, splashDmg, meta, false);
          if (p.applyCryo) {
            other.slowTimer = Math.max(other.slowTimer, 2.2);
          }
        }
      }
      this.spawnEffect({
        kind: 'explosion',
        x: target.x,
        y: target.y,
        radius: Math.max(28, p.splashRadius * 0.72),
        color: p.applyCryo ? '#67e8f9' : '#f97316',
        life: 0.34,
        maxLife: 0.34,
      });
      this.spawnEffect({
        kind: 'hit_spark',
        x: target.x + (Math.random() - 0.5) * 26,
        y: target.y + (Math.random() - 0.5) * 20,
        radius: 14,
        color: p.color,
        life: 0.25,
        maxLife: 0.25,
      });
      sfx.playExplosion(false);
    } else {
      this.spawnEffect({
        kind: 'hit_spark',
        x: target.x,
        y: target.y,
        radius: p.isCrit ? 18 : 11,
        color: p.isCrit ? '#fde047' : p.color,
        life: 0.18,
        maxLife: 0.18,
      });
      sfx.playHit();
    }

    // Chain Lightning (from ship ability or Fleet Module bonus)
    const shouldChain =
      Boolean(meta?.hasChainAbility) ||
      (p.team === 'player' &&
        this.bonuses.chainLightningChance > 0 &&
        Math.random() < this.bonuses.chainLightningChance);

    if (shouldChain) {
      this.triggerChainLightning(
        p.team,
        target,
        Math.max(5, Math.round(dmg * (meta?.hasChainAbility ? 0.58 : 0.45))),
        meta,
      );
    }
  }

  private triggerChainLightning(
    team: 'player' | 'enemy',
    origin: BattleUnit,
    chainDmg: number,
    meta?: ProjectileMeta,
  ): void {
    const visited = new Set<number>([origin.uid]);
    let prev = origin;
    const maxJumps = meta?.hasChainAbility ? 3 : 2;

    for (let j = 0; j < maxJumps; j += 1) {
      let nextTarget: BattleUnit | null = null;
      let bestDist = 175;

      for (const candidate of this.state.units) {
        if (
          candidate.hp <= 0 ||
          candidate.team === team ||
          visited.has(candidate.uid)
        ) {
          continue;
        }
        const d = Math.hypot(candidate.x - prev.x, candidate.y - prev.y);
        if (d <= bestDist) {
          bestDist = d;
          nextTarget = candidate;
        }
      }

      if (!nextTarget) break;
      visited.add(nextTarget.uid);

      const jumpDmg = Math.max(4, Math.round(chainDmg * (j === 0 ? 1 : 0.78)));
      this.applyDamageToUnit(nextTarget, jumpDmg, meta, false);
      this.spawnEffect({
        kind: 'lightning',
        x: prev.x,
        y: prev.y,
        x2: nextTarget.x,
        y2: nextTarget.y,
        color: '#a78bfa',
        life: 0.24,
        maxLife: 0.24,
      });
      prev = nextTarget;
    }
  }

  private applyDamageToUnit(
    target: BattleUnit,
    rawDmg: number,
    meta: ProjectileMeta | null | undefined,
    isCrit: boolean,
  ): void {
    if (target.hp <= 0) return;

    const dmg = target.barrierTimer > 0 ? Math.max(1, Math.round(rawDmg * 0.8)) : rawDmg;
    target.hitFlashTimer = 0.12;

    const shieldAbsorbed = Math.min(target.shield, dmg);
    target.shield -= shieldAbsorbed;
    const hpDmg = dmg - shieldAbsorbed;
    target.hp -= hpDmg;

    this.applyVampiric(meta ?? undefined, dmg);

    if (isCrit) {
      this.spawnEffect({
        kind: 'floating_text',
        x: target.x,
        y: target.y - target.radius - 14,
        color: meta?.hasCritBurst ? '#e879f9' : '#facc15',
        text: `CRIT! -${dmg}`,
        life: 0.65,
        maxLife: 0.65,
      });
    }
  }

  private applyVampiric(meta: ProjectileMeta | undefined, dmgDealt: number): void {
    if (!meta || meta.sourceUnitId <= 0 || this.bonuses.vampiricPct <= 0) return;
    const attacker = this.state.units.find((u) => u.uid === meta.sourceUnitId);
    if (!attacker || attacker.team !== 'player' || attacker.hp <= 0) return;
    const heal = dmgDealt * this.bonuses.vampiricPct;
    attacker.hp = Math.min(attacker.maxHp, attacker.hp + heal);
  }

  private applyDamageToBase(base: MothershipState, dmg: number): void {
    if (base.hp <= 0) return;
    if (base.team === 'player' && this.adminGodMode) return;
    base.hitFlashTimer = 0.12;
    const absorbed = Math.min(base.shield, dmg);
    base.shield -= absorbed;
    const rem = dmg - absorbed;
    base.hp = Math.max(0, base.hp - rem);
  }

  private cleanupDeadUnits(): void {
    for (let i = this.state.units.length - 1; i >= 0; i -= 1) {
      const u = this.state.units[i];
      if (u.hp > 0) continue;

      this.state.units.splice(i, 1);
      this.bossEscortTimers.delete(u.uid);

      const heavy = Boolean(u.isBoss || u.radius >= 28);
      this.spawnEffect({
        kind: 'explosion',
        x: u.x,
        y: u.y,
        radius: u.isBoss ? 72 : u.isMiniDrone ? 18 : u.radius * 1.9,
        color: u.team === 'player' ? '#38bdf8' : '#f97316',
        life: heavy ? 0.55 : 0.38,
        maxLife: heavy ? 0.55 : 0.38,
      });
      sfx.playExplosion(heavy);

      if (u.team === 'enemy') {
        this.state.enemiesDestroyed += 1;
        if (u.bountyEnergy > 0) {
          this.state.energy = Math.min(
            this.state.maxEnergy,
            this.state.energy + u.bountyEnergy,
          );
          if (!u.isMiniDrone) {
            this.spawnEffect({
              kind: 'floating_text',
              x: u.x,
              y: u.y - 14,
              color: '#38bdf8',
              text: `+${u.bountyEnergy}E`,
              life: 0.7,
              maxLife: 0.7,
            });
          }
        }
        if (u.isBoss) {
          this.bossDefeated = true;
          this.state.screenShake = Math.max(this.state.screenShake, 14);
          this.spawnEffect({
            kind: 'floating_text',
            x: u.x,
            y: u.y - 36,
            color: '#facc15',
            text: 'BOSS DESTROYED!',
            life: 1.4,
            maxLife: 1.4,
          });
          if (this.stage?.isBossStage) {
            this.spawnEffect({
              kind: 'floating_text',
              x: this.state.enemyBase.x - 70,
              y: 210,
              color: '#38bdf8',
              text: 'CITADEL EXPOSED!',
              life: 1.4,
              maxLife: 1.4,
            });
          }
        }
      }
    }
  }

  private updateBossStatus(): void {
    const boss = this.state.units.find((u) => u.team === 'enemy' && u.isBoss && u.hp > 0);
    if (boss && boss.enemyId) {
      this.state.bossActive = true;
      this.state.bossName = ENEMY_SPECS[boss.enemyId].name;
      this.state.bossHpRatio = clamp(
        (boss.hp + boss.shield) / Math.max(1, boss.maxHp + boss.shield),
        0,
        1,
      );
    } else {
      this.state.bossActive = false;
      this.state.bossName = null;
      this.state.bossHpRatio = 0;
    }
  }

  private checkBattleEnd(): void {
    if (this.state.enemyBase.hp <= 0) {
      this.finishBattle(true);
    } else if (this.state.playerBase.hp <= 0) {
      this.finishBattle(false);
    }
  }

  private finishBattle(victory: boolean): void {
    this.state.status = victory ? 'victory' : 'defeat';
    this.state.screenShake = 16;

    const targetBase = victory ? this.state.enemyBase : this.state.playerBase;
    this.spawnEffect({
      kind: 'explosion',
      x: targetBase.x,
      y: 270,
      radius: 95,
      color: victory ? '#38bdf8' : '#ef4444',
      life: 0.85,
      maxLife: 0.85,
    });
    sfx.playExplosion(true);

    if (victory) {
      sfx.playVictory();
    } else {
      sfx.playDefeat();
    }

    const hpRatio = this.state.playerBase.hp / Math.max(1, this.state.playerBase.maxHp);
    const stars = victory ? (hpRatio >= 0.8 ? 3 : hpRatio >= 0.5 ? 2 : 1) : 0;

    let creditsEarned = 0;
    let coresEarned = 0;
    let droppedModule: OwnedModule | null = null;
    let isFirstClear: boolean | undefined;

    if (this.state.isEndless) {
      const wave = this.state.waveIndex;
      creditsEarned = Math.round(
        25 + wave * 42 + this.state.enemiesDestroyed * 3 + (victory ? 500 : 0),
      );
      coresEarned = (wave >= 2 ? Math.floor(wave / 2) : 0) + (victory ? 3 : 0);
      const dropChance = victory ? 1 : Math.min(0.95, 0.25 + wave * 0.08);
      if (wave >= 2 && Math.random() < dropChance) {
        droppedModule = rollModuleDrop(
          wave >= 10 ? 'epic' : wave >= 5 ? 'rare' : 'common',
        );
      }
    } else if (this.stage) {
      isFirstClear = (this.save.stageStars[this.stage.id] ?? 0) === 0;
      if (victory) {
        const starMult = 1 + (stars - 1) * 0.1;
        const repeatMult = isFirstClear ? 1 : 0.8;
        creditsEarned = Math.round(this.stage.rewardCredits * starMult * repeatMult);
        coresEarned = isFirstClear
          ? this.stage.rewardCores
          : Math.max(1, Math.floor(this.stage.rewardCores * 0.6));
        if (Math.random() < this.stage.moduleDropChance) {
          droppedModule = rollModuleDrop(this.stage.guaranteedMinRarity);
        }
      } else {
        creditsEarned = Math.round(this.stage.rewardCredits * 0.25);
        coresEarned = 0;
      }
    }

    const outcome: BattleOutcome = {
      victory,
      isEndless: this.state.isEndless,
      stageId: this.state.stageId,
      stars,
      creditsEarned,
      coresEarned,
      droppedModule,
      enemiesDestroyed: this.state.enemiesDestroyed,
      unitsDeployed: this.state.unitsDeployed,
      durationSec: Math.round(this.state.elapsedSec),
      endlessWaveReached: this.state.isEndless ? this.state.waveIndex : undefined,
      isFirstClear,
    };
    this.state.outcome = outcome;
  }

  // ===== ADMIN SANDBOX CONTROLS =====
  public adminSetCheats(opts: {
    godMode?: boolean;
    zeroCooldown?: boolean;
    infiniteEnergy?: boolean;
  }): void {
    if (opts.godMode !== undefined) this.adminGodMode = opts.godMode;
    if (opts.zeroCooldown !== undefined) {
      this.adminZeroCooldown = opts.zeroCooldown;
      if (opts.zeroCooldown) this.adminResetCooldowns();
    }
    if (opts.infiniteEnergy !== undefined) {
      this.adminInfiniteEnergy = opts.infiniteEnergy;
      if (opts.infiniteEnergy) this.adminFillEnergy();
    }
  }

  public adminFillEnergy(): void {
    this.state.energy = this.state.maxEnergy;
  }

  public adminMaxReactor(): void {
    while (this.state.reactorLevel < MAX_REACTOR_LEVEL) {
      this.state.reactorLevel += 1;
      this.state.maxEnergy += 30;
      this.state.energyRegen = Number(
        (this.state.energyRegen + 2.6 * this.bonuses.energyRegenMult).toFixed(2),
      );
    }
    this.state.reactorUpgradeCost = 0;
    this.state.energy = this.state.maxEnergy;
    sfx.playUpgrade();
  }

  public adminResetCooldowns(): void {
    for (const classId of SHIP_CLASS_ORDER) {
      this.state.shipCooldowns[classId] = 0;
    }
    for (const id of SUPER_WEAPON_ORDER) {
      this.state.superWeaponCooldowns[id] = 0;
    }
  }

  public adminTriggerSuperWeaponFree(id: SuperWeaponId): void {
    if (this.state.status !== 'running') return;
    this.state.superWeaponCooldowns[id] = 0;
    this.triggerSuperWeapon(id);
  }

  public adminSpawnPlayerShip(
    classId: ShipClassId,
    lane: LaneIndex | 'all',
  ): void {
    if (this.state.status !== 'running') return;
    const stats = this.shipStatsByClass[classId];
    if (!stats) return;

    const lanes: LaneIndex[] = lane === 'all' ? [0, 1, 2] : [lane];
    const progress = this.save.ships[classId];

    for (const l of lanes) {
      this.state.unitsDeployed += 1;
      const yJitter = ((this.state.unitsDeployed % 3) - 1) * 4;
      const unit: BattleUnit = {
        uid: this.nextUid++,
        team: 'player',
        lane: l,
        x: PLAYER_BASE_X + 54,
        y: this.state.laneYs[l] + yJitter,
        vx: stats.speed,
        radius: stats.radius,
        shipClassId: classId,
        tier: progress?.tier ?? 1,
        branch: progress?.branch ?? 'base',
        hp: stats.hp,
        maxHp: stats.hp,
        shield: stats.shield,
        maxShield: stats.shield,
        damage: stats.damage,
        attackRate: stats.attackRate,
        attackCooldown: 0.15,
        range: stats.range,
        speed: stats.speed,
        critChance: stats.critChance,
        splashRadius: stats.splashRadius,
        abilities: [...stats.abilities],
        bountyEnergy: 0,
        slowTimer: 0,
        overclockTimer: this.state.overdriveActiveTimer > 0 ? 1.5 : 0,
        barrierTimer: 0,
        empStunTimer: 0,
        hitFlashTimer: 0,
        recoilOffset: 0,
        specialTimer: this.getInitialSpecialTimer(stats.abilities),
        accentColor: stats.accentColor,
        projectileColor: stats.projectileColor,
      };
      this.state.units.push(unit);
    }
    sfx.playDeploy();
  }

  public adminSpawnEnemy(
    enemyId: EnemyArchetypeId,
    lane: LaneIndex | 'all',
  ): void {
    if (this.state.status !== 'running') return;
    const lanes: LaneIndex[] = lane === 'all' ? [0, 1, 2] : [lane];
    const scale = this.stage
      ? this.stage.difficultyScale
      : 1 + this.state.waveIndex * 0.12;
    const hpScale = 0.65 + scale * 0.35;
    const dmgScale = 0.72 + scale * 0.28;
    for (const l of lanes) {
      this.spawnEnemy(enemyId, l, hpScale, dmgScale);
    }
    this.updateBossStatus();
  }

  public adminHealPlayerBase(): void {
    this.state.playerBase.hp = this.state.playerBase.maxHp;
    this.state.playerBase.shield = this.state.playerBase.maxShield;
    this.spawnEffect({
      kind: 'floating_text',
      x: this.state.playerBase.x + 38,
      y: 205,
      color: '#34d399',
      text: 'HULL RESTORED',
      life: 1.0,
      maxLife: 1.0,
    });
    sfx.playShield();
  }

  public adminClearEnemies(): void {
    for (const u of this.state.units) {
      if (u.team === 'enemy') {
        u.hp = 0;
      }
    }
    this.cleanupDeadUnits();
    this.updateBossStatus();
  }

  public adminForceOutcome(victory: boolean): void {
    if (this.state.status !== 'running') return;
    if (victory) {
      this.state.enemyBase.shield = 0;
      this.state.enemyBase.hp = 0;
    } else {
      this.state.playerBase.shield = 0;
      this.state.playerBase.hp = 0;
    }
    this.finishBattle(victory);
  }
}
