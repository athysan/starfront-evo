import {
  computeFleetBonuses,
  createModuleUid,
  getModuleUpgradeCost,
  MODULE_TEMPLATES,
  RARITY_ORDER,
} from '../data/modules';
import {
  getMothershipStats,
  getMothershipUpgradeCost,
} from '../data/mothership';
import {
  getShipNode,
  getShipStats,
  getShipUpgradeCost,
  SHIP_CLASS_ORDER,
  SHIP_UNLOCK_COSTS,
} from '../data/ships';
import { getStageById, STAGES } from '../data/stages';
import type {
  AdminPresetId,
  BattleOutcome,
  EvolutionProgressInfo,
  EvolutionTier,
  LevelProgressInfo,
  ModuleRarity,
  OwnedModule,
  SaveState,
  ShipClassId,
  ShipClassProgress,
  SuperWeaponId,
} from '../types/game';

export function applyBattleOutcome(
  save: SaveState,
  outcome: BattleOutcome,
): SaveState {
  const modules = outcome.droppedModule
    ? [...save.modules, outcome.droppedModule]
    : save.modules;

  let stageStars = save.stageStars;
  let highestUnlockedStage = save.highestUnlockedStage;
  let endlessBestWave = save.endlessBestWave;
  let endlessBestTimeSec = save.endlessBestTimeSec;

  if (outcome.isEndless) {
    endlessBestWave = Math.max(
      save.endlessBestWave,
      outcome.endlessWaveReached ?? 0,
    );
    endlessBestTimeSec = Math.max(
      save.endlessBestTimeSec,
      Math.floor(outcome.durationSec),
    );
  } else if (outcome.victory) {
    const prevStars = save.stageStars[outcome.stageId] ?? 0;
    stageStars = {
      ...save.stageStars,
      [outcome.stageId]: Math.max(prevStars, Math.min(3, outcome.stars)),
    };
    const stage = getStageById(outcome.stageId);
    if (stage) {
      highestUnlockedStage = Math.max(
        save.highestUnlockedStage,
        Math.min(STAGES.length, stage.stageNumber + 1),
      );
    }
  }

  return {
    ...save,
    credits: save.credits + Math.max(0, Math.round(outcome.creditsEarned)),
    evoCores: save.evoCores + Math.max(0, Math.round(outcome.coresEarned)),
    modules,
    stageStars,
    highestUnlockedStage,
    endlessBestWave,
    endlessBestTimeSec,
    lastPlayedAt: Date.now(),
  };
}

export function unlockShipClass(
  save: SaveState,
  classId: ShipClassId,
): SaveState {
  const progress = save.ships[classId];
  if (!progress || progress.unlocked) return save;

  const cost = SHIP_UNLOCK_COSTS[classId];
  if (save.highestUnlockedStage < cost.stageReq) return save;
  if (save.credits < cost.credits || save.evoCores < cost.cores) return save;

  return {
    ...save,
    credits: save.credits - cost.credits,
    evoCores: save.evoCores - cost.cores,
    ships: {
      ...save.ships,
      [classId]: {
        ...progress,
        unlocked: true,
      },
    },
  };
}

export function upgradeShipClass(
  save: SaveState,
  classId: ShipClassId,
): SaveState {
  const progress = save.ships[classId];
  if (!progress || !progress.unlocked) return save;

  const cost = getShipUpgradeCost(progress.upgradeLevel);
  if (save.credits < cost) return save;

  return {
    ...save,
    credits: save.credits - cost,
    ships: {
      ...save.ships,
      [classId]: {
        ...progress,
        upgradeLevel: progress.upgradeLevel + 1,
      },
    },
  };
}

