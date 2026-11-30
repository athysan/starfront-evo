import { MODULE_TEMPLATES, RARITY_ORDER } from '../data/modules';
import { SHIP_CLASS_ORDER } from '../data/ships';
import { STAGES } from '../data/stages';
import {
  computeEvolutionProgress,
  computeFleetPower,
  computeLevelProgress,
} from './progression';
import type {
  EvolutionBranch,
  EvolutionTier,
  OwnedModule,
  SaveSlotId,
  SaveSlotSummary,
  SaveState,
  SaveStoreBundle,
  ShipClassId,
  ShipClassProgress,
} from '../types/game';

export const SAVE_STORAGE_KEY = 'starfront_evo_save_v1';
export const SAVE_SLOTS_STORAGE_KEY = 'starfront_evo_slots_v2';

export const SAVE_SLOT_IDS: SaveSlotId[] = [1, 2, 3];

export const DEFAULT_SLOT_NAMES: Record<SaveSlotId, string> = {
  1: 'Commander Alpha',
  2: 'Vanguard Beta',
  3: 'Apex Gamma',
};

const VALID_TIERS = new Set<EvolutionTier>([1, 2, 3, 4]);
const VALID_BRANCHES = new Set<EvolutionBranch>(['base', 'A', 'B']);
const VALID_TEMPLATE_IDS = new Set(MODULE_TEMPLATES.map((t) => t.templateId));

export function createInitialSave(slotName = 'Commander Alpha'): SaveState {
  const cleanName = sanitizeSlotName(slotName, 'Commander Alpha');
  return {
    version: 1,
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
        uid: 'starter_mod_1',
        templateId: 'mod_plasma_capacitor',
        rarity: 'common',
        level: 1,
      },
      {
        uid: 'starter_mod_2',
        templateId: 'mod_titan_plating',
        rarity: 'common',
        level: 1,
      },
    ],
    equippedModuleUids: ['starter_mod_1', null, null, null, null],
    stageStars: {},
    highestUnlockedStage: 1,
    endlessBestWave: 0,
    endlessBestTimeSec: 0,
    soundMuted: false,
    playTimeSec: 0,
    lastPlayedAt: Date.now(),
    slotName: cleanName,
  };
}

function sanitizePositiveInt(val: unknown, fallback: number, min = 0): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.floor(val));
}

function sanitizeSlotName(val: unknown, fallback: string): string {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim().slice(0, 24);
  return trimmed.length > 0 ? trimmed : fallback;
}

function sanitizeShipProgress(
  raw: unknown,
  fallback: ShipClassProgress,
): ShipClassProgress {
  if (!raw || typeof raw !== 'object') return { ...fallback };
  const obj = raw as Record<string, unknown>;

  const tierRaw = Number(obj.tier) as EvolutionTier;
  const tier: EvolutionTier = VALID_TIERS.has(tierRaw) ? tierRaw : fallback.tier;

  const branchRaw = obj.branch as EvolutionBranch;
  let branch: EvolutionBranch = VALID_BRANCHES.has(branchRaw)
    ? branchRaw
    : fallback.branch;
  if (tier <= 2) branch = 'base';
  else if (branch === 'base') branch = 'A';

  const unlockedBranches: ('A' | 'B')[] = Array.isArray(obj.unlockedBranches)
    ? Array.from(
        new Set(
          obj.unlockedBranches.filter(
            (b): b is 'A' | 'B' => b === 'A' || b === 'B',
          ),
        ),
      )
    : [...fallback.unlockedBranches];

  if (tier >= 3 && (branch === 'A' || branch === 'B')) {
    if (!unlockedBranches.includes(branch)) {
      unlockedBranches.push(branch);
    }
  }

  return {
    unlocked:
      typeof obj.unlocked === 'boolean' ? obj.unlocked : fallback.unlocked,
    tier,
    branch,
    unlockedBranches,
    upgradeLevel: sanitizePositiveInt(obj.upgradeLevel, fallback.upgradeLevel, 1),
  };
}

