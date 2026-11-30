import type {
  ComputedFleetBonuses,
  ModuleRarity,
  ModuleTemplate,
  OwnedModule,
  SaveState,
} from '../types/game';

export const RARITY_ORDER: ModuleRarity[] = [
  'common',
  'rare',
  'epic',
  'legendary',
];

export const RARITY_MULT: Record<ModuleRarity, number> = {
  common: 1,
  rare: 1.5,
  epic: 2.2,
  legendary: 3.2,
};

export const RARITY_COLORS: Record<
  ModuleRarity,
  {
    label: string;
    hex: string;
    border: string;
    bg: string;
    text: string;
    badge: string;
  }
> = {
  common: {
    label: 'Common',
    hex: '#94a3b8',
    border: 'border-slate-400',
    bg: 'bg-slate-800/70',
    text: 'text-slate-200',
    badge: 'bg-slate-600 text-slate-100',
  },
  rare: {
    label: 'Rare',
    hex: '#38bdf8',
    border: 'border-sky-400',
    bg: 'bg-sky-950/60',
    text: 'text-sky-300',
    badge: 'bg-sky-500 text-slate-950',
  },
  epic: {
    label: 'Epic',
    hex: '#f43f5e',
    border: 'border-rose-500/70',
    bg: 'bg-rose-950/35',
    text: 'text-rose-300',
    badge: 'bg-rose-500 text-white',
  },
  legendary: {
    label: 'Legendary',
    hex: '#facc15',
    border: 'border-amber-400',
    bg: 'bg-amber-950/60',
    text: 'text-amber-300',
    badge: 'bg-amber-400 text-slate-950',
  },
};

export const MODULE_TEMPLATES: ModuleTemplate[] = [
  {
    templateId: 'mod_plasma_capacitor',
    name: 'Plasma Capacitor',
    shortDesc: 'Boosts all fleet weapon damage.',
    statKey: 'fleetDamagePct',
    baseValue: 6,
    perLevelValue: 2.5,
    icon: 'Flame',
    accentColor: '#f97316',
  },
  {
    templateId: 'mod_titan_plating',
    name: 'Titan Plating',
    shortDesc: 'Reinforces all ship hulls and shields.',
    statKey: 'fleetHpPct',
    baseValue: 8,
    perLevelValue: 3,
    icon: 'Shield',
    accentColor: '#38bdf8',
  },
  {
    templateId: 'mod_ion_thrusters',
    name: 'Ion Overdrive',
    shortDesc: 'Increases fleet travel speed.',
    statKey: 'fleetSpeedPct',
    baseValue: 6,
    perLevelValue: 2.5,
    icon: 'Wind',
    accentColor: '#22d3ee',
  },
  {
    templateId: 'mod_rapid_loader',
    name: 'Autoloader Relay',
    shortDesc: 'Accelerates ship attack rate.',
    statKey: 'fireRatePct',
    baseValue: 6,
    perLevelValue: 2.5,
    icon: 'Gauge',
    accentColor: '#eab308',
  },
  {
    templateId: 'mod_warp_dynamo',
    name: 'Warp Dynamo',
    shortDesc: 'Boosts in-battle energy generation.',
    statKey: 'energyRegenPct',
    baseValue: 7,
    perLevelValue: 3,
    icon: 'Zap',
    accentColor: '#34d399',
  },
  {
    templateId: 'mod_logistics_bay',
    name: 'Fabricator Core',
    shortDesc: 'Reduces ship deployment energy cost.',
    statKey: 'deployDiscountPct',
    baseValue: 4,
    perLevelValue: 1.5,
    icon: 'Cpu',
    accentColor: '#2dd4bf',
  },
  {
    templateId: 'mod_nanite_siphon',
    name: 'Nanite Siphon',
    shortDesc: 'Ships repair hull from damage dealt.',
    statKey: 'vampiricPct',
    baseValue: 3,
    perLevelValue: 1.2,
    icon: 'HeartPulse',
    accentColor: '#f43f5e',
  },
  {
    templateId: 'mod_targeting_ai',
    name: 'Targeting Optics',
    shortDesc: 'Raises critical strike chance fleet-wide.',
    statKey: 'critChancePct',
    baseValue: 5,
    perLevelValue: 2,
    icon: 'Crosshair',
    accentColor: '#f59e0b',
  },
  {
    templateId: 'mod_cryo_emitter',
    name: 'Cryo Matrix',
    shortDesc: 'Attacks gain chilling slow power.',
    statKey: 'cryoSlowPct',
    baseValue: 8,
    perLevelValue: 3,
    icon: 'Snowflake',
    accentColor: '#67e8f9',
  },
  {
    templateId: 'mod_arc_inductor',
    name: 'Arc Inductor',
    shortDesc: 'Chance for shots to arc chain lightning.',
    statKey: 'chainLightningChance',
    baseValue: 6,
    perLevelValue: 2.5,
    icon: 'Sparkles',
    accentColor: '#38bdf8',
  },
  {
    templateId: 'mod_aegis_dome',
    name: 'Aegis Dome',
    shortDesc: 'Expands Mothership shield capacity.',
    statKey: 'mothershipShieldPct',
    baseValue: 12,
    perLevelValue: 4,
    icon: 'ShieldCheck',
    accentColor: '#60a5fa',
  },
  {
    templateId: 'mod_defense_grid',
    name: 'Turret Overhaul',
    shortDesc: 'Boosts Mothership auto-turret DPS.',
    statKey: 'turretDpsPct',
    baseValue: 10,
    perLevelValue: 4,
    icon: 'Target',
    accentColor: '#fb7185',
  },
];