export function evolveShipClass(
  save: SaveState,
  classId: ShipClassId,
  targetBranch?: 'A' | 'B',
): SaveState {
  const progress = save.ships[classId];
  if (!progress || !progress.unlocked) return save;

  // Tier 1 -> Tier 2 (base)
  if (progress.tier === 1) {
    const nextNode = getShipNode(classId, 2, 'base');
    if (
      save.credits < nextNode.evolveCostCredits ||
      save.evoCores < nextNode.evolveCostCores
    ) {
      return save;
    }
    return {
      ...save,
      credits: save.credits - nextNode.evolveCostCredits,
      evoCores: save.evoCores - nextNode.evolveCostCores,
      ships: {
        ...save.ships,
        [classId]: {
          ...progress,
          tier: 2,
          branch: 'base',
        },
      },
    };
  }

  // Tier 2 -> Tier 3 (Branch A or B)
  if (progress.tier === 2) {
    const chosenBranch: 'A' | 'B' = targetBranch ?? 'A';
    const nextNode = getShipNode(classId, 3, chosenBranch);
    if (
      save.credits < nextNode.evolveCostCredits ||
      save.evoCores < nextNode.evolveCostCores
    ) {
      return save;
    }
    const unlockedBranches = progress.unlockedBranches.includes(chosenBranch)
      ? progress.unlockedBranches
      : [...progress.unlockedBranches, chosenBranch];

    return {
      ...save,
      credits: save.credits - nextNode.evolveCostCredits,
      evoCores: save.evoCores - nextNode.evolveCostCores,
      ships: {
        ...save.ships,
        [classId]: {
          ...progress,
          tier: 3,
          branch: chosenBranch,
          unlockedBranches,
        },
      },
    };
  }

  // Tier 3 or Tier 4: unlock alternate Tier 3 branch if requested & locked
  if (
    targetBranch &&
    !progress.unlockedBranches.includes(targetBranch)
  ) {
    const altNode = getShipNode(classId, 3, targetBranch);
    if (
      save.credits < altNode.evolveCostCredits ||
      save.evoCores < altNode.evolveCostCores
    ) {
      return save;
    }
    return {
      ...save,
      credits: save.credits - altNode.evolveCostCredits,
      evoCores: save.evoCores - altNode.evolveCostCores,
      ships: {
        ...save.ships,
        [classId]: {
          ...progress,
          branch: targetBranch,
          unlockedBranches: [...progress.unlockedBranches, targetBranch],
        },
      },
    };
  }

  // Tier 3 -> Tier 4 Apex on active or chosen unlocked branch
  if (progress.tier === 3) {
    const activeBranch: 'A' | 'B' =
      targetBranch && progress.unlockedBranches.includes(targetBranch)
        ? targetBranch
        : progress.branch === 'B'
          ? 'B'
          : 'A';
    const nextNode = getShipNode(classId, 4, activeBranch);
    if (
      save.credits < nextNode.evolveCostCredits ||
      save.evoCores < nextNode.evolveCostCores
    ) {
      return save;
    }
    return {
      ...save,
      credits: save.credits - nextNode.evolveCostCredits,
      evoCores: save.evoCores - nextNode.evolveCostCores,
      ships: {
        ...save.ships,
        [classId]: {
          ...progress,
          tier: 4 as EvolutionTier,
          branch: activeBranch,
        },
      },
    };
  }

  return save;
}

export function switchShipBranch(
  save: SaveState,
  classId: ShipClassId,
  branch: 'A' | 'B',
): SaveState {
  const progress = save.ships[classId];
  if (!progress || !progress.unlocked || progress.tier < 3) return save;
  if (!progress.unlockedBranches.includes(branch)) return save;
  if (progress.branch === branch) return save;

  return {
    ...save,
    ships: {
      ...save.ships,
      [classId]: {
        ...progress,
        branch,
      },
    },
  };
}

