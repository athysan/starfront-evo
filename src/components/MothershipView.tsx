import {
  ArrowUpCircle,
  Coins,
  Crosshair,
  Flame,
  Radio,
  Shield,
  Sparkles,
  Zap,
} from 'lucide-react';
import { computeFleetBonuses } from '../data/modules';
import {
  getMothershipStats,
  getMothershipUpgradeCost,
  SUPER_WEAPON_ORDER,
  SUPER_WEAPONS,
} from '../data/mothership';
import { sfx } from '../engine/audio';
import {
  upgradeMothershipStat,
  upgradeSuperWeapon,
} from '../state/progression';
import type { SaveState, SuperWeaponId } from '../types/game';

interface MothershipViewProps {
  save: SaveState;
  onUpdateSave: (updater: (prev: SaveState) => SaveState) => void;
}

function LevelPips({ level, color }: { level: number; color: string }) {
  const maxPips = 10;
  const filled = Math.min(maxPips, level);
  return (
    <div className="flex items-center gap-1" aria-label={`Level ${level}`}>
      {Array.from({ length: maxPips }, (_, idx) => (
        <span
          key={idx}
          className="h-1.5 flex-1 rounded-sm"
          style={{
            backgroundColor: idx < filled ? color : '#1f2937',
          }}
        />
      ))}
    </div>
  );
}

function SuperWeaponIcon({
  id,
  className = 'w-5 h-5',
}: {
  id: SuperWeaponId;
  className?: string;
}) {
  switch (id) {
    case 'orbital_beam':
      return <Flame className={`${className} text-sky-300`} />;
    case 'emp_pulse':
      return <Radio className={`${className} text-[#93f1f7]`} />;
    case 'fleet_overdrive':
      return <Zap className={`${className} text-amber-300`} />;
  }
}