export function getModuleTemplate(templateId: string): ModuleTemplate {
  return (
    MODULE_TEMPLATES.find((t) => t.templateId === templateId) ??
    MODULE_TEMPLATES[0]
  );
}

export function getModuleEffectValue(mod: OwnedModule): number {
  const tpl = getModuleTemplate(mod.templateId);
  const mult = RARITY_MULT[mod.rarity] ?? 1;
  const lv = Math.max(1, mod.level);
  return Number(((tpl.baseValue + (lv - 1) * tpl.perLevelValue) * mult).toFixed(1));
}

export function getModuleUpgradeCost(mod: OwnedModule): number {
  const mult = RARITY_MULT[mod.rarity] ?? 1;
  const lv = Math.max(1, mod.level);
  return Math.round((45 + lv * 35) * mult);
}

export function computeFleetBonuses(save: SaveState): ComputedFleetBonuses {
  let fleetDamageMult = 1;
  let fleetHpMult = 1;
  let fleetSpeedMult = 1;
  let fireRateMult = 1;
  let energyRegenMult = 1;
  let deployDiscountTotal = 0;
  let vampiricPct = 0;
  let critChanceBonus = 0;
  let cryoSlowPct = 0;
  let chainLightningChance = 0;
  let mothershipShieldMult = 1;
  let turretDpsMult = 1;

  for (const uid of save.equippedModuleUids) {
    if (!uid) continue;
    const mod = save.modules.find((m) => m.uid === uid);
    if (!mod) continue;

    const tpl = getModuleTemplate(mod.templateId);
    const val = getModuleEffectValue(mod);
    const frac = val / 100;

    switch (tpl.statKey) {
      case 'fleetDamagePct':
        fleetDamageMult += frac;
        break;
      case 'fleetHpPct':
        fleetHpMult += frac;
        break;
      case 'fleetSpeedPct':
        fleetSpeedMult += frac;
        break;
      case 'fireRatePct':
        fireRateMult += frac;
        break;
      case 'energyRegenPct':
        energyRegenMult += frac;
        break;
      case 'deployDiscountPct':
        deployDiscountTotal += frac;
        break;
      case 'vampiricPct':
        vampiricPct += frac;
        break;
      case 'critChancePct':
        critChanceBonus += frac;
        break;
      case 'cryoSlowPct':
        cryoSlowPct += frac;
        break;
      case 'chainLightningChance':
        chainLightningChance += frac;
        break;
      case 'mothershipShieldPct':
        mothershipShieldMult += frac;
        break;
      case 'turretDpsPct':
        turretDpsMult += frac;
        break;
    }
  }

  return {
    fleetDamageMult: Number(fleetDamageMult.toFixed(3)),
    fleetHpMult: Number(fleetHpMult.toFixed(3)),
    fleetSpeedMult: Number(fleetSpeedMult.toFixed(3)),
    fireRateMult: Number(fireRateMult.toFixed(3)),
    energyRegenMult: Number(energyRegenMult.toFixed(3)),
    deployCostMult: Number(Math.max(0.65, 1 - deployDiscountTotal).toFixed(3)),
    vampiricPct: Number(Math.min(0.35, vampiricPct).toFixed(3)),
    critChanceBonus: Number(Math.min(0.45, critChanceBonus).toFixed(3)),
    cryoSlowPct: Number(Math.min(0.6, cryoSlowPct).toFixed(3)),
    chainLightningChance: Number(
      Math.min(0.55, chainLightningChance).toFixed(3),
    ),
    mothershipShieldMult: Number(mothershipShieldMult.toFixed(3)),
    turretDpsMult: Number(turretDpsMult.toFixed(3)),
  };
}

export function createModuleUid(): string {
  return `mod_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function rollModuleDrop(minRarity: ModuleRarity = 'common'): OwnedModule {
  const minIdx = Math.max(0, RARITY_ORDER.indexOf(minRarity));
  const roll = Math.random();
  let rolledIdx = 0;
  if (roll > 0.96) rolledIdx = 3;
  else if (roll > 0.84) rolledIdx = 2;
  else if (roll > 0.56) rolledIdx = 1;

  const finalRarity = RARITY_ORDER[Math.max(minIdx, rolledIdx)];
  const tpl =
    MODULE_TEMPLATES[Math.floor(Math.random() * MODULE_TEMPLATES.length)];

  return {
    uid: createModuleUid(),
    templateId: tpl.templateId,
    rarity: finalRarity,
    level: 1,
  };
}
