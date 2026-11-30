import type {
  ComputedFleetBonuses,
  MothershipUpgrades,
  SuperWeaponId,
} from '../types/game';

export interface SuperWeaponMeta {
  id: SuperWeaponId;
  name: string;
  shortDesc: string;
  hotkey: 'Z' | 'X' | 'C';
  baseCooldown: number;
  cooldownReductionPerLv: number;
  minCooldown: number;
  basePower: number;
  powerPerLv: number;
  baseDurationSec: number;
  durationPerLv: number;
  accentColor: string;
  statLabel: string;
}

export const SUPER_WEAPON_ORDER: SuperWeaponId[] = [
  'orbital_beam',
  'emp_pulse',
  'fleet_overdrive',
];

export const SUPER_WEAPONS: Record<SuperWeaponId, SuperWeaponMeta> = {
  orbital_beam: {
    id: 'orbital_beam',
    name: 'Orbital Ion Beam',
    shortDesc:
      'Sweeps a devastating high-energy lane laser incinerating enemies and scorching the enemy Mothership.',
    hotkey: 'Z',
    baseCooldown: 24,
    cooldownReductionPerLv: 1.2,
    minCooldown: 14,
    basePower: 240,
    powerPerLv: 75,
    baseDurationSec: 1.1,
    durationPerLv: 0.05,
    accentColor: '#38bdf8',
    statLabel: 'Beam Damage',
  },
  emp_pulse: {
    id: 'emp_pulse',
    name: 'EMP Shockwave',
    shortDesc:
      'Detonates an arena-wide electromagnetic burst stripping 50% of enemy shields and stunning foes.',
    hotkey: 'X',
    baseCooldown: 22,
    cooldownReductionPerLv: 1.1,
    minCooldown: 13,
    basePower: 95,
    powerPerLv: 30,
    baseDurationSec: 3.2,
    durationPerLv: 0.35,
    accentColor: '#22d3ee',
    statLabel: 'Pulse Damage',
  },
  fleet_overdrive: {
    id: 'fleet_overdrive',
    name: 'Fleet Overdrive',
    shortDesc:
      'Surges reactor energy (+35) and supercharges all allied ships with +45% speed and fire rate.',
    hotkey: 'C',
    baseCooldown: 23,
    cooldownReductionPerLv: 1.1,
    minCooldown: 14,
    basePower: 35,
    powerPerLv: 8,
    baseDurationSec: 6.0,
    durationPerLv: 0.65,
    accentColor: '#facc15',
    statLabel: 'Energy Surge',
  },
};

export interface ComputedMothershipStats {
  maxHp: number;
  maxShield: number;
  turretDps: number;
  startEnergy: number;
  maxEnergy: number;
  energyRegen: number;
  superWeapons: Record<
    SuperWeaponId,
    {
      cooldown: number;
      power: number;
      durationSec: number;
    }
  >;
}

export function getMothershipStats(
  upgrades: MothershipUpgrades,
  bonuses?: ComputedFleetBonuses,
): ComputedMothershipStats {
  const hullLv = Math.max(1, upgrades.hullLevel);
  const turretLv = Math.max(1, upgrades.turretLevel);
  const energyLv = Math.max(1, upgrades.energyLevel);

  const calcWeapon = (id: SuperWeaponId) => {
    const meta = SUPER_WEAPONS[id];
    const lv = Math.max(1, upgrades.superWeaponLevels[id] ?? 1);
    return {
      cooldown: Number(
        Math.max(
          meta.minCooldown,
          meta.baseCooldown - (lv - 1) * meta.cooldownReductionPerLv,
        ).toFixed(1),
      ),
      power: Math.round(meta.basePower + (lv - 1) * meta.powerPerLv),
      durationSec: Number(
        (meta.baseDurationSec + (lv - 1) * meta.durationPerLv).toFixed(2),
      ),
    };
  };

  return {
    maxHp: Math.round(1200 + (hullLv - 1) * 280),
    maxShield: Math.round(
      (260 + (hullLv - 1) * 95) * (bonuses?.mothershipShieldMult ?? 1),
    ),
    turretDps: Math.round(
      (28 + (turretLv - 1) * 12) * (bonuses?.turretDpsMult ?? 1),
    ),
    startEnergy: Math.round(55 + (energyLv - 1) * 10),
    maxEnergy: Math.round(160 + (energyLv - 1) * 25),
    energyRegen: Number(
      (
        (9.5 + (energyLv - 1) * 1.4) *
        (bonuses?.energyRegenMult ?? 1)
      ).toFixed(2),
    ),
    superWeapons: {
      orbital_beam: calcWeapon('orbital_beam'),
      emp_pulse: calcWeapon('emp_pulse'),
      fleet_overdrive: calcWeapon('fleet_overdrive'),
    },
  };
}

export function getMothershipUpgradeCost(
  kind: 'hull' | 'turret' | 'energy' | SuperWeaponId,
  level: number,
): { credits: number; cores: number } {
  const lv = Math.max(1, Math.floor(level));
  if (kind === 'hull' || kind === 'turret' || kind === 'energy') {
    const credits =
      Math.round((80 + lv * 55 + Math.pow(lv - 1, 2) * 25) / 5) * 5;
    const cores = lv >= 5 ? 1 : 0;
    return { credits, cores };
  }
  const credits =
    Math.round((130 + lv * 85 + Math.pow(lv - 1, 2) * 35) / 5) * 5;
  const cores = lv >= 2 ? Math.min(4, Math.floor(lv / 2)) : 0;
  return { credits, cores };
}
