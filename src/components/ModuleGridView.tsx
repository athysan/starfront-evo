import { useMemo, useState } from 'react';
import {
  ArrowUpCircle,
  Coins,
  Combine,
  Cpu,
  Crosshair,
  Flame,
  Gauge,
  HeartPulse,
  Shield,
  ShieldCheck,
  Snowflake,
  Sparkles,
  Target,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import {
  computeFleetBonuses,
  getModuleEffectValue,
  getModuleTemplate,
  getModuleUpgradeCost,
  RARITY_COLORS,
  RARITY_ORDER,
} from '../data/modules';
import { sfx } from '../engine/audio';
import { equipModule, fuseModules, upgradeModule } from '../state/progression';
import type { ModuleRarity, OwnedModule, SaveState } from '../types/game';

interface ModuleGridViewProps {
  save: SaveState;
  onUpdateSave: (updater: (prev: SaveState) => SaveState) => void;
}

function ModuleIcon({
  icon,
  color,
  className = 'w-5 h-5',
}: {
  icon: string;
  color: string;
  className?: string;
}) {
  const style = { color };
  switch (icon) {
    case 'Flame':
      return <Flame className={className} style={style} />;
    case 'Shield':
      return <Shield className={className} style={style} />;
    case 'Wind':
      return <Wind className={className} style={style} />;
    case 'Gauge':
      return <Gauge className={className} style={style} />;
    case 'Zap':
      return <Zap className={className} style={style} />;
    case 'HeartPulse':
      return <HeartPulse className={className} style={style} />;
    case 'Crosshair':
      return <Crosshair className={className} style={style} />;
    case 'Snowflake':
      return <Snowflake className={className} style={style} />;
    case 'Sparkles':
      return <Sparkles className={className} style={style} />;
    case 'ShieldCheck':
      return <ShieldCheck className={className} style={style} />;
    case 'Target':
      return <Target className={className} style={style} />;
    default:
      return <Cpu className={className} style={style} />;
  }
}

export function ModuleGridView({ save, onUpdateSave }: ModuleGridViewProps) {
  const [selectedSlot, setSelectedSlot] = useState<number>(() => {
    const emptyIdx = save.equippedModuleUids.indexOf(null);
    return emptyIdx !== -1 ? emptyIdx : 0;
  });
  const [rarityFilter, setRarityFilter] = useState<ModuleRarity | 'all'>('all');

  const bonuses = computeFleetBonuses(save);

  const moduleByUid = useMemo(() => {
    const map = new Map<string, OwnedModule>();
    for (const mod of save.modules) {
      map.set(mod.uid, mod);
    }
    return map;
  }, [save.modules]);

  const equippedSlotByUid = useMemo(() => {
    const map = new Map<string, number>();
    save.equippedModuleUids.forEach((uid, idx) => {
      if (uid) map.set(uid, idx);
    });
    return map;
  }, [save.equippedModuleUids]);

  const fusionCandidates = useMemo(() => {
    const counts = new Map<
      string,
      { templateId: string; rarity: ModuleRarity; count: number }
    >();
    for (const mod of save.modules) {
      if (mod.rarity === 'legendary') continue;
      const key = `${mod.templateId}::${mod.rarity}`;
      const existing = counts.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        counts.set(key, {
          templateId: mod.templateId,
          rarity: mod.rarity,
          count: 1,
        });
      }
    }
    return Array.from(counts.values()).filter((g) => g.count >= 3);
  }, [save.modules]);

  const fusionKeySet = useMemo(() => {
    return new Set(
      fusionCandidates.map((c) => `${c.templateId}::${c.rarity}`),
    );
  }, [fusionCandidates]);

  const filteredModules = useMemo(() => {
    const list =
      rarityFilter === 'all'
        ? save.modules
        : save.modules.filter((m) => m.rarity === rarityFilter);

    return [...list].sort((a, b) => {
      const rarDiff =
        RARITY_ORDER.indexOf(b.rarity) - RARITY_ORDER.indexOf(a.rarity);
      if (rarDiff !== 0) return rarDiff;
      return b.level - a.level;
    });
  }, [save.modules, rarityFilter]);

  const pickTargetSlot = (): number => {
    const firstEmpty = save.equippedModuleUids.indexOf(null);
    return firstEmpty !== -1 ? firstEmpty : selectedSlot;
  };

  const bonusSummary = [
    {
      label: 'Fleet damage',
      val: `+${Math.round((bonuses.fleetDamageMult - 1) * 100)}%`,
      active: bonuses.fleetDamageMult > 1,
    },
    {
      label: 'Fleet hull & shield',
      val: `+${Math.round((bonuses.fleetHpMult - 1) * 100)}%`,
      active: bonuses.fleetHpMult > 1,
    },
    {
      label: 'Fire rate',
      val: `+${Math.round((bonuses.fireRateMult - 1) * 100)}%`,
      active: bonuses.fireRateMult > 1,
    },
    {
      label: 'Travel speed',
      val: `+${Math.round((bonuses.fleetSpeedMult - 1) * 100)}%`,
      active: bonuses.fleetSpeedMult > 1,
    },
    {
      label: 'Energy regen',
      val: `+${Math.round((bonuses.energyRegenMult - 1) * 100)}%`,
      active: bonuses.energyRegenMult > 1,
    },
    {
      label: 'Deploy discount',
      val: `-${Math.round((1 - bonuses.deployCostMult) * 100)}%`,
      active: bonuses.deployCostMult < 1,
    },
    {
      label: 'Nanite vampiric',
      val: `${Math.round(bonuses.vampiricPct * 100)}%`,
      active: bonuses.vampiricPct > 0,
    },
    {
      label: 'Crit chance',
      val: `+${Math.round(bonuses.critChanceBonus * 100)}%`,
      active: bonuses.critChanceBonus > 0,
    },
    {
      label: 'Cryo slow',
      val: `${Math.round(bonuses.cryoSlowPct * 100)}%`,
      active: bonuses.cryoSlowPct > 0,
    },
    {
      label: 'Chain lightning',
      val: `${Math.round(bonuses.chainLightningChance * 100)}%`,
      active: bonuses.chainLightningChance > 0,
    },
    {
      label: 'Mothership shield',
      val: `+${Math.round((bonuses.mothershipShieldMult - 1) * 100)}%`,
      active: bonuses.mothershipShieldMult > 1,
    },
    {
      label: 'Turret DPS',
      val: `+${Math.round((bonuses.turretDpsMult - 1) * 100)}%`,
      active: bonuses.turretDpsMult > 1,
    },
  ];

  return (
    <div className="space-y-5">
      {/* Top: 5-Slot Command Grid + Live Total Fleet Bonuses */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 ui-panel p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="font-display text-lg font-medium text-white">
                5-slot command grid
              </h2>
              <p className="text-xs text-[var(--p-muted)]">
                Select a target slot or equip directly from inventory below.
              </p>
            </div>
            <span className="px-2.5 py-1 rounded bg-[var(--p-bg)] border border-[var(--line-strong)] text-xs font-mono text-[var(--p-accent)]">
              Target: Slot {selectedSlot + 1}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
            {save.equippedModuleUids.map((uid, slotIdx) => {
              const mod = uid ? moduleByUid.get(uid) : undefined;
              const tpl = mod ? getModuleTemplate(mod.templateId) : undefined;
              const rarStyle = mod ? RARITY_COLORS[mod.rarity] : undefined;
              const isTargeted = selectedSlot === slotIdx;
              const upgradeCost = mod ? getModuleUpgradeCost(mod) : 0;

              return (
                <div
                  key={slotIdx}
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    sfx.playClick();
                    setSelectedSlot(slotIdx);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      sfx.playClick();
                      setSelectedSlot(slotIdx);
                    }
                  }}
                  className={`rounded-lg p-3 flex flex-col justify-between min-h-[158px] cursor-pointer transition-colors border ${
                    mod && rarStyle
                      ? `${rarStyle.bg} ${rarStyle.border}`
                      : 'bg-[var(--p-bg)] border-dashed border-[var(--line-strong)]'
                  } ${isTargeted ? 'ring-1 ring-[var(--p-action)]' : ''}`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-mono text-[var(--p-muted)]">
                      Slot {slotIdx + 1}
                    </span>
                    {mod && rarStyle ? (
                      <button
                        type="button"
                        aria-label={`Unequip ${tpl?.name ?? 'module'} from slot ${slotIdx + 1}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          sfx.playClick();
                          onUpdateSave((prev) =>
                            equipModule(prev, slotIdx, null),
                          );
                        }}
                        className="p-0.5 rounded bg-[var(--p-bg)] text-[var(--p-muted)] hover:text-rose-300 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    ) : null}
                  </div>

                  {mod && tpl && rarStyle ? (
                    <>
                      <div className="my-2 flex flex-col items-center text-center">
                        <div className="p-2 rounded-lg bg-[var(--p-bg)] border border-[var(--line)] mb-1.5">
                          <ModuleIcon
                            icon={tpl.icon}
                            color={tpl.accentColor}
                          />
                        </div>
                        <div className="font-display text-xs font-medium text-white leading-tight">
                          {tpl.name}
                        </div>
                        <div className="mt-1 flex items-center gap-1">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-medium ${rarStyle.badge}`}
                          >
                            {rarStyle.label}
                          </span>
                          <span className="text-[10px] font-mono text-white tabular-nums">
                            Lv.{mod.level}
                          </span>
                        </div>
                        <div className="mt-1 font-mono text-xs font-medium text-emerald-300 tabular-nums">
                          +{getModuleEffectValue(mod)}%
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={save.credits < upgradeCost}
                        onClick={(e) => {
                          e.stopPropagation();
                          sfx.playUpgrade();
                          onUpdateSave((prev) => upgradeModule(prev, mod.uid));
                        }}
                        className="ui-btn-primary ui-btn-sm w-full min-h-8 text-xs font-mono tabular-nums"
                      >
                        Up ({upgradeCost} Cr)
                      </button>
                    </>
                  ) : (
                    <div className="flex-1 flex flex-col items-center justify-center text-center py-4">
                      <Cpu className="w-5 h-5 text-[var(--p-muted)] opacity-50 mb-1" />
                      <span className="text-[11px] font-mono text-[var(--p-muted)]">
                        Empty slot
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Total Fleet Bonuses Ledger */}
        <div className="lg:col-span-4 ui-panel p-4">
          <h2 className="font-display text-lg font-medium text-white mb-3">
            Active fleet bonuses
          </h2>
          <div className="grid grid-cols-2 gap-2">
            {bonusSummary.map((b) => (
              <div
                key={b.label}
                className={`rounded-lg px-2.5 py-1.5 border flex items-center justify-between gap-2 ${
                  b.active
                    ? 'bg-[var(--p-bg)] border-[var(--line-strong)]'
                    : 'bg-[var(--p-bg)] border-[var(--line)] opacity-50'
                }`}
              >
                <span className="text-[11px] text-[var(--p-muted)] truncate">
                  {b.label}
                </span>
                <span
                  className={`font-mono text-xs tabular-nums ${
                    b.active ? 'text-[var(--p-accent)]' : 'text-[var(--p-muted)]'
                  }`}
                >
                  {b.val}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Fusion Ready Highlight Banner */}
      {fusionCandidates.length > 0 && (
        <div className="ui-panel p-4 border-amber-400/50">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <Combine className="w-4 h-4 text-amber-300" />
              <h3 className="font-display text-base font-medium text-amber-300">
                Module fusion ready (3× → next rarity)
              </h3>
            </div>
            <span className="text-xs font-mono text-[var(--p-muted)]">
              Combines 3 matching modules into 1 upgraded tier
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {fusionCandidates.map((cand) => {
              const tpl = getModuleTemplate(cand.templateId);
              const curRar = RARITY_COLORS[cand.rarity];
              const nextRarity =
                RARITY_ORDER[RARITY_ORDER.indexOf(cand.rarity) + 1];
              const nextRar = RARITY_COLORS[nextRarity];

              return (
                <div
                  key={`${cand.templateId}::${cand.rarity}`}
                  className="ui-panel-flat border-amber-400/45 p-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <ModuleIcon icon={tpl.icon} color={tpl.accentColor} />
                    <div className="min-w-0">
                      <div className="font-display text-sm font-medium text-white truncate">
                        {tpl.name}
                      </div>
                      <div className="text-[11px] font-mono text-[var(--p-muted)]">
                        <span className={curRar.text}>{curRar.label}</span> ×
                        {cand.count} →{' '}
                        <span className={nextRar.text}>{nextRar.label}</span>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      sfx.playEvolve();
                      onUpdateSave((prev) =>
                        fuseModules(prev, cand.templateId, cand.rarity),
                      );
                    }}
                    className="ui-btn-primary ui-btn-sm shrink-0"
                  >
                    Fuse 3×
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Bottom: Module Inventory */}
      <div className="ui-panel p-4">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 className="font-display text-lg font-medium text-white">
            Module inventory ({save.modules.length})
          </h2>

          <div className="flex flex-wrap items-center gap-1.5">
            {(['all', ...RARITY_ORDER] as const).map((rar) => (
              <button
                key={rar}
                type="button"
                onClick={() => {
                  sfx.playClick();
                  setRarityFilter(rar);
                }}
                className={`px-2.5 py-1 rounded border text-xs font-mono cursor-pointer ${
                  rarityFilter === rar
                    ? 'bg-[var(--p-action)] text-[var(--p-action-ink)] border-transparent font-medium'
                    : 'bg-[var(--p-bg)] text-[var(--p-muted)] border-[var(--line)] hover:text-white'
                }`}
              >
                {rar}
              </button>
            ))}
          </div>
        </div>

        {filteredModules.length === 0 ? (
          <div className="ui-panel-flat p-8 text-center text-sm text-[var(--p-muted)]">
            No modules match this rarity filter. Clear stages to loot new
            modules.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {filteredModules.map((mod) => {
              const tpl = getModuleTemplate(mod.templateId);
              const rarStyle = RARITY_COLORS[mod.rarity];
              const equippedSlot = equippedSlotByUid.get(mod.uid);
              const isEquipped = equippedSlot !== undefined;
              const upgradeCost = getModuleUpgradeCost(mod);
              const canFuseThis = fusionKeySet.has(
                `${mod.templateId}::${mod.rarity}`,
              );

              return (
                <div
                  key={mod.uid}
                  className={`rounded-lg border p-3.5 flex flex-col justify-between gap-3 ${rarStyle.bg} ${rarStyle.border}`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="p-2 rounded-lg bg-[var(--p-bg)] border border-[var(--line)] shrink-0">
                          <ModuleIcon
                            icon={tpl.icon}
                            color={tpl.accentColor}
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="font-display text-sm font-medium text-white truncate">
                            {tpl.name}
                          </div>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-medium ${rarStyle.badge}`}
                            >
                              {rarStyle.label}
                            </span>
                            <span className="text-xs font-mono text-white tabular-nums">
                              Lv.{mod.level}
                            </span>
                          </div>
                        </div>
                      </div>

                      <span className="font-mono text-sm font-medium text-emerald-300 tabular-nums shrink-0">
                        +{getModuleEffectValue(mod)}%
                      </span>
                    </div>

                    <p className="text-xs text-[var(--p-muted)] mt-2 leading-snug">
                      {tpl.shortDesc}
                    </p>
                  </div>

                  <div className="space-y-2 pt-2 border-t border-[var(--line)]">
                    {isEquipped && (
                      <div className="text-[11px] font-mono text-[var(--p-accent)]">
                        Equipped in Slot {equippedSlot + 1}
                      </div>
                    )}

                    <div className="flex items-center gap-2">
                      {isEquipped ? (
                        <button
                          type="button"
                          onClick={() => {
                            sfx.playClick();
                            onUpdateSave((prev) =>
                              equipModule(prev, equippedSlot, null),
                            );
                          }}
                          className="ui-btn-secondary ui-btn-sm flex-1"
                        >
                          Unequip
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            const target = pickTargetSlot();
                            sfx.playClick();
                            onUpdateSave((prev) =>
                              equipModule(prev, target, mod.uid),
                            );
                          }}
                          className="ui-btn-primary ui-btn-sm flex-1"
                        >
                          {save.equippedModuleUids.includes(null)
                            ? 'Equip'
                            : `Slot ${selectedSlot + 1}`}
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={save.credits < upgradeCost}
                        onClick={() => {
                          sfx.playUpgrade();
                          onUpdateSave((prev) => upgradeModule(prev, mod.uid));
                        }}
                        className="ui-btn-secondary ui-btn-sm font-mono text-amber-300 tabular-nums"
                      >
                        <ArrowUpCircle className="w-3.5 h-3.5" />
                        <Coins className="w-3 h-3" />
                        {upgradeCost}
                      </button>

                      {canFuseThis && mod.rarity !== 'legendary' && (
                        <button
                          type="button"
                          title="Fuse 3 copies to next rarity"
                          onClick={() => {
                            sfx.playEvolve();
                            onUpdateSave((prev) =>
                              fuseModules(prev, mod.templateId, mod.rarity),
                            );
                          }}
                          className="ui-btn-primary ui-btn-sm px-2.5"
                        >
                          Fuse 3×
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