function sanitizeModules(raw: unknown, fallback: OwnedModule[]): OwnedModule[] {
  if (!Array.isArray(raw)) return fallback.map((m) => ({ ...m }));
  const seenUids = new Set<string>();
  const valid: OwnedModule[] = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    if (typeof obj.uid !== 'string' || !obj.uid || seenUids.has(obj.uid)) {
      continue;
    }
    if (
      typeof obj.templateId !== 'string' ||
      !VALID_TEMPLATE_IDS.has(obj.templateId)
    ) {
      continue;
    }
    const rarity = RARITY_ORDER.includes(obj.rarity as OwnedModule['rarity'])
      ? (obj.rarity as OwnedModule['rarity'])
      : 'common';
    seenUids.add(obj.uid);
    valid.push({
      uid: obj.uid,
      templateId: obj.templateId,
      rarity,
      level: sanitizePositiveInt(obj.level, 1, 1),
    });
  }
  return valid;
}

export function validateSave(raw: unknown, fallbackSlotName?: string): SaveState {
  const base = createInitialSave(fallbackSlotName);
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;

  const rawShips =
    obj.ships && typeof obj.ships === 'object'
      ? (obj.ships as Record<string, unknown>)
      : {};
  const ships = { ...base.ships };
  for (const id of SHIP_CLASS_ORDER) {
    ships[id] = sanitizeShipProgress(rawShips[id], base.ships[id]);
  }
  if (!SHIP_CLASS_ORDER.some((id: ShipClassId) => ships[id].unlocked)) {
    ships.scout.unlocked = true;
  }

  const rawMs =
    obj.mothership && typeof obj.mothership === 'object'
      ? (obj.mothership as Record<string, unknown>)
      : {};
  const rawSw =
    rawMs.superWeaponLevels && typeof rawMs.superWeaponLevels === 'object'
      ? (rawMs.superWeaponLevels as Record<string, unknown>)
      : {};

  const modules = sanitizeModules(obj.modules, base.modules);
  const ownedSet = new Set(modules.map((m) => m.uid));
  const usedEquipped = new Set<string>();
  const equippedModuleUids: (string | null)[] = [null, null, null, null, null];

  if (Array.isArray(obj.equippedModuleUids)) {
    for (let i = 0; i < 5; i++) {
      const uid = obj.equippedModuleUids[i];
      if (typeof uid === 'string' && ownedSet.has(uid) && !usedEquipped.has(uid)) {
        equippedModuleUids[i] = uid;
        usedEquipped.add(uid);
      }
    }
  }

  const stageStars: Record<string, number> = {};
  if (obj.stageStars && typeof obj.stageStars === 'object') {
    for (const [k, v] of Object.entries(
      obj.stageStars as Record<string, unknown>,
    )) {
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        stageStars[k] = Math.min(3, Math.floor(v));
      }
    }
  }

  const rawTimestamp = obj.lastPlayedAt;
  const lastPlayedAt =
    typeof rawTimestamp === 'number' &&
    Number.isFinite(rawTimestamp) &&
    rawTimestamp > 0
      ? Math.floor(rawTimestamp)
      : Date.now();

  return {
    version: 1,
    credits: sanitizePositiveInt(obj.credits, base.credits, 0),
    evoCores: sanitizePositiveInt(obj.evoCores, base.evoCores, 0),
    ships,
    mothership: {
      hullLevel: sanitizePositiveInt(rawMs.hullLevel, 1, 1),
      turretLevel: sanitizePositiveInt(rawMs.turretLevel, 1, 1),
      energyLevel: sanitizePositiveInt(rawMs.energyLevel, 1, 1),
      superWeaponLevels: {
        orbital_beam: sanitizePositiveInt(rawSw.orbital_beam, 1, 1),
        emp_pulse: sanitizePositiveInt(rawSw.emp_pulse, 1, 1),
        fleet_overdrive: sanitizePositiveInt(rawSw.fleet_overdrive, 1, 1),
      },
    },
    modules,
    equippedModuleUids,
    stageStars,
    highestUnlockedStage: Math.min(
      STAGES.length,
      sanitizePositiveInt(obj.highestUnlockedStage, 1, 1),
    ),
    endlessBestWave: sanitizePositiveInt(obj.endlessBestWave, 0, 0),
    endlessBestTimeSec: sanitizePositiveInt(obj.endlessBestTimeSec, 0, 0),
    soundMuted:
      typeof obj.soundMuted === 'boolean' ? obj.soundMuted : base.soundMuted,
    playTimeSec: sanitizePositiveInt(obj.playTimeSec, 0, 0),
    lastPlayedAt,
    slotName: sanitizeSlotName(obj.slotName, base.slotName ?? 'Commander Alpha'),
  };
}

