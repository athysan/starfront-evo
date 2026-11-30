import { useState } from 'react';
import {
  ArrowRight,
  ArrowUpCircle,
  Check,
  Coins,
  GitBranch,
  Lock,
  Sparkles,
  Unlock,
  Zap,
} from 'lucide-react';
import { computeFleetBonuses } from '../data/modules';
import {
  getShipNode,
  getShipStats,
  getShipUpgradeCost,
  SHIP_CLASS_ORDER,
  SHIP_UNLOCK_COSTS,
} from '../data/ships';
import { sfx } from '../engine/audio';
import { ShipPreviewCanvas } from '../renderer/ShipPreviewCanvas';
import {
  computeEvolutionProgress,
  evolveShipClass,
  switchShipBranch,
  unlockShipClass,
  upgradeShipClass,
} from '../state/progression';
import type {
  EvolutionBranch,
  EvolutionTier,
  SaveState,
  ShipAbilityTag,
  ShipClassId,
} from '../types/game';

interface FleetEvolutionViewProps {
  save: SaveState;
  onUpdateSave: (updater: (prev: SaveState) => SaveState) => void;
}

const ABILITY_LABELS: Record<ShipAbilityTag, { label: string; desc: string }> =
  {
    crit_burst: { label: 'Crit burst', desc: '2.0x critical energy strikes' },
    mini_drones: {
      label: 'Mini drones',
      desc: 'Launches allied assault drones',
    },
    pierce_laser: {
      label: 'Pierce laser',
      desc: 'Beam pierces up to 3 targets',
    },
    rapid_vulcan: {
      label: 'Rapid vulcan',
      desc: 'Double-bolt rotary salvos',
    },
    shield_pulse: {
      label: 'Shield pulse',
      desc: 'Restores nearby ally shields',
    },
    gravity_ram: {
      label: 'Gravity ram',
      desc: 'Knocks enemies back + tank bonus',
    },
    splash_cluster: {
      label: 'Cluster splash',
      desc: 'Explosive AoE detonation',
    },
    cryo_slow: {
      label: 'Cryo slow',
      desc: 'Chills enemy speed & fire rate',
    },
    repair_beam: { label: 'Repair beam', desc: 'Restores damaged ally hull' },
    barrier_aura: {
      label: 'Barrier aura',
      desc: 'Projects shields onto nearby allies',
    },
    overclock_aura: {
      label: 'Overclock aura',
      desc: 'Boosts nearby ally speed & fire rate',
    },
    siege_beam: {
      label: 'Siege beam',
      desc: '1.5x damage vs Enemy Stronghold',
    },
    chain_lightning: {
      label: 'Chain lightning',
      desc: 'Arcs across 3 nearby targets',
    },
  };

const CLASS_TITLES: Record<ShipClassId, string> = {
  scout: 'Scout',
  fighter: 'Fighter',
  corvette: 'Corvette',
  frigate: 'Frigate',
  support: 'Support',
  gunship: 'Gunship',
};

function formatTierTag(tier: EvolutionTier, branch: EvolutionBranch): string {
  if (tier <= 2) return `T${tier}`;
  return `T${tier}-${branch}`;
}