export function equipModule(
  save: SaveState,
  slotIndex: number,
  uid: string | null,
): SaveState {
  if (slotIndex < 0 || slotIndex >= 5) return save;
  const nextEquipped = [...save.equippedModuleUids];

  if (uid === null) {
    if (nextEquipped[slotIndex] === null) return save;
    nextEquipped[slotIndex] = null;
    return {
      ...save,
      equippedModuleUids: nextEquipped,
    };
  }

  const exists = save.modules.some((m) => m.uid === uid);
  if (!exists) return save;

  const currentSlot = nextEquipped.indexOf(uid);
  if (currentSlot === slotIndex) return save;

  const displacedUid = nextEquipped[slotIndex];
  if (currentSlot !== -1) {
    nextEquipped[currentSlot] = displacedUid;
  }
  nextEquipped[slotIndex] = uid;

  return {
    ...save,
    equippedModuleUids: nextEquipped,
  };
}

export function upgradeModule(save: SaveState, uid: string): SaveState {
  const idx = save.modules.findIndex((m) => m.uid === uid);
  if (idx === -1) return save;

  const target = save.modules[idx];
  const cost = getModuleUpgradeCost(target);
  if (save.credits < cost) return save;

  const updatedMod: OwnedModule = {
    ...target,
    level: target.level + 1,
  };
  const nextModules = [...save.modules];
  nextModules[idx] = updatedMod;

  return {
    ...save,
    credits: save.credits - cost,
    modules: nextModules,
  };
}

export function fuseModules(
  save: SaveState,
  templateId: string,
  rarity: ModuleRarity,
): SaveState {
  const rarityIdx = RARITY_ORDER.indexOf(rarity);
  if (rarityIdx === -1 || rarityIdx >= RARITY_ORDER.length - 1) {
    return save;
  }

  const equippedSet = new Set(
    save.equippedModuleUids.filter((id): id is string => id !== null),
  );

  const candidates = save.modules
    .filter((m) => m.templateId === templateId && m.rarity === rarity)
    .sort((a, b) => {
      const aEq = equippedSet.has(a.uid) ? 1 : 0;
      const bEq = equippedSet.has(b.uid) ? 1 : 0;
      if (aEq !== bEq) return aEq - bEq;
      return a.level - b.level;
    });

  if (candidates.length < 3) return save;

  const consumed = candidates.slice(0, 3);
  const consumedUids = new Set(consumed.map((m) => m.uid));
  const nextRarity = RARITY_ORDER[rarityIdx + 1];
  const fusedModule: OwnedModule = {
    uid: createModuleUid(),
    templateId,
    rarity: nextRarity,
    level: Math.max(...consumed.map((m) => m.level)),
  };

  let replacedEquippedSlot = false;
  const nextEquipped = save.equippedModuleUids.map((uid) => {
    if (uid && consumedUids.has(uid)) {
      if (!replacedEquippedSlot) {
        replacedEquippedSlot = true;
        return fusedModule.uid;
      }
      return null;
    }
    return uid;
  });

  const nextModules = save.modules.filter((m) => !consumedUids.has(m.uid));
  nextModules.push(fusedModule);

  return {
    ...save,
    modules: nextModules,
    equippedModuleUids: nextEquipped,
  };
}

export function upgradeMothershipStat(
  save: SaveState,
  kind: 'hull' | 'turret' | 'energy',
): SaveState {
  const currentLevel =
    kind === 'hull'
      ? save.mothership.hullLevel
      : kind === 'turret'
        ? save.mothership.turretLevel
        : save.mothership.energyLevel;

  const cost = getMothershipUpgradeCost(kind, currentLevel);
  if (save.credits < cost.credits || save.evoCores < cost.cores) return save;

  return {
    ...save,
    credits: save.credits - cost.credits,
    evoCores: save.evoCores - cost.cores,
    mothership: {
      ...save.mothership,
      hullLevel:
        kind === 'hull' ? currentLevel + 1 : save.mothership.hullLevel,
      turretLevel:
        kind === 'turret' ? currentLevel + 1 : save.mothership.turretLevel,
      energyLevel:
        kind === 'energy' ? currentLevel + 1 : save.mothership.energyLevel,
    },
  };
}