export function loadSave(): SaveState {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createInitialSave();
  }
  try {
    const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) {
      const fresh = createInitialSave();
      persistSave(fresh);
      return fresh;
    }
    return validateSave(JSON.parse(raw));
  } catch {
    return createInitialSave();
  }
}

export function persistSave(save: SaveState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota / private mode failures
  }
}

export function resetSave(): SaveState {
  const fresh = createInitialSave();
  persistSave(fresh);
  return fresh;
}

export function createSlotSave(
  slotId: SaveSlotId,
  slotName?: string,
): SaveState {
  return createInitialSave(slotName ?? DEFAULT_SLOT_NAMES[slotId]);
}

function normalizeActiveSlotId(
  candidate: unknown,
  slots: Record<SaveSlotId, SaveState | null>,
): SaveSlotId {
  const num = Number(candidate) as SaveSlotId;
  if (SAVE_SLOT_IDS.includes(num) && slots[num] !== null) {
    return num;
  }
  const firstOccupied = SAVE_SLOT_IDS.find((id) => slots[id] !== null);
  return firstOccupied ?? 1;
}

export function loadSaveStore(): SaveStoreBundle {
  if (typeof window === 'undefined' || !window.localStorage) {
    return {
      version: 2,
      activeSlotId: 1,
      slots: {
        1: createSlotSave(1),
        2: null,
        3: null,
      },
    };
  }

  try {
    const rawBundle = window.localStorage.getItem(SAVE_SLOTS_STORAGE_KEY);
    if (rawBundle) {
      const parsed = JSON.parse(rawBundle) as Record<string, unknown>;
      const rawSlots =
        parsed && typeof parsed.slots === 'object' && parsed.slots
          ? (parsed.slots as Record<string, unknown>)
          : {};

      const slots: Record<SaveSlotId, SaveState | null> = {
        1:
          rawSlots['1'] && typeof rawSlots['1'] === 'object'
            ? validateSave(rawSlots['1'], DEFAULT_SLOT_NAMES[1])
            : null,
        2:
          rawSlots['2'] && typeof rawSlots['2'] === 'object'
            ? validateSave(rawSlots['2'], DEFAULT_SLOT_NAMES[2])
            : null,
        3:
          rawSlots['3'] && typeof rawSlots['3'] === 'object'
            ? validateSave(rawSlots['3'], DEFAULT_SLOT_NAMES[3])
            : null,
      };

      if (!slots[1] && !slots[2] && !slots[3]) {
        slots[1] = createSlotSave(1);
      }

      const activeSlotId = normalizeActiveSlotId(parsed?.activeSlotId, slots);
      const bundle: SaveStoreBundle = {
        version: 2,
        activeSlotId,
        slots,
      };
      persistSaveStore(bundle);
      return bundle;
    }

    // Migrate legacy single save if available
    const legacyRaw = window.localStorage.getItem(SAVE_STORAGE_KEY);
    const slot1 = legacyRaw
      ? validateSave(JSON.parse(legacyRaw), DEFAULT_SLOT_NAMES[1])
      : createSlotSave(1);
    const migrated: SaveStoreBundle = {
      version: 2,
      activeSlotId: 1,
      slots: {
        1: slot1,
        2: null,
        3: null,
      },
    };
    persistSaveStore(migrated);
    return migrated;
  } catch {
    const fallback: SaveStoreBundle = {
      version: 2,
      activeSlotId: 1,
      slots: {
        1: createSlotSave(1),
        2: null,
        3: null,
      },
    };
    persistSaveStore(fallback);
    return fallback;
  }
}

