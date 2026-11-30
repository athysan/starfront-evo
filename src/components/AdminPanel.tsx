import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Coins,
  Cpu,
  Flame,
  Heart,
  Layers,
  Play,
  Radio,
  RotateCcw,
  Shield,
  Skull,
  Sparkles,
  Swords,
  Terminal,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import {
  MODULE_TEMPLATES,
  RARITY_COLORS,
  RARITY_ORDER,
} from '../data/modules';
import { SUPER_WEAPON_ORDER, SUPER_WEAPONS } from '../data/mothership';
import { getShipNode, SHIP_CLASS_ORDER } from '../data/ships';
import { ENEMY_SPECS, STAGES } from '../data/stages';
import { sfx } from '../engine/audio';
import type { BattleEngine } from '../engine/battleEngine';
import {
  adminAddResources,
  adminApplyPreset,
  adminEquipLegendaryLoadout,
  adminGrantModule,
  adminSetAllShipsMax,
  adminSetMothershipLevels,
  adminSetShipProgress,
  adminSetUnlockedStage,
  computeEvolutionProgress,
  computeLevelProgress,
} from '../state/progression';
import type {
  EnemyArchetypeId,
  EvolutionTier,
  LaneIndex,
  ModuleRarity,
  SaveSlotId,
  SaveState,
  ShipClassId,
  StageSpec,
  SuperWeaponId,
} from '../types/game';

interface AdminPanelProps {
  open: boolean;
  mode: 'modal' | 'battle_drawer';
  save: SaveState;
  activeSlotId: SaveSlotId;
  onClose: () => void;
  onUpdateSave: (updater: (prev: SaveState) => SaveState) => void;
  onLaunchStage: (target: StageSpec | 'endless') => void;
  battleEngineRef?: React.MutableRefObject<BattleEngine | null>;
  onSyncBattleHud?: () => void;
}

type AdminTab = 'levels' | 'fleet' | 'skills' | 'battle';

const ENEMY_IDS = Object.keys(ENEMY_SPECS) as EnemyArchetypeId[];

const SHIP_LABELS: Record<ShipClassId, string> = {
  scout: 'Scout',
  fighter: 'Fighter',
  corvette: 'Corvette',
  frigate: 'Frigate',
  support: 'Support',
  gunship: 'Gunship',
};

