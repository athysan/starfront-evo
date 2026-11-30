import { useMemo, useState } from 'react';
import {
  Clock,
  Coins,
  Crosshair,
  Infinity as InfinityIcon,
  Lock,
  Play,
  Shield,
  Skull,
  Sparkles,
  Star,
} from 'lucide-react';
import { RARITY_COLORS } from '../data/modules';
import { ENEMY_SPECS, SECTORS, STAGES } from '../data/stages';
import { sfx } from '../engine/audio';
import { ShipPreviewCanvas } from '../renderer/ShipPreviewCanvas';
import { computeFleetPower } from '../state/progression';
import type {
  EnemyArchetypeId,
  FactionId,
  SaveState,
  SectorId,
  StageSpec,
} from '../types/game';

interface StarMapViewProps {
  save: SaveState;
  onLaunchBattle: (stageOrEndless: StageSpec | 'endless') => void;
}

const FACTION_LABELS: Record<
  FactionId | 'mixed',
  { name: string; badge: string }
> = {
  pirates: {
    name: 'Rust Raiders',
    badge: 'border-amber-400/40 text-amber-300 bg-amber-500/10',
  },
  bioswarm: {
    name: 'Bio-Swarm',
    badge: 'border-rose-400/40 text-rose-300 bg-rose-500/10',
  },
  imperial: {
    name: 'Imperial Armada',
    badge: 'border-sky-400/40 text-sky-300 bg-sky-500/10',
  },
  mixed: {
    name: 'All Hostile Factions',
    badge: 'border-[#93f1f7]/40 text-[#93f1f7] bg-[#93f1f7]/10',
  },
};