export function upgradeSuperWeapon(
  save: SaveState,
  weaponId: SuperWeaponId,
): SaveState {
  const currentLevel = save.mothership.superWeaponLevels[weaponId] ?? 1;
  const cost = getMothershipUpgradeCost(weaponId, currentLevel);
  if (save.credits < cost.credits || save.evoCores < cost.cores) return save;

  return {
    ...save,
    credits: save.credits - cost.credits,
    evoCores: save.evoCores - cost.cores,
    mothership: {
      ...save.mothership,
      superWeaponLevels: {
        ...save.mothership.superWeaponLevels,
        [weaponId]: currentLevel + 1,
      },
    },
  };
}

export function computeFleetPower(save: SaveState): number {
  const bonuses = computeFleetBonuses(save);
  let fleetScore = 0;

  for (const classId of SHIP_CLASS_ORDER) {
    const progress = save.ships[classId];
    if (!progress || !progress.unlocked) continue;
    const stats = getShipStats(classId, progress, bonuses);
    const dps = stats.damage * stats.attackRate * (1 + stats.critChance * 0.6);
    const ehp = (stats.hp + stats.shield * 1.15) * 0.12;
    const utilityBonus = stats.abilities.length * 10;
    fleetScore += (dps * 1.25 + ehp + utilityBonus) * (1 + (progress.tier - 1) * 0.1);
  }

  const ms = getMothershipStats(save.mothership, bonuses);
  const msScore =
    ms.maxHp * 0.025 +
    ms.maxShield * 0.03 +
    ms.turretDps * 0.8 +
    ms.energyRegen * 2.5 +
    (save.mothership.superWeaponLevels.orbital_beam +
      save.mothership.superWeaponLevels.emp_pulse +
      save.mothership.superWeaponLevels.fleet_overdrive) *
      8;

  return Math.round(fleetScore + msScore);
}

export const TOTAL_EVOLUTION_FORMS = SHIP_CLASS_ORDER.length * 6;

export function computeEvolutionProgress(
  save: SaveState,
): EvolutionProgressInfo {
  let unlockedForms = 0;

  for (const classId of SHIP_CLASS_ORDER) {
    const p = save.ships[classId];
    if (!p || !p.unlocked) continue;
    unlockedForms += 1; // Tier 1
    if (p.tier >= 2) unlockedForms += 1;
    if (p.tier >= 3) {
      if (p.unlockedBranches.includes('A')) unlockedForms += 1;
      if (p.unlockedBranches.includes('B')) unlockedForms += 1;
    }
    if (p.tier === 4) {
      if (p.unlockedBranches.includes('A')) unlockedForms += 1;
      if (p.unlockedBranches.includes('B')) unlockedForms += 1;
    }
  }

  return {
    unlockedForms,
    totalForms: TOTAL_EVOLUTION_FORMS,
    pct: Math.round((unlockedForms / TOTAL_EVOLUTION_FORMS) * 100),
  };
}

export function computeLevelProgress(save: SaveState): LevelProgressInfo {
  const totalStages = STAGES.length;
  const maxStars = totalStages * 3;
  const stagesCleared = STAGES.filter(
    (s) => (save.stageStars[s.id] ?? 0) > 0,
  ).length;
  const totalStars = Object.values(save.stageStars).reduce(
    (sum, s) => sum + s,
    0,
  );

  return {
    stagesCleared,
    totalStages,
    highestUnlockedStage: save.highestUnlockedStage,
    pct: Math.round((stagesCleared / totalStages) * 100),
    totalStars,
    maxStars,
  };
}

export function adminAddResources(
  save: SaveState,
  creditsDelta: number,
  coresDelta: number,
): SaveState {
  return {
    ...save,
    credits: Math.max(0, save.credits + Math.round(creditsDelta)),
    evoCores: Math.max(0, save.evoCores + Math.round(coresDelta)),
    lastPlayedAt: Date.now(),
  };
}