export function AdminPanel({
  open,
  mode,
  save,
  activeSlotId,
  onClose,
  onUpdateSave,
  onLaunchStage,
  battleEngineRef,
  onSyncBattleHud,
}: AdminPanelProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>(
    mode === 'battle_drawer' ? 'battle' : 'levels',
  );
  const [grantStarsOnUnlock, setGrantStarsOnUnlock] = useState(true);
  const [modTemplateId, setModTemplateId] = useState<string>(
    MODULE_TEMPLATES[0].templateId,
  );
  const [modRarity, setModRarity] = useState<ModuleRarity>('epic');
  const [modLevel, setModLevel] = useState<number>(3);

  // Battle sandbox controls state
  const [spawnLane, setSpawnLane] = useState<LaneIndex | 'all'>(1);
  const [spawnClass, setSpawnClass] = useState<ShipClassId>('fighter');
  const [spawnEnemy, setSpawnEnemy] = useState<EnemyArchetypeId>('boss_iron_hulk');
  const [cheatTick, setCheatTick] = useState(0);

  const dialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    if (mode === 'battle_drawer' && open) {
      setActiveTab('battle');
    }
  }, [mode, open]);

  // Modal lifecycle with native showModal() + fallback light-dismiss when closedBy missing
  useEffect(() => {
    if (mode !== 'modal') return;
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [mode, open]);

  useEffect(() => {
    if (mode !== 'modal') return;
    const dialog = dialogRef.current;
    if (!dialog) return;

    const onCloseEvent = () => {
      if (open) onClose();
    };
    dialog.addEventListener('close', onCloseEvent);

    if ('closedBy' in HTMLDialogElement.prototype) {
      return () => dialog.removeEventListener('close', onCloseEvent);
    }

    let pressedOutside = false;
    const isOutside = (e: PointerEvent): boolean => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };
    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close();
      }
    };

    dialog.addEventListener('pointerdown', onPointerDown);
    dialog.addEventListener('pointerup', onPointerUp);

    return () => {
      dialog.removeEventListener('close', onCloseEvent);
      dialog.removeEventListener('pointerdown', onPointerDown);
      dialog.removeEventListener('pointerup', onPointerUp);
    };
  }, [mode, open, onClose]);

  const evoInfo = computeEvolutionProgress(save);
  const levelInfo = computeLevelProgress(save);
  const engine = battleEngineRef?.current ?? null;
  const battleLive = Boolean(engine && engine.state.status === 'running');
  // Touch cheatTick so toggle badges re-render immediately
  void cheatTick;

  const runEngineAction = (fn: (eng: BattleEngine) => void) => {
    const eng = battleEngineRef?.current;
    if (!eng) return;
    fn(eng);
    setCheatTick((n) => n + 1);
    onSyncBattleHud?.();
  };

  const isDrawer = mode === 'battle_drawer';

  const tabs: { id: AdminTab; label: string }[] = isDrawer
    ? [
        { id: 'levels', label: 'Levels' },
        { id: 'fleet', label: 'Fleet' },
        { id: 'skills', label: 'Skills' },
        { id: 'battle', label: 'Battle' },
      ]
    : [
        { id: 'levels', label: 'Levels & Presets' },
        { id: 'fleet', label: 'Fleet & Evo' },
        { id: 'skills', label: 'Skills & Modules' },
        { id: 'battle', label: battleLive ? 'Battle Sandbox' : 'Quick Test' },
      ];

  const bodyContent = (
    <div className="flex flex-col h-full min-h-0">
      {/* Header */}
      <div className="shrink-0 flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-[var(--line)] bg-[var(--p-surface)]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[var(--p-bg)] border border-[var(--line-strong)] flex items-center justify-center shrink-0">
            <Terminal className="w-4 h-4 text-[var(--p-accent)]" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2
                id="admin-panel-title"
                className="font-display text-sm sm:text-base font-medium text-white truncate"
              >
                {isDrawer ? 'Admin Sandbox' : 'Admin & QA Control Panel'}
              </h2>
              <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-[var(--p-bg)] border border-[var(--line)] text-[var(--p-accent)] whitespace-nowrap shrink-0">
                Slot 0{activeSlotId}
              </span>
            </div>
            <p className="text-xs font-mono text-[var(--p-muted)] tabular-nums truncate">
              Stage {levelInfo.highestUnlockedStage}/15 · {levelInfo.totalStars}/45★ · Evo{' '}
              {evoInfo.pct}% ({evoInfo.unlockedForms}/{evoInfo.totalForms})
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            sfx.playClick();
            onClose();
          }}
          aria-label="Close Admin Panel"
          className="ui-btn-secondary ui-btn-sm shrink-0"
        >
          <X className="w-4 h-4" />
          <span>Close</span>
        </button>
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Admin sections"
        className="shrink-0 flex items-center gap-1 px-5 border-b border-[var(--line)] bg-[var(--p-bg)] overflow-x-auto"
      >
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => {
              sfx.playClick();
              setActiveTab(tab.id);
            }}
            className="ui-tab-nav"
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-5 bg-[var(--p-bg)]">
        {/* ================= TAB 1: LEVELS & PRESETS ================= */}
        {activeTab === 'levels' && (
          <div className="space-y-5">
            {/* Presets */}
            <section className="ui-panel p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-sm font-medium text-white">
                    Test Save Presets
                  </h3>
                  <p className="text-xs text-[var(--p-muted)]">
                    Instantly configure Slot 0{activeSlotId} to test early, mid, or endgame content.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    sfx.playClick();
                    onUpdateSave((prev) => adminApplyPreset(prev, 'starter'));
                  }}
                  className="ui-btn-secondary justify-between text-left px-3.5 py-2.5 h-auto"
                >
                  <div>
                    <div className="text-xs font-medium text-white">Starter Fleet</div>
                    <div className="text-[11px] font-mono text-[var(--p-muted)] whitespace-nowrap">
                      Stage 1 · T1 · 180 Cr
                    </div>
                  </div>
                  <RotateCcw className="w-3.5 h-3.5 text-[var(--p-muted)] shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    sfx.playUpgrade();
                    onUpdateSave((prev) => adminApplyPreset(prev, 'midgame'));
                  }}
                  className="ui-btn-secondary justify-between text-left px-3.5 py-2.5 h-auto"
                >
                  <div>
                    <div className="text-xs font-medium text-white">Mid-Game Ops</div>
                    <div className="text-[11px] font-mono text-[var(--p-muted)] whitespace-nowrap">
                      Stage 8 · T2/3 · 2.4k Cr
                    </div>
                  </div>
                  <Layers className="w-3.5 h-3.5 text-[var(--p-accent)] shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    sfx.playEvolve();
                    onUpdateSave((prev) => adminApplyPreset(prev, 'apex_max'));
                  }}
                  className="ui-btn-primary justify-between text-left px-3.5 py-2.5 h-auto"
                >
                  <div>
                    <div className="text-xs font-medium">Apex Max (100% Evo)</div>
                    <div className="text-[11px] font-mono opacity-80">
                      All 15 Stages · T4 Lv.10
                    </div>
                  </div>
                  <Sparkles className="w-4 h-4 shrink-0" />
                </button>
              </div>
            </section>

            {/* Progression & Stars */}
            <section className="ui-panel p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-sm font-medium text-white">
                    Campaign Unlock &amp; Stars
                  </h3>
                  <p className="text-xs font-mono text-[var(--p-muted)] tabular-nums">
                    Unlocked up to Stage {save.highestUnlockedStage} / 15 · {levelInfo.totalStars} / 45 Stars
                  </p>
                </div>
                <label className="inline-flex items-center gap-2 text-xs text-[var(--p-muted)] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={grantStarsOnUnlock}
                    onChange={(e) => setGrantStarsOnUnlock(e.target.checked)}
                    className="accent-[#93f1f7] w-3.5 h-3.5"
                  />
                  Grant 3★ on cleared stages
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    sfx.playUpgrade();
                    onUpdateSave((prev) =>
                      adminSetUnlockedStage(
                        prev,
                        Math.min(15, prev.highestUnlockedStage + 1),
                        grantStarsOnUnlock,
                      ),
                    );
                  }}
                  className="ui-btn-secondary ui-btn-sm"
                >
                  +1 Stage
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sfx.playUpgrade();
                    onUpdateSave((prev) =>
                      adminSetUnlockedStage(prev, 6, grantStarsOnUnlock),
                    );
                  }}
                  className="ui-btn-secondary ui-btn-sm"
                >
                  Unlock Sector II (Stg 6)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sfx.playUpgrade();
                    onUpdateSave((prev) =>
                      adminSetUnlockedStage(prev, 11, grantStarsOnUnlock),
                    );
                  }}
                  className="ui-btn-secondary ui-btn-sm"
                >
                  Unlock Sector III (Stg 11)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sfx.playEvolve();
                    onUpdateSave((prev) => adminSetUnlockedStage(prev, 15, true));
                  }}
                  className="ui-btn-primary ui-btn-sm"
                >
                  <Trophy className="w-3.5 h-3.5" />
                  Unlock All 15 + 45★
                </button>
              </div>
            </section>

            {/* Quick Launch Any Stage */}
            <section className="ui-panel p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-sm font-medium text-white">
                    Direct Stage Launcher
                  </h3>
                  <p className="text-xs text-[var(--p-muted)]">
                    Jump directly into any stage or boss encounter for instant testing.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    sfx.playClick();
                    onClose();
                    onLaunchStage('endless');
                  }}
                  className="ui-btn-primary ui-btn-sm"
                >
                  <Play className="w-3.5 h-3.5" />
                  Launch Endless
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
                {STAGES.map((stage) => {
                  const stars = save.stageStars[stage.id] ?? 0;
                  return (
                    <button
                      key={stage.id}
                      type="button"
                      onClick={() => {
                        sfx.playClick();
                        onClose();
                        onLaunchStage(stage);
                      }}
                      className={`ui-card-interactive p-2.5 text-left cursor-pointer ${
                        stage.isBossStage ? 'border-rose-500/45' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] font-mono">
                        <span className="text-[var(--p-accent)]">
                          S{stage.stageNumber}
                        </span>
                        {stage.isBossStage ? (
                          <span className="text-rose-400 flex items-center gap-0.5">
                            <Skull className="w-3 h-3" /> Boss
                          </span>
                        ) : (
                          <span className="text-amber-300 tabular-nums">
                            {stars}★
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-medium text-white truncate mt-1">
                        {stage.name}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {/* ================= TAB 2: FLEET & EVOLUTION ================= */}
        {activeTab === 'fleet' && (
          <div className="space-y-4">
            {/* Economy & Bulk Actions */}
            <section className="ui-panel p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-sm font-medium text-white">
                    Economy &amp; Bulk Fleet Controls
                  </h3>
                  <p className="text-xs font-mono text-[var(--p-muted)] tabular-nums">
                    {save.credits.toLocaleString()} Cr · {save.evoCores.toLocaleString()} Cores · Evo {evoInfo.pct}%
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    sfx.playEvolve();
                    onUpdateSave((prev) => adminSetAllShipsMax(prev));
                  }}
                  className="ui-btn-primary ui-btn-sm"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Max All Ships (T4 Lv.10)
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    sfx.playUpgrade();
                    onUpdateSave((prev) => adminAddResources(prev, 1000, 0));
                  }}
                  className="ui-btn-secondary ui-btn-sm"
                >
                  <Coins className="w-3.5 h-3.5 text-amber-300" />
                  +1,000 Cr
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sfx.playUpgrade();
                    onUpdateSave((prev) => adminAddResources(prev, 10000, 0));
                  }}
                  className="ui-btn-secondary ui-btn-sm"
                >
                  <Coins className="w-3.5 h-3.5 text-amber-300" />
                  +10,000 Cr
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sfx.playUpgrade();
                    onUpdateSave((prev) => adminAddResources(prev, 0, 10));
                  }}
                  className="ui-btn-secondary ui-btn-sm"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[var(--p-accent)]" />
                  +10 Cores
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sfx.playUpgrade();
                    onUpdateSave((prev) => adminAddResources(prev, 0, 100));
                  }}
                  className="ui-btn-secondary ui-btn-sm"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[var(--p-accent)]" />
                  +100 Cores
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sfx.playClick();
                    onUpdateSave((prev) => ({
                      ...prev,
                      playTimeSec: prev.playTimeSec + 900,
                      lastPlayedAt: Date.now(),
                    }));
                  }}
                  className="ui-btn-secondary ui-btn-sm"
                >
                  +15m Playtime
                </button>
              </div>
            </section>

            {/* Per-Ship Direct Controls */}
            <section className="ui-panel p-4 space-y-2.5">
              <h3 className="font-display text-sm font-medium text-white">
                Individual Ship Class Overrides
              </h3>

              <div className="divide-y divide-[var(--line)]">
                {SHIP_CLASS_ORDER.map((classId) => {
                  const p = save.ships[classId];
                  const node = getShipNode(classId, p.tier, p.branch);
                  return (
                    <div
                      key={classId}
                      className="py-2.5 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="min-w-[175px]">
                        <div className="flex items-center gap-2">
                          <span className="font-display text-sm font-medium text-white">
                            {SHIP_LABELS[classId]}
                          </span>
                          <span className="text-xs font-mono text-[var(--p-muted)]">
                            {node.name}
                          </span>
                        </div>
                        <div className="text-[11px] font-mono text-[var(--p-muted)] tabular-nums">
                          {p.unlocked
                            ? `T${p.tier} (${p.branch}) · Lv.${p.upgradeLevel} · Branches: ${
                                p.unlockedBranches.join('+') || 'None'
                              }`
                            : 'Locked'}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            sfx.playClick();
                            onUpdateSave((prev) =>
                              adminSetShipProgress(prev, classId, {
                                unlocked: !p.unlocked,
                              }),
                            );
                          }}
                          className={`ui-btn-sm rounded-md border px-2 font-mono text-xs cursor-pointer ${
                            p.unlocked
                              ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300'
                              : 'bg-transparent border-[var(--line-strong)] text-[var(--p-muted)]'
                          }`}
                        >
                          {p.unlocked ? 'Unlocked' : 'Locked'}
                        </button>

                        {([1, 2, 3, 4] as EvolutionTier[]).map((t) => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => {
                              sfx.playClick();
                              onUpdateSave((prev) =>
                                adminSetShipProgress(prev, classId, {
                                  unlocked: true,
                                  tier: t,
                                }),
                              );
                            }}
                            className={`ui-btn-sm rounded-md border px-2 font-mono text-xs cursor-pointer ${
                              p.tier === t && p.unlocked
                                ? 'bg-[var(--p-action)] text-[var(--p-action-ink)] border-transparent font-medium'
                                : 'bg-transparent border-[var(--line)] text-[var(--p-muted)] hover:text-white'
                            }`}
                          >
                            T{t}
                          </button>
                        ))}

                        {(['A', 'B'] as const).map((br) => (
                          <button
                            key={br}
                            type="button"
                            onClick={() => {
                              sfx.playClick();
                              onUpdateSave((prev) =>
                                adminSetShipProgress(prev, classId, {
                                  unlocked: true,
                                  tier: p.tier < 3 ? 3 : p.tier,
                                  branch: br,
                                  unlockedBranches: Array.from(
                                    new Set([...p.unlockedBranches, br]),
                                  ),
                                }),
                              );
                            }}
                            className={`ui-btn-sm rounded-md border px-2 font-mono text-xs cursor-pointer ${
                              p.tier >= 3 && p.branch === br
                                ? 'bg-amber-400/20 border-amber-400/60 text-amber-200'
                                : 'bg-transparent border-[var(--line)] text-[var(--p-muted)] hover:text-white'
                            }`}
                          >
                            {br}
                          </button>
                        ))}

                        <button
                          type="button"
                          onClick={() => {
                            sfx.playUpgrade();
                            onUpdateSave((prev) =>
                              adminSetShipProgress(prev, classId, {
                                unlocked: true,
                                upgradeLevel: p.upgradeLevel + 1,
                              }),
                            );
                          }}
                          className="ui-btn-sm rounded-md border border-[var(--line)] px-2 font-mono text-xs text-white hover:border-[var(--line-strong)] cursor-pointer"
                        >
                          +Lv
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {/* ================= TAB 3: SKILLS & MODULES ================= */}
        {activeTab === 'skills' && (
          <div className="space-y-4">
            {/* Mothership & Super Weapon Skills */}
            <section className="ui-panel p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-sm font-medium text-white">
                  Mothership Systems &amp; Super Weapon Skills
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    sfx.playEvolve();
                    onUpdateSave((prev) =>
                      adminSetMothershipLevels(prev, {
                        hullLevel: 10,
                        turretLevel: 10,
                        energyLevel: 10,
                        superWeaponLevels: {
                          orbital_beam: 5,
                          emp_pulse: 5,
                          fleet_overdrive: 5,
                        },
                      }),
                    );
                  }}
                  className="ui-btn-primary ui-btn-sm"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Max All Mothership &amp; Skills
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {(
                  [
                    { key: 'hullLevel', label: 'Hull Armor', val: save.mothership.hullLevel },
                    { key: 'turretLevel', label: 'Auto-Turret', val: save.mothership.turretLevel },
                    { key: 'energyLevel', label: 'Energy Reactor', val: save.mothership.energyLevel },
                  ] as const
                ).map((item) => (
                  <div
                    key={item.key}
                    className="ui-panel-flat p-3 flex items-center justify-between"
                  >
                    <div>
                      <div className="text-xs font-medium text-white">{item.label}</div>
                      <div className="text-xs font-mono text-[var(--p-accent)] tabular-nums">
                        Lv.{item.val}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateSave((prev) =>
                            adminSetMothershipLevels(prev, {
                              [item.key]: Math.max(1, item.val - 1),
                            }),
                          )
                        }
                        className="ui-btn-secondary ui-btn-sm px-2.5"
                      >
                        -
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateSave((prev) =>
                            adminSetMothershipLevels(prev, {
                              [item.key]: item.val + 1,
                            }),
                          )
                        }
                        className="ui-btn-secondary ui-btn-sm px-2.5"
                      >
                        +
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {SUPER_WEAPON_ORDER.map((id: SuperWeaponId) => {
                  const meta = SUPER_WEAPONS[id];
                  const lv = save.mothership.superWeaponLevels[id] ?? 1;
                  return (
                    <div
                      key={id}
                      className="ui-panel-flat p-3 flex items-center justify-between"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-white truncate">
                          {meta.name}
                        </div>
                        <div className="text-xs font-mono text-amber-300 tabular-nums">
                          Skill Lv.{lv} [{meta.hotkey}]
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateSave((prev) =>
                              adminSetMothershipLevels(prev, {
                                superWeaponLevels: { [id]: Math.max(1, lv - 1) },
                              }),
                            )
                          }
                          className="ui-btn-secondary ui-btn-sm px-2.5"
                        >
                          -
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateSave((prev) =>
                              adminSetMothershipLevels(prev, {
                                superWeaponLevels: { [id]: lv + 1 },
                              }),
                            )
                          }
                          className="ui-btn-secondary ui-btn-sm px-2.5"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Module Spawner */}
            <section className="ui-panel p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-sm font-medium text-white">
                    Fleet Module Spawner
                  </h3>
                  <p className="text-xs text-[var(--p-muted)]">
                    Add modules directly to inventory or spawn 3× copies to test Fusion.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    sfx.playEvolve();
                    onUpdateSave((prev) => adminEquipLegendaryLoadout(prev));
                  }}
                  className="ui-btn-primary ui-btn-sm"
                >
                  <Cpu className="w-3.5 h-3.5" />
                  Equip 5× Legendary Set
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <label className="block text-xs">
                  <span className="text-[var(--p-muted)] block mb-1">Module Template</span>
                  <select
                    value={modTemplateId}
                    onChange={(e) => setModTemplateId(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg bg-[var(--p-bg)] border border-[var(--line-strong)] text-xs text-white"
                  >
                    {MODULE_TEMPLATES.map((tpl) => (
                      <option key={tpl.templateId} value={tpl.templateId}>
                        {tpl.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-xs">
                  <span className="text-[var(--p-muted)] block mb-1">Rarity</span>
                  <select
                    value={modRarity}
                    onChange={(e) => setModRarity(e.target.value as ModuleRarity)}
                    className="w-full h-9 px-2.5 rounded-lg bg-[var(--p-bg)] border border-[var(--line-strong)] text-xs text-white"
                  >
                    {RARITY_ORDER.map((r) => (
                      <option key={r} value={r}>
                        {RARITY_COLORS[r].label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-xs">
                  <span className="text-[var(--p-muted)] block mb-1">Level</span>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={modLevel}
                    onChange={(e) =>
                      setModLevel(Math.max(1, Math.min(20, Number(e.target.value) || 1)))
                    }
                    className="w-full h-9 px-2.5 rounded-lg bg-[var(--p-bg)] border border-[var(--line-strong)] text-xs font-mono text-white"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    sfx.playUpgrade();
                    onUpdateSave((prev) =>
                      adminGrantModule(prev, modTemplateId, modRarity, modLevel, 1),
                    );
                  }}
                  className="ui-btn-secondary ui-btn-sm"
                >
                  Grant 1× Module
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sfx.playEvolve();
                    onUpdateSave((prev) =>
                      adminGrantModule(prev, modTemplateId, modRarity, modLevel, 3),
                    );
                  }}
                  className="ui-btn-secondary ui-btn-sm"
                >
                  Grant 3× Duplicates (Fuse Test)
                </button>
              </div>
            </section>
          </div>
        )}

        {/* ================= TAB 4: LIVE BATTLE SANDBOX ================= */}
        {activeTab === 'battle' && (
          <div className="space-y-4">
            {!engine ? (
              <div className="ui-panel p-5 space-y-3">
                <h3 className="font-display text-sm font-medium text-white">
                  No Active Battle Simulation
                </h3>
                <p className="text-xs text-[var(--p-muted)]">
                  Launch any stage below to unlock real-time Battle Sandbox tools (God Mode, Infinite Energy, Spawn Bosses, Free Super Weapons).
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      sfx.playClick();
                      onClose();
                      onLaunchStage(STAGES[0]);
                    }}
                    className="ui-btn-primary ui-btn-sm"
                  >
                    <Play className="w-3.5 h-3.5" />
                    Launch Stage 1
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sfx.playClick();
                      onClose();
                      onLaunchStage(STAGES[4]);
                    }}
                    className="ui-btn-secondary ui-btn-sm"
                  >
                    <Skull className="w-3.5 h-3.5 text-rose-400" />
                    Launch Boss S1-5
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sfx.playClick();
                      onClose();
                      onLaunchStage('endless');
                    }}
                    className="ui-btn-secondary ui-btn-sm"
                  >
                    Launch Endless
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* Cheat Toggles */}
                <section className="ui-panel p-3.5 space-y-2.5">
                  <h3 className="font-display text-xs font-medium uppercase tracking-wider text-[var(--p-muted)]">
                    Live Simulation Overrides
                  </h3>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        runEngineAction((eng) =>
                          eng.adminSetCheats({ godMode: !eng.adminGodMode }),
                        )
                      }
                      className={`ui-btn-sm rounded-lg border px-2 text-xs font-mono whitespace-nowrap cursor-pointer ${
                        engine.adminGodMode
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                          : 'bg-[var(--p-bg)] border-[var(--line)] text-[var(--p-muted)]'
                      }`}
                    >
                      <Shield className="w-3.5 h-3.5 mr-1 inline" />
                      God: {engine.adminGodMode ? 'ON' : 'OFF'}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        runEngineAction((eng) =>
                          eng.adminSetCheats({
                            infiniteEnergy: !eng.adminInfiniteEnergy,
                          }),
                        )
                      }
                      className={`ui-btn-sm rounded-lg border px-2 text-xs font-mono whitespace-nowrap cursor-pointer ${
                        engine.adminInfiniteEnergy
                          ? 'bg-[var(--p-action)] text-[var(--p-action-ink)] border-transparent font-medium'
                          : 'bg-[var(--p-bg)] border-[var(--line)] text-[var(--p-muted)]'
                      }`}
                    >
                      <Zap className="w-3.5 h-3.5 mr-1 inline" />
                      Inf EN: {engine.adminInfiniteEnergy ? 'ON' : 'OFF'}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        runEngineAction((eng) =>
                          eng.adminSetCheats({
                            zeroCooldown: !eng.adminZeroCooldown,
                          }),
                        )
                      }
                      className={`ui-btn-sm rounded-lg border px-2 text-xs font-mono whitespace-nowrap cursor-pointer ${
                        engine.adminZeroCooldown
                          ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                          : 'bg-[var(--p-bg)] border-[var(--line)] text-[var(--p-muted)]'
                      }`}
                    >
                      0s CD: {engine.adminZeroCooldown ? 'ON' : 'OFF'}
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => runEngineAction((eng) => eng.adminFillEnergy())}
                      className="ui-btn-secondary ui-btn-sm"
                    >
                      Fill EN
                    </button>
                    <button
                      type="button"
                      onClick={() => runEngineAction((eng) => eng.adminMaxReactor())}
                      className="ui-btn-secondary ui-btn-sm"
                    >
                      Reactor Lv.6
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        runEngineAction((eng) => eng.adminResetCooldowns())
                      }
                      className="ui-btn-secondary ui-btn-sm"
                    >
                      Reset CDs
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        runEngineAction((eng) => eng.adminHealPlayerBase())
                      }
                      className="ui-btn-secondary ui-btn-sm"
                    >
                      <Heart className="w-3.5 h-3.5 text-emerald-400" />
                      Heal Base
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        runEngineAction((eng) => eng.adminClearEnemies())
                      }
                      className="ui-btn-secondary ui-btn-sm"
                    >
                      Wipe Enemies
                    </button>
                  </div>
                </section>

                {/* Free Super Weapons */}
                <section className="ui-panel p-3.5 space-y-2.5">
                  <h3 className="font-display text-xs font-medium uppercase tracking-wider text-[var(--p-muted)]">
                    Test Skills (Ignore Cooldown)
                  </h3>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      disabled={!battleLive}
                      onClick={() =>
                        runEngineAction((eng) =>
                          eng.adminTriggerSuperWeaponFree('orbital_beam'),
                        )
                      }
                      className="ui-btn-secondary ui-btn-sm px-2 text-xs"
                    >
                      <Flame className="w-3.5 h-3.5 text-sky-300" />
                      Orbital
                    </button>
                    <button
                      type="button"
                      disabled={!battleLive}
                      onClick={() =>
                        runEngineAction((eng) =>
                          eng.adminTriggerSuperWeaponFree('emp_pulse'),
                        )
                      }
                      className="ui-btn-secondary ui-btn-sm px-2 text-xs"
                    >
                      <Radio className="w-3.5 h-3.5 text-[var(--p-accent)]" />
                      EMP
                    </button>
                    <button
                      type="button"
                      disabled={!battleLive}
                      onClick={() =>
                        runEngineAction((eng) =>
                          eng.adminTriggerSuperWeaponFree('fleet_overdrive'),
                        )
                      }
                      className="ui-btn-secondary ui-btn-sm px-2 text-xs"
                    >
                      <Zap className="w-3.5 h-3.5 text-amber-300" />
                      Overdrive
                    </button>
                  </div>
                </section>

                {/* Unit & Boss Spawner */}
                <section className="ui-panel p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-xs font-medium uppercase tracking-wider text-[var(--p-muted)]">
                      Unit &amp; Boss Spawner
                    </h3>
                    <div className="flex items-center gap-1">
                      {([0, 1, 2, 'all'] as const).map((laneOpt) => (
                        <button
                          key={String(laneOpt)}
                          type="button"
                          onClick={() => setSpawnLane(laneOpt)}
                          className={`px-2 py-0.5 rounded border text-[11px] font-mono cursor-pointer ${
                            spawnLane === laneOpt
                              ? 'bg-[var(--p-action)] text-[var(--p-action-ink)] border-transparent font-medium'
                              : 'border-[var(--line)] text-[var(--p-muted)]'
                          }`}
                        >
                          {laneOpt === 'all'
                            ? 'ALL'
                            : laneOpt === 0
                              ? 'TOP'
                              : laneOpt === 1
                                ? 'MID'
                                : 'BOT'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      aria-label="Allied ship class"
                      value={spawnClass}
                      onChange={(e) => setSpawnClass(e.target.value as ShipClassId)}
                      className="flex-1 h-9 px-2.5 rounded-lg bg-[var(--p-bg)] border border-[var(--line-strong)] text-xs text-white"
                    >
                      {SHIP_CLASS_ORDER.map((id) => (
                        <option key={id} value={id}>
                          Ally: {SHIP_LABELS[id]} (T{save.ships[id].tier})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={!battleLive}
                      onClick={() =>
                        runEngineAction((eng) =>
                          eng.adminSpawnPlayerShip(spawnClass, spawnLane),
                        )
                      }
                      className="ui-btn-primary ui-btn-sm shrink-0"
                    >
                      <Swords className="w-3.5 h-3.5" />
                      Spawn Ally
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      aria-label="Enemy or boss unit"
                      value={spawnEnemy}
                      onChange={(e) =>
                        setSpawnEnemy(e.target.value as EnemyArchetypeId)
                      }
                      className="flex-1 h-9 px-2.5 rounded-lg bg-[var(--p-bg)] border border-[var(--line-strong)] text-xs text-white"
                    >
                      {ENEMY_IDS.map((id) => (
                        <option key={id} value={id}>
                          {ENEMY_SPECS[id].isBoss ? '[BOSS] ' : 'Enemy: '}
                          {ENEMY_SPECS[id].name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={!battleLive}
                      onClick={() =>
                        runEngineAction((eng) =>
                          eng.adminSpawnEnemy(spawnEnemy, spawnLane),
                        )
                      }
                      className="ui-btn-danger ui-btn-sm shrink-0"
                    >
                      <Skull className="w-3.5 h-3.5" />
                      Spawn Enemy
                    </button>
                  </div>
                </section>

                {/* Instant Outcome */}
                <section className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!battleLive}
                    onClick={() =>
                      runEngineAction((eng) => eng.adminForceOutcome(true))
                    }
                    className="ui-btn-primary ui-btn-sm flex-1"
                  >
                    <Trophy className="w-3.5 h-3.5" />
                    Instant Victory (3★)
                  </button>
                  <button
                    type="button"
                    disabled={!battleLive}
                    onClick={() =>
                      runEngineAction((eng) => eng.adminForceOutcome(false))
                    }
                    className="ui-btn-danger ui-btn-sm flex-1"
                  >
                    <Skull className="w-3.5 h-3.5" />
                    Instant Defeat
                  </button>
                </section>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );

  if (mode === 'battle_drawer') {
    if (!open) return null;
    return (
      <aside
        aria-label="Admin Sandbox Drawer"
        className="fixed top-16 right-4 z-40 w-[480px] max-w-[calc(100vw-2rem)] max-h-[calc(100dvh-13rem)] rounded-xl bg-[var(--p-bg)] border border-[var(--line-strong)] shadow-2xl overflow-hidden flex flex-col"
      >
        {bodyContent}
      </aside>
    );
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="admin-panel-title"
      {...({ closedby: 'any' } as Record<string, string>)}
      className="m-auto p-0 bg-transparent text-white max-w-3xl w-[calc(100%-2rem)] max-h-[86dvh] rounded-xl overflow-hidden"
    >
      <div className="bg-[var(--p-bg)] border border-[var(--line-strong)] rounded-xl overflow-hidden flex flex-col max-h-[86dvh]">
        {bodyContent}
      </div>
    </dialog>
  );
}