export function persistSaveStore(bundle: SaveStoreBundle): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(SAVE_SLOTS_STORAGE_KEY, JSON.stringify(bundle));
    const activeSave = bundle.slots[bundle.activeSlotId];
    if (activeSave) {
      window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(activeSave));
    }
  } catch {
    // Ignore storage quota / private mode failures
  }
}

export function getSlotSummary(
  slotId: SaveSlotId,
  save: SaveState | null,
): SaveSlotSummary {
  if (!save) {
    return {
      slotId,
      isEmpty: true,
      slotName: DEFAULT_SLOT_NAMES[slotId],
      lastPlayedAt: null,
      playTimeSec: 0,
      level: {
        stagesCleared: 0,
        totalStages: STAGES.length,
        highestUnlockedStage: 1,
        pct: 0,
        totalStars: 0,
        maxStars: STAGES.length * 3,
      },
      evo: {
        unlockedForms: 0,
        totalForms: SHIP_CLASS_ORDER.length * 6,
        pct: 0,
      },
      fleetPower: 0,
      credits: 0,
      evoCores: 0,
      endlessBestWave: 0,
      save: null,
    };
  }

  return {
    slotId,
    isEmpty: false,
    slotName: save.slotName ?? DEFAULT_SLOT_NAMES[slotId],
    lastPlayedAt: save.lastPlayedAt,
    playTimeSec: save.playTimeSec,
    level: computeLevelProgress(save),
    evo: computeEvolutionProgress(save),
    fleetPower: computeFleetPower(save),
    credits: save.credits,
    evoCores: save.evoCores,
    endlessBestWave: save.endlessBestWave,
    save,
  };
}

export function clearSlot(
  bundle: SaveStoreBundle,
  slotId: SaveSlotId,
): SaveStoreBundle {
  const nextSlots: Record<SaveSlotId, SaveState | null> = {
    ...bundle.slots,
    [slotId]: null,
  };
  let nextActive = bundle.activeSlotId;
  if (nextActive === slotId || nextSlots[nextActive] === null) {
    const firstOccupied = SAVE_SLOT_IDS.find((id) => nextSlots[id] !== null);
    if (firstOccupied) {
      nextActive = firstOccupied;
    } else {
      nextSlots[1] = createSlotSave(1);
      nextActive = 1;
    }
  }
  return {
    version: 2,
    activeSlotId: nextActive,
    slots: nextSlots,
  };
}

export function duplicateSlot(
  bundle: SaveStoreBundle,
  fromSlot: SaveSlotId,
  toSlot: SaveSlotId,
): SaveStoreBundle {
  const src = bundle.slots[fromSlot];
  if (!src || fromSlot === toSlot) return bundle;

  const cloned = validateSave(JSON.parse(JSON.stringify(src)), DEFAULT_SLOT_NAMES[toSlot]);
  cloned.lastPlayedAt = Date.now();
  cloned.slotName = `${src.slotName ?? DEFAULT_SLOT_NAMES[fromSlot]} (Copy)`.slice(0, 24);

  return {
    ...bundle,
    slots: {
      ...bundle.slots,
      [toSlot]: cloned,
    },
  };
}

export function renameSlot(
  bundle: SaveStoreBundle,
  slotId: SaveSlotId,
  name: string,
): SaveStoreBundle {
  const target = bundle.slots[slotId];
  if (!target) return bundle;
  const cleanName = sanitizeSlotName(name, DEFAULT_SLOT_NAMES[slotId]);
  return {
    ...bundle,
    slots: {
      ...bundle.slots,
      [slotId]: {
        ...target,
        slotName: cleanName,
      },
    },
  };
}