export function MothershipView({ save, onUpdateSave }: MothershipViewProps) {
  const bonuses = computeFleetBonuses(save);
  const currentStats = getMothershipStats(save.mothership, bonuses);

  const nextHullStats = getMothershipStats(
    { ...save.mothership, hullLevel: save.mothership.hullLevel + 1 },
    bonuses,
  );
  const nextTurretStats = getMothershipStats(
    { ...save.mothership, turretLevel: save.mothership.turretLevel + 1 },
    bonuses,
  );
  const nextEnergyStats = getMothershipStats(
    { ...save.mothership, energyLevel: save.mothership.energyLevel + 1 },
    bonuses,
  );

  const hullCost = getMothershipUpgradeCost('hull', save.mothership.hullLevel);
  const turretCost = getMothershipUpgradeCost(
    'turret',
    save.mothership.turretLevel,
  );
  const energyCost = getMothershipUpgradeCost(
    'energy',
    save.mothership.energyLevel,
  );

  const coreSystems = [
    {
      kind: 'hull' as const,
      title: 'Hull armor',
      subtitle: 'Reinforces Mothership structural plating & shield dome.',
      level: save.mothership.hullLevel,
      cost: hullCost,
      color: '#93f1f7',
      icon: <Shield className="w-5 h-5 text-[#93f1f7]" />,
      rows: [
        {
          label: 'Max hull HP',
          cur: currentStats.maxHp.toLocaleString(),
          next: nextHullStats.maxHp.toLocaleString(),
        },
        {
          label: 'Shield dome',
          cur: currentStats.maxShield.toLocaleString(),
          next: nextHullStats.maxShield.toLocaleString(),
        },
      ],
    },
    {
      kind: 'turret' as const,
      title: 'Auto-turret',
      subtitle: 'Automated point-defense cannon tracking close threats.',
      level: save.mothership.turretLevel,
      cost: turretCost,
      color: '#fb7185',
      icon: <Crosshair className="w-5 h-5 text-rose-400" />,
      rows: [
        {
          label: 'Defense DPS',
          cur: `${currentStats.turretDps}/s`,
          next: `${nextTurretStats.turretDps}/s`,
        },
        {
          label: 'Targeting range',
          cur: '520 px',
          next: '520 px',
        },
      ],
    },
    {
      kind: 'energy' as const,
      title: 'Energy reactor',
      subtitle: 'Boosts starting reserve, max cap, and energy generation.',
      level: save.mothership.energyLevel,
      cost: energyCost,
      color: '#34d399',
      icon: <Zap className="w-5 h-5 text-emerald-400" />,
      rows: [
        {
          label: 'Start / max EN',
          cur: `${currentStats.startEnergy} / ${currentStats.maxEnergy}`,
          next: `${nextEnergyStats.startEnergy} / ${nextEnergyStats.maxEnergy}`,
        },
        {
          label: 'Energy regen',
          cur: `${currentStats.energyRegen}/s`,
          next: `${nextEnergyStats.energyRegen}/s`,
        },
      ],
    },
  ];

  return (
    <div className="space-y-6">
      {/* Core Mothership Systems */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-medium text-white">
              Mothership core systems
            </h2>
            <p className="text-xs text-[var(--p-muted)]">
              Upgrade flagship survivability, point-defense, and reactor output.
            </p>
          </div>
          <span className="text-xs font-mono text-[var(--p-accent)]">
            Module bonuses applied live
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {coreSystems.map((sys) => {
            const canAfford =
              save.credits >= sys.cost.credits &&
              save.evoCores >= sys.cost.cores;

            return (
              <div
                key={sys.kind}
                className="ui-panel p-4 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-lg bg-[var(--p-bg)] border border-[var(--line)]">
                      {sys.icon}
                    </div>
                    <div>
                      <h3 className="font-display text-base font-medium text-white leading-tight">
                        {sys.title}
                      </h3>
                      <span className="font-mono text-xs text-[var(--p-accent)] tabular-nums">
                        Level {sys.level}
                      </span>
                    </div>
                  </div>

                  <LevelPips level={sys.level} color={sys.color} />

                  <p className="text-xs text-[var(--p-muted)] leading-snug">
                    {sys.subtitle}
                  </p>

                  <div className="ui-panel-flat p-3 space-y-2">
                    {sys.rows.map((row) => (
                      <div
                        key={row.label}
                        className="flex items-center justify-between text-xs"
                      >
                        <span className="text-[var(--p-muted)]">
                          {row.label}
                        </span>
                        <span className="font-mono tabular-nums">
                          <span className="text-white">{row.cur}</span>
                          {row.cur !== row.next && (
                            <>
                              <span className="text-[var(--p-muted)] mx-1">
                                →
                              </span>
                              <span className="text-emerald-300">
                                {row.next}
                              </span>
                            </>
                          )}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!canAfford}
                  onClick={() => {
                    sfx.playUpgrade();
                    onUpdateSave((prev) =>
                      upgradeMothershipStat(prev, sys.kind),
                    );
                  }}
                  className="ui-btn-primary w-full"
                >
                  <ArrowUpCircle className="w-4 h-4" />
                  <span>Upgrade</span>
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-black/15 font-mono text-xs tabular-nums">
                    <Coins className="w-3 h-3" /> {sys.cost.credits}
                    {sys.cost.cores > 0 && (
                      <>
                        <span>·</span>
                        <Sparkles className="w-3 h-3" /> {sys.cost.cores}
                      </>
                    )}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3 Super Weapons */}
      <section className="space-y-3">
        <div>
          <h2 className="font-display text-lg font-medium text-white">
            Orbital super weapons array
          </h2>
          <p className="text-xs text-[var(--p-muted)]">
            Tactical command abilities triggered via hotkeys [Z], [X], and [C]
            during combat.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {SUPER_WEAPON_ORDER.map((weaponId) => {
            const meta = SUPER_WEAPONS[weaponId];
            const level = save.mothership.superWeaponLevels[weaponId] ?? 1;
            const cur = currentStats.superWeapons[weaponId];
            const nextStats = getMothershipStats(
              {
                ...save.mothership,
                superWeaponLevels: {
                  ...save.mothership.superWeaponLevels,
                  [weaponId]: level + 1,
                },
              },
              bonuses,
            ).superWeapons[weaponId];
            const cost = getMothershipUpgradeCost(weaponId, level);
            const canAfford =
              save.credits >= cost.credits && save.evoCores >= cost.cores;

            return (
              <div
                key={weaponId}
                className="ui-panel p-4 flex flex-col justify-between gap-4"
                style={{ borderColor: `${meta.accentColor}44` }}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className="p-2.5 rounded-lg bg-[var(--p-bg)] border border-[var(--line)]">
                        <SuperWeaponIcon id={weaponId} />
                      </div>
                      <div>
                        <h3 className="font-display text-base font-medium text-white leading-tight">
                          {meta.name}
                        </h3>
                        <span className="font-mono text-xs text-amber-300 tabular-nums">
                          Level {level}
                        </span>
                      </div>
                    </div>

                    <kbd className="px-2 py-0.5 rounded bg-[var(--p-bg)] border border-[var(--line-strong)] text-xs font-mono text-white">
                      [{meta.hotkey}]
                    </kbd>
                  </div>

                  <LevelPips level={level} color={meta.accentColor} />

                  <p className="text-xs text-[var(--p-muted)] leading-snug">
                    {meta.shortDesc}
                  </p>

                  <div className="ui-panel-flat p-3 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-[var(--p-muted)]">
                        {meta.statLabel}
                      </span>
                      <span className="font-mono tabular-nums">
                        <span className="text-white">{cur.power}</span>
                        <span className="text-[var(--p-muted)] mx-1">→</span>
                        <span className="text-emerald-300">
                          {nextStats.power}
                        </span>
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[var(--p-muted)]">Duration</span>
                      <span className="font-mono tabular-nums">
                        <span className="text-white">{cur.durationSec}s</span>
                        <span className="text-[var(--p-muted)] mx-1">→</span>
                        <span className="text-emerald-300">
                          {nextStats.durationSec}s
                        </span>
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[var(--p-muted)]">Cooldown</span>
                      <span className="font-mono tabular-nums">
                        <span className="text-white">{cur.cooldown}s</span>
                        {cur.cooldown !== nextStats.cooldown && (
                          <>
                            <span className="text-[var(--p-muted)] mx-1">
                              →
                            </span>
                            <span className="text-[var(--p-accent)]">
                              {nextStats.cooldown}s
                            </span>
                          </>
                        )}
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!canAfford}
                  onClick={() => {
                    sfx.playUpgrade();
                    onUpdateSave((prev) => upgradeSuperWeapon(prev, weaponId));
                  }}
                  className="ui-btn-secondary w-full"
                >
                  <ArrowUpCircle className="w-4 h-4 text-[var(--p-accent)]" />
                  <span>Upgrade weapon</span>
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--p-bg)] border border-[var(--line)] font-mono text-xs text-amber-300 tabular-nums">
                    <Coins className="w-3 h-3" /> {cost.credits}
                    {cost.cores > 0 && (
                      <>
                        <span>·</span>
                        <Sparkles className="w-3 h-3 text-[var(--p-accent)]" />{' '}
                        {cost.cores}
                      </>
                    )}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