export function adminSetUnlockedStage(
  save: SaveState,
  stageNum: number,
  grantStars = false,
): SaveState {
  const clamped = Math.max(1, Math.min(STAGES.length, Math.floor(stageNum)));
  const stageStars = { ...save.stageStars };

  if (grantStars) {
    for (const s of STAGES) {
      if (s.stageNumber <= clamped) {
        stageStars[s.id] = 3;
      }
    }
  }

  return {
    ...save,
    highestUnlockedStage: clamped,
    stageStars,
    lastPlayedAt: Date.now(),
  };
}

export function adminSetShipProgress(
  save: SaveState,
  classId: ShipClassId,
  patch: Partial<ShipClassProgress>,
): SaveState {
  const current = save.ships[classId];
  if (!current) return save;

  const tier = patch.tier ?? current.tier;
  let branch = patch.branch ?? current.branch;
  let unlockedBranches = patch.unlockedBranches
    ? [...patch.unlockedBranches]
    : [...current.unlockedBranches];

  if (tier <= 2) {
    branch = 'base';
  } else {
    if (branch === 'base') {
      branch = unlockedBranches[0] ?? 'A';
    }
    if (!unlockedBranches.includes(branch)) {
      unlockedBranches.push(branch);
    }
  }

  return {
    ...save,
    ships: {
      ...save.ships,
      [classId]: {
        unlocked: patch.unlocked ?? current.unlocked,
        tier,
        branch,
        unlockedBranches,
        upgradeLevel: Math.max(1, patch.upgradeLevel ?? current.upgradeLevel),
      },
    },
    lastPlayedAt: Date.now(),
  };
}

export function adminSetAllShipsMax(save: SaveState): SaveState {
  const nextShips = { ...save.ships };
  for (const classId of SHIP_CLASS_ORDER) {
    nextShips[classId] = {
      unlocked: true,
      tier: 4,
      branch: save.ships[classId].branch === 'B' ? 'B' : 'A',
      unlockedBranches: ['A', 'B'],
      upgradeLevel: Math.max(10, save.ships[classId].upgradeLevel),
    };
  }
  return {
    ...save,
    ships: nextShips,
    lastPlayedAt: Date.now(),
  };
}

export function adminSetMothershipLevels(
  save: SaveState,
  patch: {
    hullLevel?: number;
    turretLevel?: number;
    energyLevel?: number;
    superWeaponLevels?: Partial<Record<SuperWeaponId, number>>;
  },
): SaveState {
  return {
    ...save,
    mothership: {
      hullLevel: Math.max(1, patch.hullLevel ?? save.mothership.hullLevel),
      turretLevel: Math.max(
        1,
        patch.turretLevel ?? save.mothership.turretLevel,
      ),
      energyLevel: Math.max(
        1,
        patch.energyLevel ?? save.mothership.energyLevel,
      ),
      superWeaponLevels: {
        orbital_beam: Math.max(
          1,
          patch.superWeaponLevels?.orbital_beam ??
            save.mothership.superWeaponLevels.orbital_beam,
        ),
        emp_pulse: Math.max(
          1,
          patch.superWeaponLevels?.emp_pulse ??
            save.mothership.superWeaponLevels.emp_pulse,
        ),
        fleet_overdrive: Math.max(
          1,
          patch.superWeaponLevels?.fleet_overdrive ??
            save.mothership.superWeaponLevels.fleet_overdrive,
        ),
      },
    },
    lastPlayedAt: Date.now(),
  };
}

export function adminGrantModule(
  save: SaveState,
  templateId: string,
  rarity: ModuleRarity,
  level: number,
  count = 1,
): SaveState {
  const safeCount = Math.max(1, Math.min(10, Math.floor(count)));
  const safeLevel = Math.max(1, Math.floor(level));
  const validTpl =
    MODULE_TEMPLATES.find((t) => t.templateId === templateId)?.templateId ??
    MODULE_TEMPLATES[0].templateId;

  const added: OwnedModule[] = Array.from({ length: safeCount }, () => ({
    uid: createModuleUid(),
    templateId: validTpl,
    rarity,
    level: safeLevel,
  }));

  return {
    ...save,
    modules: [...save.modules, ...added],
    lastPlayedAt: Date.now(),
  };
}