function formatDuration(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function StarMapView({ save, onLaunchBattle }: StarMapViewProps) {
  const initialStage =
    STAGES.find((s) => s.stageNumber === save.highestUnlockedStage) ?? STAGES[0];

  const [selectedSector, setSelectedSector] = useState<SectorId>(
    initialStage.sectorId,
  );
  const [selectedStageId, setSelectedStageId] = useState<string>(initialStage.id);

  const fleetPower = computeFleetPower(save);

  const sectorMeta =
    SECTORS.find((s) => s.id === selectedSector) ?? SECTORS[0];

  const sectorStages = useMemo(
    () =>
      selectedSector === 'endless'
        ? []
        : STAGES.filter((s) => s.sectorId === selectedSector),
    [selectedSector],
  );

  const selectedStage = useMemo(() => {
    const found = sectorStages.find((s) => s.id === selectedStageId);
    return found ?? sectorStages[0] ?? STAGES[0];
  }, [sectorStages, selectedStageId]);

  const stageEnemyIds = useMemo(() => {
    if (selectedSector === 'endless') return [];
    const seen = new Set<EnemyArchetypeId>();
    if (selectedStage.bossId) {
      seen.add(selectedStage.bossId);
    }
    for (const wave of selectedStage.waves) {
      seen.add(wave.enemyId);
    }
    return Array.from(seen);
  }, [selectedSector, selectedStage]);

  const handleSelectSector = (sectorId: SectorId) => {
    sfx.playClick();
    setSelectedSector(sectorId);
    if (sectorId !== 'endless') {
      const stagesInSec = STAGES.filter((s) => s.sectorId === sectorId);
      const bestUnlocked = [...stagesInSec]
        .reverse()
        .find((s) => s.stageNumber <= save.highestUnlockedStage);
      setSelectedStageId((bestUnlocked ?? stagesInSec[0]).id);
    }
  };

  const endlessUnlocked = save.highestUnlockedStage >= 3;
  const isSelectedStageLocked =
    selectedStage.stageNumber > save.highestUnlockedStage;

  const powerRatio =
    selectedStage.recommendedPower > 0
      ? fleetPower / selectedStage.recommendedPower
      : 1;
  const readiness =
    powerRatio >= 1.1
      ? {
          label: 'Optimal',
          cls: 'border-emerald-400/45 text-emerald-300 bg-emerald-500/10',
        }
      : powerRatio >= 0.85
        ? {
            label: 'Ready',
            cls: 'border-[#93f1f7]/45 text-[#93f1f7] bg-[#93f1f7]/10',
          }
        : {
            label: 'High risk',
            cls: 'border-rose-400/45 text-rose-300 bg-rose-500/10',
          };

  return (
    <div className="space-y-5">
      {/* Sector Selector Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {SECTORS.map((sec) => {
          const isActive = selectedSector === sec.id;
          const isLocked = save.highestUnlockedStage < sec.unlockStageReq;
          const secStages =
            sec.id === 'endless'
              ? []
              : STAGES.filter((s) => s.sectorId === sec.id);
          const secStars = secStages.reduce(
            (sum, st) => sum + (save.stageStars[st.id] ?? 0),
            0,
          );

          return (
            <button
              key={sec.id}
              type="button"
              onClick={() => handleSelectSector(sec.id)}
              className={`ui-card-interactive text-left p-4 cursor-pointer ${
                isActive ? 'border-[var(--p-action)]' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span
                  className="text-[11px] font-mono px-2 py-0.5 rounded border"
                  style={{
                    color: sec.accentColor,
                    borderColor: `${sec.accentColor}55`,
                    backgroundColor: `${sec.accentColor}14`,
                  }}
                >
                  {sec.id === 'endless' ? 'Endless' : `Sector ${sec.roman}`}
                </span>

                {isLocked ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-mono text-[var(--p-muted)]">
                    <Lock className="w-3 h-3 text-rose-400" /> Stg{' '}
                    {sec.unlockStageReq}
                  </span>
                ) : sec.id === 'endless' ? (
                  <span className="text-[11px] font-mono text-[var(--p-accent)] tabular-nums">
                    Best W{save.endlessBestWave}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] font-mono text-amber-300 tabular-nums">
                    <Star className="w-3 h-3 fill-amber-300 text-amber-300" />
                    {secStars}/15
                  </span>
                )}
              </div>

              <div className="font-display text-base font-medium text-white leading-tight">
                {sec.name}
              </div>
              <div className="text-xs text-[var(--p-muted)] truncate mt-0.5">
                {sec.subtitle}
              </div>
            </button>
          );
        })}
      </div>

      {/* Campaign Sector Stages OR Endless Frontier */}
      {selectedSector === 'endless' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 ui-panel p-5 flex flex-col justify-between gap-5">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-lg bg-[var(--p-bg)] border border-[var(--line)] text-[var(--p-accent)]">
                    <InfinityIcon className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="font-display text-xl font-medium text-white">
                      Endless Frontier
                    </h2>
                    <p className="text-xs text-[var(--p-muted)]">
                      Survive escalating waves across Rust Raiders, Bio-Swarm,
                      and Imperial Armada.
                    </p>
                  </div>
                </div>
                <span
                  className={`px-2.5 py-1 rounded border text-xs font-mono ${FACTION_LABELS.mixed.badge}`}
                >
                  {FACTION_LABELS.mixed.name}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 my-4">
                {(
                  [
                    'pirate_scrap_tank',
                    'swarm_ravager',
                    'imp_rail_cruiser',
                    'boss_solar_dreadnought',
                  ] as EnemyArchetypeId[]
                ).map((enemyId) => {
                  const spec = ENEMY_SPECS[enemyId];
                  return (
                    <div
                      key={enemyId}
                      className="ui-panel-flat p-3 flex flex-col items-center"
                    >
                      <ShipPreviewCanvas
                        enemyId={enemyId}
                        width={84}
                        height={54}
                        animate
                      />
                      <span className="mt-1.5 text-xs font-medium text-white text-center">
                        {spec.name}
                      </span>
                      {spec.isBoss && (
                        <span className="mt-1 px-1.5 py-0.5 rounded bg-rose-500/15 border border-rose-400/40 text-[10px] font-mono text-rose-300">
                          Boss wave
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="ui-panel-flat p-3.5 text-xs text-[var(--p-muted)] space-y-1">
              <div className="font-medium text-white">
                Gauntlet rules &amp; payouts
              </div>
              <p>
                Each wave scales enemy HP, firepower, and bounty energy. Even if
                your Mothership falls, you keep Credits, Evo Cores, and dropped
                Modules scaled to the highest wave reached.
              </p>
            </div>
          </div>

          <div className="ui-panel p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <h3 className="font-display text-lg font-medium text-white">
                Frontier records
              </h3>

              <div className="grid grid-cols-2 gap-3">
                <div className="ui-panel-flat p-3">
                  <div className="text-[11px] font-mono text-[var(--p-muted)]">
                    Best wave
                  </div>
                  <div className="font-mono text-2xl font-medium text-[var(--p-accent)] tabular-nums mt-0.5">
                    {save.endlessBestWave}
                  </div>
                </div>
                <div className="ui-panel-flat p-3">
                  <div className="text-[11px] font-mono text-[var(--p-muted)]">
                    Best time
                  </div>
                  <div className="font-mono text-2xl font-medium text-amber-300 tabular-nums mt-0.5">
                    {formatDuration(save.endlessBestTimeSec)}
                  </div>
                </div>
              </div>

              <div className="ui-panel-flat p-3 space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[var(--p-muted)]">Fleet power</span>
                  <span className="font-mono text-[var(--p-accent)] tabular-nums">
                    {fleetPower.toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[var(--p-muted)]">Scaling loot</span>
                  <span className="font-mono text-emerald-300">
                    Cr · Cores · Modules
                  </span>
                </div>
              </div>
            </div>

            {!endlessUnlocked ? (
              <div className="rounded-lg bg-rose-950/30 border border-rose-500/40 p-3 text-center">
                <div className="inline-flex items-center gap-1.5 text-sm font-medium text-rose-300">
                  <Lock className="w-4 h-4" /> Locked
                </div>
                <p className="text-xs text-rose-200/80 mt-0.5">
                  Clear Stage 2 in Sector I to unlock Endless Frontier.
                </p>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  sfx.playClick();
                  onLaunchBattle('endless');
                }}
                className="ui-btn-primary w-full"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Launch Endless Frontier</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* 5 Connected Stage Nodes */}
          <div className="ui-panel p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="font-display text-lg font-medium text-white">
                  Sector {sectorMeta.roman} — {sectorMeta.name}
                </h2>
                <p className="text-xs text-[var(--p-muted)]">
                  {sectorMeta.subtitle}
                </p>
              </div>
              <span
                className={`px-2.5 py-1 rounded border text-xs font-mono ${
                  FACTION_LABELS[sectorMeta.faction].badge
                }`}
              >
                {FACTION_LABELS[sectorMeta.faction].name}
              </span>
            </div>

            <div className="relative">
              <div className="hidden md:block absolute left-10 right-10 top-1/2 -translate-y-1/2 h-px bg-[var(--line-strong)] z-0" />

              <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3">
                {sectorStages.map((stage) => {
                  const stars = save.stageStars[stage.id] ?? 0;
                  const unlocked = stage.stageNumber <= save.highestUnlockedStage;
                  const isSelected = stage.id === selectedStage.id;

                  return (
                    <button
                      key={stage.id}
                      type="button"
                      onClick={() => {
                        sfx.playClick();
                        setSelectedStageId(stage.id);
                      }}
                      className={`ui-card-interactive p-3 text-left flex flex-col justify-between gap-2 cursor-pointer ${
                        isSelected
                          ? 'border-[var(--p-action)] bg-[var(--p-bg)]'
                          : unlocked
                            ? 'bg-[var(--p-bg)]'
                            : 'bg-[var(--p-bg)] opacity-55'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono text-xs text-[var(--p-accent)]">
                          Stage {sectorMeta.roman}-{stage.indexInSector}
                        </span>
                        {stage.isBossStage ? (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-500/15 border border-rose-400/40 text-[10px] font-mono text-rose-300">
                            <Skull className="w-3 h-3" /> Boss
                          </span>
                        ) : !unlocked ? (
                          <Lock className="w-3.5 h-3.5 text-[var(--p-muted)]" />
                        ) : null}
                      </div>

                      <div className="font-display text-sm font-medium text-white leading-tight">
                        {stage.name}
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-[var(--line)]">
                        <div className="flex items-center gap-0.5">
                          {[1, 2, 3].map((idx) => (
                            <Star
                              key={idx}
                              className={`w-3.5 h-3.5 ${
                                stars >= idx
                                  ? 'text-amber-300 fill-amber-300'
                                  : 'text-zinc-800'
                              }`}
                            />
                          ))}
                        </div>
                        <span className="font-mono text-[11px] text-[var(--p-muted)] tabular-nums">
                          Pwr {stage.recommendedPower}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Selected Stage Detail & Deploy Panel */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Enemy Faction Preview */}
            <div className="lg:col-span-2 ui-panel p-5 flex flex-col justify-between gap-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-mono text-xs text-[var(--p-accent)]">
                      Operation {sectorMeta.roman}-
                      {selectedStage.indexInSector} · Stage{' '}
                      {selectedStage.stageNumber}
                    </span>
                    {selectedStage.isBossStage && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-500/15 border border-rose-400/40 text-[11px] font-mono text-rose-300">
                        <Skull className="w-3.5 h-3.5" /> Boss encounter
                      </span>
                    )}
                  </div>
                  <h3 className="font-display text-2xl font-medium text-white">
                    {selectedStage.name}
                  </h3>
                </div>

                <div className="flex items-center gap-2.5 text-xs font-mono tabular-nums">
                  <div className="px-2.5 py-1.5 rounded-lg bg-[var(--p-bg)] border border-[var(--line)]">
                    <span className="text-[var(--p-muted)]">Stronghold </span>
                    <span className="text-rose-300">
                      {selectedStage.enemyBaseHp.toLocaleString()} HP
                    </span>
                  </div>
                  <div className="px-2.5 py-1.5 rounded-lg bg-[var(--p-bg)] border border-[var(--line)]">
                    <span className="text-[var(--p-muted)]">Turret </span>
                    <span className="text-amber-300">
                      {selectedStage.enemyTurretDps} DPS
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <div className="text-xs font-mono text-[var(--p-muted)] mb-2.5">
                  Hostile signatures ({selectedStage.waves.length} waves)
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {stageEnemyIds.map((enemyId) => {
                    const spec = ENEMY_SPECS[enemyId];
                    return (
                      <div
                        key={enemyId}
                        className={`ui-panel-flat p-2.5 flex flex-col items-center ${
                          spec.isBoss ? 'border-rose-500/55' : ''
                        }`}
                      >
                        <ShipPreviewCanvas
                          enemyId={enemyId}
                          width={84}
                          height={54}
                          animate
                        />
                        <span className="mt-1.5 text-xs font-medium text-white text-center leading-tight">
                          {spec.name}
                        </span>
                        <span className="text-[11px] font-mono text-[var(--p-muted)] tabular-nums mt-0.5">
                          {spec.hp} HP · {spec.damage} DMG
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Readiness, Loot & Deploy CTA */}
            <div className="ui-panel p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-lg font-medium text-white">
                    Tactical briefing
                  </h3>
                  <span
                    className={`px-2 py-0.5 rounded border text-[11px] font-mono ${readiness.cls}`}
                  >
                    {readiness.label}
                  </span>
                </div>

                <div className="ui-panel-flat p-3 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-[var(--p-muted)]">
                      <Shield className="w-3.5 h-3.5 text-[var(--p-accent)]" />
                      Your fleet power
                    </span>
                    <span className="font-mono text-[var(--p-accent)] tabular-nums">
                      {fleetPower.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-[var(--p-muted)]">
                      <Crosshair className="w-3.5 h-3.5 text-amber-300" />
                      Recommended
                    </span>
                    <span className="font-mono text-amber-300 tabular-nums">
                      {selectedStage.recommendedPower.toLocaleString()}
                    </span>
                  </div>
                </div>

                <div className="ui-panel-flat p-3 space-y-2">
                  <div className="text-xs font-mono text-[var(--p-muted)]">
                    Victory rewards
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-amber-500/10 border border-amber-400/35 text-xs font-mono text-amber-300 tabular-nums">
                      <Coins className="w-3.5 h-3.5" /> +
                      {selectedStage.rewardCredits} Cr
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#93f1f7]/10 border border-[#93f1f7]/35 text-xs font-mono text-[#93f1f7] tabular-nums">
                      <Sparkles className="w-3.5 h-3.5" /> +
                      {selectedStage.rewardCores} Cores
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs pt-1.5 border-t border-[var(--line)]">
                    <span className="text-[var(--p-muted)]">Module drop</span>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-emerald-300 tabular-nums">
                        {Math.round(selectedStage.moduleDropChance * 100)}%
                      </span>
                      {selectedStage.guaranteedMinRarity && (
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-medium ${
                            RARITY_COLORS[selectedStage.guaranteedMinRarity]
                              .badge
                          }`}
                        >
                          {selectedStage.guaranteedMinRarity}+
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {isSelectedStageLocked ? (
                <div className="rounded-lg bg-rose-950/30 border border-rose-500/40 p-3 text-center">
                  <div className="inline-flex items-center gap-1.5 text-sm font-medium text-rose-300">
                    <Lock className="w-4 h-4" /> Stage locked
                  </div>
                  <p className="text-xs text-rose-200/80 mt-0.5">
                    Clear Stage {selectedStage.stageNumber - 1} to unlock.
                  </p>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    sfx.playClick();
                    onLaunchBattle(selectedStage);
                  }}
                  className="ui-btn-primary w-full"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Deploy to stage</span>
                </button>
              )}

              <div className="flex items-center justify-center gap-1.5 text-[11px] font-mono text-[var(--p-muted)]">
                <Clock className="w-3.5 h-3.5" />
                <span>3★ condition: Finish with ≥80% Mothership HP</span>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