export function FleetEvolutionView({
  save,
  onUpdateSave,
}: FleetEvolutionViewProps) {
  const [selectedClass, setSelectedClass] = useState<ShipClassId>('scout');
  const [inspectedKey, setInspectedKey] = useState<{
    tier: EvolutionTier;
    branch: EvolutionBranch;
  } | null>(null);

  const bonuses = computeFleetBonuses(save);
  const evoInfo = computeEvolutionProgress(save);
  const progress = save.ships[selectedClass];

  const activeNode = getShipNode(selectedClass, progress.tier, progress.branch);
  const inspectedNode = inspectedKey
    ? getShipNode(selectedClass, inspectedKey.tier, inspectedKey.branch)
    : activeNode;

  const inspectedStats = getShipStats(
    selectedClass,
    {
      ...progress,
      tier: inspectedNode.tier,
      branch: inspectedNode.branch,
    },
    bonuses,
  );

  const upgradeCost = getShipUpgradeCost(progress.upgradeLevel);
  const canAffordUpgrade = progress.unlocked && save.credits >= upgradeCost;

  const unlockCost = SHIP_UNLOCK_COSTS[selectedClass];
  const stageReqMet = save.highestUnlockedStage >= unlockCost.stageReq;
  const canAffordUnlock =
    !progress.unlocked &&
    stageReqMet &&
    save.credits >= unlockCost.credits &&
    save.evoCores >= unlockCost.cores;

  const t1 = getShipNode(selectedClass, 1, 'base');
  const t2 = getShipNode(selectedClass, 2, 'base');
  const t3A = getShipNode(selectedClass, 3, 'A');
  const t4A = getShipNode(selectedClass, 4, 'A');
  const t3B = getShipNode(selectedClass, 3, 'B');
  const t4B = getShipNode(selectedClass, 4, 'B');

  const isNodeActive = (
    tier: EvolutionTier,
    branch: EvolutionBranch,
  ): boolean =>
    progress.unlocked && progress.tier === tier && progress.branch === branch;

  const isNodeUnlocked = (
    tier: EvolutionTier,
    branch: EvolutionBranch,
  ): boolean => {
    if (!progress.unlocked) return false;
    if (tier <= 2) return progress.tier >= tier;
    if (tier === 3) {
      return (
        progress.tier >= 3 &&
        progress.unlockedBranches.includes(branch as 'A' | 'B')
      );
    }
    return (
      progress.tier === 4 &&
      progress.unlockedBranches.includes(branch as 'A' | 'B')
    );
  };

  const handleSelectClass = (classId: ShipClassId) => {
    sfx.playClick();
    setSelectedClass(classId);
    setInspectedKey(null);
  };

  const renderTreeNode = (
    node: ReturnType<typeof getShipNode>,
    label: string,
  ) => {
    const active = isNodeActive(node.tier, node.branch);
    const unlockedNode = isNodeUnlocked(node.tier, node.branch);
    const isInspected =
      inspectedNode.tier === node.tier && inspectedNode.branch === node.branch;

    return (
      <button
        key={node.id}
        type="button"
        onClick={() => {
          sfx.playClick();
          setInspectedKey({ tier: node.tier, branch: node.branch });
        }}
        className={`ui-card-interactive p-2.5 flex flex-col items-center text-center cursor-pointer ${
          active
            ? 'border-[var(--p-action)] bg-[var(--p-bg)]'
            : isInspected
              ? 'border-amber-400 bg-[var(--p-bg)]'
              : unlockedNode
                ? 'border-emerald-500/45 bg-[var(--p-bg)]'
                : 'bg-[var(--p-bg)] opacity-70 hover:opacity-100'
        }`}
      >
        <div className="w-full flex items-center justify-between gap-1 text-[10px] font-mono">
          <span
            className="px-1.5 py-0.5 rounded"
            style={{
              backgroundColor: `${node.accentColor}1f`,
              color: node.accentColor,
            }}
          >
            {label}
          </span>
          {active ? (
            <span className="px-1.5 py-0.5 rounded bg-[var(--p-action)] text-[var(--p-action-ink)] font-medium">
              Active
            </span>
          ) : unlockedNode ? (
            <Check className="w-3.5 h-3.5 text-emerald-400" />
          ) : (
            <Lock className="w-3 h-3 text-[var(--p-muted)]" />
          )}
        </div>

        <div className="my-1.5">
          <ShipPreviewCanvas
            classId={node.classId}
            tier={node.tier}
            branch={node.branch}
            width={70}
            height={44}
            animate={active || isInspected}
          />
        </div>

        <div className="font-display text-xs font-medium text-white leading-tight line-clamp-1">
          {node.name}
        </div>
        {node.tier > 1 && !unlockedNode && (
          <div className="mt-1 text-[10px] font-mono text-amber-300 tabular-nums">
            {node.evolveCostCredits} Cr · {node.evolveCostCores} C
          </div>
        )}
      </button>
    );
  };

  const activeBranchAB: 'A' | 'B' = progress.branch === 'B' ? 'B' : 'A';
  const otherBranch: 'A' | 'B' = activeBranchAB === 'A' ? 'B' : 'A';
  const hasOtherBranch = progress.unlockedBranches.includes(otherBranch);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left Selector: All 6 Ship Classes */}
      <div className="lg:col-span-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-medium text-white">
            Fleet hull classes
          </h2>
          <span className="text-xs font-mono text-[var(--p-accent)] tabular-nums">
            Evo {evoInfo.pct}% ({evoInfo.unlockedForms}/{evoInfo.totalForms})
          </span>
        </div>

        <div className="space-y-2">
          {SHIP_CLASS_ORDER.map((classId, idx) => {
            const p = save.ships[classId];
            const node = getShipNode(classId, p.tier, p.branch);
            const cost = SHIP_UNLOCK_COSTS[classId];
            const isSelected = selectedClass === classId;

            return (
              <div
                key={classId}
                role="button"
                tabIndex={0}
                onClick={() => handleSelectClass(classId)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleSelectClass(classId);
                  }
                }}
                className={`ui-card-interactive p-3 flex items-center justify-between gap-3 cursor-pointer ${
                  isSelected
                    ? 'border-[var(--p-action)] bg-[var(--p-bg)]'
                    : p.unlocked
                      ? ''
                      : 'opacity-70'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="relative rounded-lg bg-[var(--p-bg)] border border-[var(--line)] p-1 shrink-0">
                    <ShipPreviewCanvas
                      classId={classId}
                      tier={p.tier}
                      branch={p.branch}
                      width={68}
                      height={44}
                      animate={isSelected && p.unlocked}
                    />
                    <span className="absolute -top-1.5 -left-1.5 w-5 h-5 rounded bg-[var(--p-surface)] border border-[var(--line-strong)] text-[10px] font-mono text-[var(--p-muted)] flex items-center justify-center">
                      {idx + 1}
                    </span>
                  </div>

                  <div className="min-w-0">
                    <div className="font-display text-sm font-medium text-white truncate">
                      {node.name}
                    </div>
                    <div className="text-xs text-[var(--p-muted)] truncate">
                      {CLASS_TITLES[classId]} · {node.roleLabel}
                    </div>
                    {p.unlocked ? (
                      <div className="flex items-center gap-1.5 mt-1">
                        <span
                          className="px-1.5 py-0.5 rounded text-[10px] font-mono"
                          style={{
                            backgroundColor: `${node.accentColor}1f`,
                            color: node.accentColor,
                          }}
                        >
                          {formatTierTag(p.tier, p.branch)}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-[var(--p-bg)] border border-[var(--line)] text-[10px] font-mono text-[var(--p-accent)] tabular-nums">
                          Lv.{p.upgradeLevel}
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 mt-1 text-[11px] font-mono text-amber-300 tabular-nums">
                        <Lock className="w-3 h-3 text-rose-400" />
                        <span>
                          {cost.credits} Cr
                          {cost.cores > 0 ? ` · ${cost.cores} C` : ''}
                        </span>
                        {save.highestUnlockedStage < cost.stageReq && (
                          <span className="text-rose-300">
                            (Stg {cost.stageReq})
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {!p.unlocked && (
                  <button
                    type="button"
                    disabled={
                      save.highestUnlockedStage < cost.stageReq ||
                      save.credits < cost.credits ||
                      save.evoCores < cost.cores
                    }
                    onClick={(e) => {
                      e.stopPropagation();
                      sfx.playEvolve();
                      onUpdateSave((prev) => unlockShipClass(prev, classId));
                    }}
                    className="ui-btn-primary ui-btn-sm shrink-0"
                  >
                    Unlock
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Right Detail View: Interactive Branching Evolution Tree + Stats */}
      <div className="lg:col-span-8 space-y-4">
        <div className="ui-panel p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <GitBranch className="w-4 h-4 text-[var(--p-accent)]" />
              <h3 className="font-display text-base font-medium text-white">
                {CLASS_TITLES[selectedClass]} evolution matrix
              </h3>
            </div>
            <span className="text-xs font-mono text-[var(--p-muted)]">
              Select a node to inspect stats and systems
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-11 gap-2 items-center">
            <div className="md:col-span-2">{renderTreeNode(t1, 'Tier 1')}</div>

            <div className="hidden md:flex justify-center text-[var(--p-muted)]">
              <ArrowRight className="w-4 h-4" />
            </div>

            <div className="md:col-span-2">{renderTreeNode(t2, 'Tier 2')}</div>

            <div className="hidden md:flex flex-col items-center justify-around h-36 text-[var(--p-muted)]">
              <ArrowRight className="w-4 h-4 -rotate-12" />
              <ArrowRight className="w-4 h-4 rotate-12" />
            </div>

            <div className="md:col-span-5 grid grid-cols-2 gap-2.5">
              {renderTreeNode(t3A, 'Branch A · T3')}
              {renderTreeNode(t4A, 'Apex A · T4')}
              {renderTreeNode(t3B, 'Branch B · T3')}
              {renderTreeNode(t4B, 'Apex B · T4')}
            </div>
          </div>
        </div>

        {/* Inspected Node Stats & Progression Controls */}
        <div className="ui-panel p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="ui-panel-flat p-2">
                <ShipPreviewCanvas
                  classId={inspectedNode.classId}
                  tier={inspectedNode.tier}
                  branch={inspectedNode.branch}
                  width={96}
                  height={64}
                  animate
                />
              </div>

              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="px-2 py-0.5 rounded text-xs font-mono"
                    style={{
                      backgroundColor: `${inspectedNode.accentColor}1f`,
                      color: inspectedNode.accentColor,
                    }}
                  >
                    {formatTierTag(inspectedNode.tier, inspectedNode.branch)}
                  </span>
                  <span className="text-xs font-mono text-[var(--p-muted)]">
                    {inspectedNode.roleLabel}
                  </span>
                  {isNodeActive(inspectedNode.tier, inspectedNode.branch) ? (
                    <span className="px-2 py-0.5 rounded bg-[var(--p-action)] text-[var(--p-action-ink)] text-[11px] font-mono font-medium">
                      Active form
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded bg-amber-400/15 border border-amber-400/40 text-amber-300 text-[11px] font-mono">
                      Preview
                    </span>
                  )}
                </div>

                <h3 className="font-display text-2xl font-medium text-white mt-1">
                  {inspectedNode.name}
                </h3>
                <p className="text-xs text-[var(--p-muted)] max-w-xl mt-0.5">
                  {inspectedNode.description}
                </p>
              </div>
            </div>

            {progress.unlocked && (
              <div className="text-right">
                <div className="text-[11px] font-mono text-[var(--p-muted)]">
                  Hull level
                </div>
                <div className="font-mono text-2xl font-medium text-[var(--p-accent)] tabular-nums">
                  Lv.{progress.upgradeLevel}
                </div>
              </div>
            )}
          </div>

          {/* Ability Pills */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-mono text-[var(--p-muted)] mr-1">
              Systems:
            </span>
            {inspectedStats.abilities.length === 0 ? (
              <span className="px-2.5 py-1 rounded bg-[var(--p-bg)] border border-[var(--line)] text-xs font-mono text-[var(--p-muted)]">
                Standard Pulse Battery
              </span>
            ) : (
              inspectedStats.abilities.map((ab) => {
                const info = ABILITY_LABELS[ab];
                return (
                  <span
                    key={ab}
                    title={info.desc}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[var(--p-bg)] border border-[var(--line-strong)] text-xs font-mono text-white"
                  >
                    <Zap className="w-3 h-3 text-[var(--p-accent)]" />
                    <span>{info.label}</span>
                    <span className="text-[var(--p-muted)] hidden sm:inline">
                      — {info.desc}
                    </span>
                  </span>
                );
              })
            )}
          </div>

          {/* Live Combat Stats Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {[
              {
                label: 'Hull HP',
                val: inspectedStats.hp.toLocaleString(),
                tone: 'text-emerald-300',
              },
              {
                label: 'Shield',
                val: inspectedStats.shield.toLocaleString(),
                tone: 'text-sky-300',
              },
              {
                label: 'Damage / shot',
                val: inspectedStats.damage.toLocaleString(),
                tone: 'text-amber-300',
              },
              {
                label: 'Est. DPS',
                val: Math.round(
                  inspectedStats.damage * inspectedStats.attackRate,
                ).toLocaleString(),
                tone: 'text-white',
              },
              {
                label: 'Fire rate',
                val: `${inspectedStats.attackRate}/s`,
                tone: 'text-white',
              },
              {
                label: 'Range / speed',
                val: `${inspectedStats.range} / ${inspectedStats.speed}`,
                tone: 'text-white',
              },
              {
                label: 'Deploy cost',
                val: `${inspectedStats.energyCost} EN`,
                tone: 'text-[var(--p-accent)]',
              },
              {
                label: 'Cooldown / crit',
                val: `${inspectedStats.cooldown}s · ${Math.round(
                  inspectedStats.critChance * 100,
                )}%`,
                tone: 'text-rose-300',
              },
            ].map((stat) => (
              <div key={stat.label} className="ui-panel-flat px-3 py-2">
                <div className="text-[11px] font-mono text-[var(--p-muted)]">
                  {stat.label}
                </div>
                <div
                  className={`font-mono text-sm font-medium tabular-nums mt-0.5 ${stat.tone}`}
                >
                  {stat.val}
                </div>
              </div>
            ))}
          </div>

          {/* Action Bar */}
          {!progress.unlocked ? (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--line)]">
              <div className="text-xs text-[var(--p-muted)]">
                {stageReqMet ? (
                  <span>
                    Ready to commission this hull class into your active fleet.
                  </span>
                ) : (
                  <span className="text-rose-300">
                    Clear Stage {unlockCost.stageReq - 1} to unlock{' '}
                    {CLASS_TITLES[selectedClass]} blueprint.
                  </span>
                )}
              </div>
              <button
                type="button"
                disabled={!canAffordUnlock}
                onClick={() => {
                  sfx.playEvolve();
                  onUpdateSave((prev) => unlockShipClass(prev, selectedClass));
                }}
                className="ui-btn-primary"
              >
                <Unlock className="w-4 h-4" />
                <span>
                  Unlock ({unlockCost.credits} Cr
                  {unlockCost.cores > 0 ? ` · ${unlockCost.cores} C` : ''})
                </span>
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--line)]">
              <button
                type="button"
                disabled={!canAffordUpgrade}
                onClick={() => {
                  sfx.playUpgrade();
                  onUpdateSave((prev) => upgradeShipClass(prev, selectedClass));
                }}
                className="ui-btn-primary"
              >
                <ArrowUpCircle className="w-4 h-4" />
                <span>
                  Upgrade Lv.{progress.upgradeLevel} → {progress.upgradeLevel + 1}
                </span>
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-black/15 font-mono text-xs tabular-nums">
                  <Coins className="w-3 h-3" /> {upgradeCost}
                </span>
              </button>

              <div className="flex flex-wrap items-center gap-2">
                {progress.tier === 1 && (
                  <button
                    type="button"
                    disabled={
                      save.credits < t2.evolveCostCredits ||
                      save.evoCores < t2.evolveCostCores
                    }
                    onClick={() => {
                      sfx.playEvolve();
                      setInspectedKey(null);
                      onUpdateSave((prev) =>
                        evolveShipClass(prev, selectedClass),
                      );
                    }}
                    className="ui-btn-secondary"
                  >
                    <Sparkles className="w-4 h-4 text-[var(--p-accent)]" />
                    <span>
                      Evolve T2 ({t2.name}) · {t2.evolveCostCredits} Cr /{' '}
                      {t2.evolveCostCores} C
                    </span>
                  </button>
                )}

                {progress.tier === 2 && (
                  <>
                    <button
                      type="button"
                      disabled={
                        save.credits < t3A.evolveCostCredits ||
                        save.evoCores < t3A.evolveCostCores
                      }
                      onClick={() => {
                        sfx.playEvolve();
                        setInspectedKey(null);
                        onUpdateSave((prev) =>
                          evolveShipClass(prev, selectedClass, 'A'),
                        );
                      }}
                      className="ui-btn-secondary ui-btn-sm"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                      <span>
                        Evolve A: {t3A.name} ({t3A.evolveCostCredits} Cr /{' '}
                        {t3A.evolveCostCores} C)
                      </span>
                    </button>
                    <button
                      type="button"
                      disabled={
                        save.credits < t3B.evolveCostCredits ||
                        save.evoCores < t3B.evolveCostCores
                      }
                      onClick={() => {
                        sfx.playEvolve();
                        setInspectedKey(null);
                        onUpdateSave((prev) =>
                          evolveShipClass(prev, selectedClass, 'B'),
                        );
                      }}
                      className="ui-btn-secondary ui-btn-sm"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-[var(--p-accent)]" />
                      <span>
                        Evolve B: {t3B.name} ({t3B.evolveCostCredits} Cr /{' '}
                        {t3B.evolveCostCores} C)
                      </span>
                    </button>
                  </>
                )}

                {progress.tier === 3 && (
                  <>
                    {(() => {
                      const t4Next = activeBranchAB === 'A' ? t4A : t4B;
                      return (
                        <button
                          type="button"
                          disabled={
                            save.credits < t4Next.evolveCostCredits ||
                            save.evoCores < t4Next.evolveCostCores
                          }
                          onClick={() => {
                            sfx.playEvolve();
                            setInspectedKey(null);
                            onUpdateSave((prev) =>
                              evolveShipClass(
                                prev,
                                selectedClass,
                                activeBranchAB,
                              ),
                            );
                          }}
                          className="ui-btn-primary ui-btn-sm"
                        >
                          <Sparkles className="w-4 h-4" />
                          <span>
                            Evolve Apex ({t4Next.name}) ·{' '}
                            {t4Next.evolveCostCredits} Cr /{' '}
                            {t4Next.evolveCostCores} C
                          </span>
                        </button>
                      );
                    })()}

                    {hasOtherBranch ? (
                      <button
                        type="button"
                        onClick={() => {
                          sfx.playClick();
                          setInspectedKey(null);
                          onUpdateSave((prev) =>
                            switchShipBranch(prev, selectedClass, otherBranch),
                          );
                        }}
                        className="ui-btn-secondary ui-btn-sm"
                      >
                        Switch branch {otherBranch}
                      </button>
                    ) : (
                      (() => {
                        const altNode = otherBranch === 'A' ? t3A : t3B;
                        return (
                          <button
                            type="button"
                            disabled={
                              save.credits < altNode.evolveCostCredits ||
                              save.evoCores < altNode.evolveCostCores
                            }
                            onClick={() => {
                              sfx.playEvolve();
                              setInspectedKey(null);
                              onUpdateSave((prev) =>
                                evolveShipClass(
                                  prev,
                                  selectedClass,
                                  otherBranch,
                                ),
                              );
                            }}
                            className="ui-btn-secondary ui-btn-sm"
                          >
                            Unlock branch {otherBranch} (
                            {altNode.evolveCostCredits} Cr /{' '}
                            {altNode.evolveCostCores} C)
                          </button>
                        );
                      })()
                    )}
                  </>
                )}

                {progress.tier === 4 && (
                  <>
                    <span className="px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-400/40 text-emerald-300 font-mono text-xs">
                      Apex tier maxed
                    </span>
                    {hasOtherBranch ? (
                      <button
                        type="button"
                        onClick={() => {
                          sfx.playClick();
                          setInspectedKey(null);
                          onUpdateSave((prev) =>
                            switchShipBranch(prev, selectedClass, otherBranch),
                          );
                        }}
                        className="ui-btn-secondary ui-btn-sm"
                      >
                        Switch to Apex {otherBranch}
                      </button>
                    ) : (
                      (() => {
                        const altNode = otherBranch === 'A' ? t3A : t3B;
                        return (
                          <button
                            type="button"
                            disabled={
                              save.credits < altNode.evolveCostCredits ||
                              save.evoCores < altNode.evolveCostCores
                            }
                            onClick={() => {
                              sfx.playEvolve();
                              setInspectedKey(null);
                              onUpdateSave((prev) =>
                                evolveShipClass(
                                  prev,
                                  selectedClass,
                                  otherBranch,
                                ),
                              );
                            }}
                            className="ui-btn-secondary ui-btn-sm"
                          >
                            Unlock branch {otherBranch} (
                            {altNode.evolveCostCredits} Cr /{' '}
                            {altNode.evolveCostCores} C)
                          </button>
                        );
                      })()
                    )}
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