export function adminEquipLegendaryLoadout(save: SaveState): SaveState {
  const presetTemplates = [
    'mod_plasma_capacitor',
    'mod_titan_plating',
    'mod_rapid_loader',
    'mod_warp_dynamo',
    'mod_nanite_siphon',
  ];
  const created: OwnedModule[] = presetTemplates.map((templateId) => ({
    uid: createModuleUid(),
    templateId,
    rarity: 'legendary',
    level: 10,
  }));

  return {
    ...save,
    modules: [...save.modules, ...created],
    equippedModuleUids: created.map((m) => m.uid),
    lastPlayedAt: Date.now(),
  };
}

export function adminApplyPreset(
  save: SaveState,
  preset: AdminPresetId,
): SaveState {
  const baseMeta = {
    version: 1,
    soundMuted: save.soundMuted,
    playTimeSec: save.playTimeSec,
    lastPlayedAt: Date.now(),
    slotName: save.slotName,
  };

  if (preset === 'starter') {
    const mod1Uid = createModuleUid();
    const mod2Uid = createModuleUid();
    return {
      ...baseMeta,
      credits: 180,
      evoCores: 1,
      ships: {
        scout: {
          unlocked: true,
          tier: 1,
          branch: 'base',
          unlockedBranches: [],
          upgradeLevel: 1,
        },
        fighter: {
          unlocked: true,
          tier: 1,
          branch: 'base',
          unlockedBranches: [],
          upgradeLevel: 1,
        },
        corvette: {
          unlocked: true,
          tier: 1,
          branch: 'base',
          unlockedBranches: [],
          upgradeLevel: 1,
        },
        frigate: {
          unlocked: false,
          tier: 1,
          branch: 'base',
          unlockedBranches: [],
          upgradeLevel: 1,
        },
        support: {
          unlocked: false,
          tier: 1,
          branch: 'base',
          unlockedBranches: [],
          upgradeLevel: 1,
        },
        gunship: {
          unlocked: false,
          tier: 1,
          branch: 'base',
          unlockedBranches: [],
          upgradeLevel: 1,
        },
      },
      mothership: {
        hullLevel: 1,
        turretLevel: 1,
        energyLevel: 1,
        superWeaponLevels: {
          orbital_beam: 1,
          emp_pulse: 1,
          fleet_overdrive: 1,
        },
      },
      modules: [
        {
          uid: mod1Uid,
          templateId: 'mod_plasma_capacitor',
          rarity: 'common',
          level: 1,
        },
        {
          uid: mod2Uid,
          templateId: 'mod_titan_plating',
          rarity: 'common',
          level: 1,
        },
      ],
      equippedModuleUids: [mod1Uid, null, null, null, null],
      stageStars: {},
      highestUnlockedStage: 1,
      endlessBestWave: 0,
      endlessBestTimeSec: 0,
    };
  }

  if (preset === 'midgame') {
    const midMods: OwnedModule[] = [
      {
        uid: createModuleUid(),
        templateId: 'mod_plasma_capacitor',
        rarity: 'rare',
        level: 4,
      },
      {
        uid: createModuleUid(),
        templateId: 'mod_titan_plating',
        rarity: 'rare',
        level: 4,
      },
      {
        uid: createModuleUid(),
        templateId: 'mod_warp_dynamo',
        rarity: 'epic',
        level: 3,
      },
    ];
    const stageStars: Record<string, number> = {};
    for (const s of STAGES) {
      if (s.stageNumber <= 7) {
        stageStars[s.id] = s.stageNumber <= 5 ? 3 : 2;
      }
    }
    return {
      ...baseMeta,
      credits: 2400,
      evoCores: 12,
      ships: {
        scout: {
          unlocked: true,
          tier: 3,
          branch: 'A',
          unlockedBranches: ['A'],
          upgradeLevel: 5,
        },
        fighter: {
          unlocked: true,
          tier: 3,
          branch: 'B',
          unlockedBranches: ['B'],
          upgradeLevel: 5,
        },
        corvette: {
          unlocked: true,
          tier: 2,
          branch: 'base',
          unlockedBranches: [],
          upgradeLevel: 4,
        },
        frigate: {
          unlocked: true,
          tier: 2,
          branch: 'base',
          unlockedBranches: [],
          upgradeLevel: 4,
        },
        support: {
          unlocked: true,
          tier: 2,
          branch: 'base',
          unlockedBranches: [],
          upgradeLevel: 3,
        },
        gunship: {
          unlocked: true,
          tier: 1,
          branch: 'base',
          unlockedBranches: [],
          upgradeLevel: 2,
        },
      },
      mothership: {
        hullLevel: 5,
        turretLevel: 5,
        energyLevel: 5,
        superWeaponLevels: {
          orbital_beam: 3,
          emp_pulse: 3,
          fleet_overdrive: 3,
        },
      },
      modules: midMods,
      equippedModuleUids: [midMods[0].uid, midMods[1].uid, midMods[2].uid, null, null],
      stageStars,
      highestUnlockedStage: 8,
      endlessBestWave: 6,
      endlessBestTimeSec: 185,
    };
  }

  // apex_max preset
  const maxMods: OwnedModule[] = [
    {
      uid: createModuleUid(),
      templateId: 'mod_plasma_capacitor',
      rarity: 'legendary',
      level: 10,
    },
    {
      uid: createModuleUid(),
      templateId: 'mod_titan_plating',
      rarity: 'legendary',
      level: 10,
    },
    {
      uid: createModuleUid(),
      templateId: 'mod_rapid_loader',
      rarity: 'legendary',
      level: 10,
    },
    {
      uid: createModuleUid(),
      templateId: 'mod_warp_dynamo',
      rarity: 'legendary',
      level: 10,
    },
    {
      uid: createModuleUid(),
      templateId: 'mod_nanite_siphon',
      rarity: 'legendary',
      level: 10,
    },
  ];
  const allStars: Record<string, number> = {};
  for (const s of STAGES) {
    allStars[s.id] = 3;
  }

  return {
    ...baseMeta,
    credits: 50000,
    evoCores: 250,
    ships: {
      scout: {
        unlocked: true,
        tier: 4,
        branch: 'A',
        unlockedBranches: ['A', 'B'],
        upgradeLevel: 10,
      },
      fighter: {
        unlocked: true,
        tier: 4,
        branch: 'A',
        unlockedBranches: ['A', 'B'],
        upgradeLevel: 10,
      },
      corvette: {
        unlocked: true,
        tier: 4,
        branch: 'A',
        unlockedBranches: ['A', 'B'],
        upgradeLevel: 10,
      },
      frigate: {
        unlocked: true,
        tier: 4,
        branch: 'B',
        unlockedBranches: ['A', 'B'],
        upgradeLevel: 10,
      },
      support: {
        unlocked: true,
        tier: 4,
        branch: 'B',
        unlockedBranches: ['A', 'B'],
        upgradeLevel: 10,
      },
      gunship: {
        unlocked: true,
        tier: 4,
        branch: 'A',
        unlockedBranches: ['A', 'B'],
        upgradeLevel: 10,
      },
    },
    mothership: {
      hullLevel: 10,
      turretLevel: 10,
      energyLevel: 10,
      superWeaponLevels: {
        orbital_beam: 5,
        emp_pulse: 5,
        fleet_overdrive: 5,
      },
    },
    modules: maxMods,
    equippedModuleUids: maxMods.map((m) => m.uid),
    stageStars: allStars,
    highestUnlockedStage: STAGES.length,
    endlessBestWave: 15,
    endlessBestTimeSec: 420,
  };
}
