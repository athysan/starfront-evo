import { useEffect } from 'react';
import {
  ArrowLeft,
  FastForward,
  Flame,
  Lock,
  Pause,
  Play,
  Radio,
  Shield,
  Skull,
  Terminal,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { computeFleetBonuses } from '../data/modules';
import { SUPER_WEAPON_ORDER, SUPER_WEAPONS } from '../data/mothership';
import {
  getShipStats,
  SHIP_CLASS_ORDER,
  SHIP_UNLOCK_COSTS,
} from '../data/ships';
import { sfx } from '../engine/audio';
import type { BattleEngine } from '../engine/battleEngine';
import { useBattleLoop } from '../engine/useBattleLoop';
import { BattleCanvas } from '../renderer/battleCanvas';
import { ShipPreviewCanvas } from '../renderer/ShipPreviewCanvas';
import type {
  BattleOutcome,
  LaneMode,
  SaveState,
  StageSpec,
  SuperWeaponId,
} from '../types/game';
import { BattleResultModal } from './BattleResultModal';

interface BattleHudProps {
  save: SaveState;
  stageOrEndless: StageSpec | 'endless';
  lastOutcome: BattleOutcome | null;
  hasNextStage: boolean;
  adminOpen: boolean;
  onToggleAdmin: () => void;
  onRegisterBattleBridge: (
    engineRef: React.MutableRefObject<BattleEngine | null>,
    syncHud: () => void,
  ) => void;
  onBattleComplete: (outcome: BattleOutcome) => void;
  onRetreat: () => void;
  onToggleMute: () => void;
  onNextStage: () => void;
  onReplay: () => void;
}

const LANE_OPTIONS: { mode: LaneMode; label: string; hotkey: string }[] = [
  { mode: 0, label: 'TOP', hotkey: 'Q' },
  { mode: 1, label: 'MID', hotkey: 'W' },
  { mode: 2, label: 'BOT', hotkey: 'E' },
  { mode: 'auto', label: 'AUTO', hotkey: 'A' },
];

const WEAPON_SHORT_NAMES: Record<SuperWeaponId, string> = {
  orbital_beam: 'Orbital',
  emp_pulse: 'EMP',
  fleet_overdrive: 'Overdrive',
};

function formatClock(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function WeaponIcon({ id }: { id: SuperWeaponId }) {
  switch (id) {
    case 'orbital_beam':
      return <Flame className="w-4 h-4 text-sky-300" />;
    case 'emp_pulse':
      return <Radio className="w-4 h-4 text-[#93f1f7]" />;
    case 'fleet_overdrive':
      return <Zap className="w-4 h-4 text-amber-300" />;
  }
}

export function BattleHud({
  save,
  stageOrEndless,
  lastOutcome,
  hasNextStage,
  adminOpen,
  onToggleAdmin,
  onRegisterBattleBridge,
  onBattleComplete,
  onRetreat,
  onToggleMute,
  onNextStage,
  onReplay,
}: BattleHudProps) {
  const { engineRef, hud, actions } = useBattleLoop(
    save,
    stageOrEndless,
    onBattleComplete,
  );

  useEffect(() => {
    onRegisterBattleBridge(engineRef, actions.syncHudNow);
  }, [engineRef, actions.syncHudNow, onRegisterBattleBridge]);

  const bonuses = computeFleetBonuses(save);

  const playerHpPct =
    hud.playerMaxHp > 0
      ? Math.max(0, Math.min(100, (hud.playerHp / hud.playerMaxHp) * 100))
      : 0;
  const playerShieldPct =
    hud.playerMaxShield > 0
      ? Math.max(
          0,
          Math.min(100, (hud.playerShield / hud.playerMaxShield) * 100),
        )
      : 0;
  const enemyHpPct =
    hud.enemyMaxHp > 0
      ? Math.max(0, Math.min(100, (hud.enemyHp / hud.enemyMaxHp) * 100))
      : 0;
  const energyPct =
    hud.maxEnergy > 0
      ? Math.max(0, Math.min(100, (hud.energy / hud.maxEnergy) * 100))
      : 0;

  const reactorMaxed = hud.reactorLevel >= 6 || hud.reactorUpgradeCost <= 0;
  const canUpgradeReactor =
    !reactorMaxed &&
    hud.energy >= hud.reactorUpgradeCost &&
    hud.status === 'running';

  return (
    <div className="h-dvh w-full overflow-hidden flex flex-col bg-[var(--p-bg)] text-[var(--p-ink)] select-none">
      {/* Compact Top HUD (~56px) */}
      <header className="shrink-0 h-14 px-3 bg-[var(--p-bg)] border-b border-[var(--line)] flex items-center justify-between gap-2.5">
        {/* Player Mothership HP & Shield */}
        <div className="w-[235px] shrink-0 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
            <span className="inline-flex items-center gap-1 text-[var(--p-accent)]">
              <Shield className="w-3.5 h-3.5" /> Mothership
            </span>
            <span className="text-white">
              {Math.ceil(hud.playerHp).toLocaleString()} /{' '}
              {hud.playerMaxHp.toLocaleString()}
              {hud.playerMaxShield > 0 && (
                <span className="text-sky-300 ml-1">
                  +{Math.ceil(hud.playerShield)}
                </span>
              )}
            </span>
          </div>
          <div className="space-y-0.5">
            <div className="h-2 w-full rounded-full bg-zinc-900 border border-[var(--line)] overflow-hidden">
              <div
                className="h-full bg-emerald-400 transition-[width] duration-75"
                style={{ width: `${playerHpPct}%` }}
              />
            </div>
            {hud.playerMaxShield > 0 && (
              <div className="h-1 w-full rounded-full bg-zinc-900 overflow-hidden">
                <div
                  className="h-full bg-[var(--p-accent)] transition-[width] duration-75"
                  style={{ width: `${playerShieldPct}%` }}
                />
              </div>
            )}
          </div>
        </div>

        {/* Center Stage / Wave / Time */}
        <div className="flex items-center gap-2 min-w-0">
          <div className="px-3 py-1 rounded-lg bg-[var(--p-surface)] border border-[var(--line)] flex items-center gap-2.5 text-xs">
            <span className="font-display font-medium text-white truncate max-w-[175px]">
              {hud.stageName}
            </span>
            <span className="text-[var(--line-strong)]">|</span>
            <span className="font-mono text-amber-300 tabular-nums whitespace-nowrap">
              {hud.isEndless
                ? `Wave ${hud.waveIndex}`
                : `Wave ${Math.min(hud.waveIndex, hud.totalWaves)}/${hud.totalWaves}`}
            </span>
            <span className="text-[var(--line-strong)] hidden sm:inline">
              |
            </span>
            <span className="font-mono text-[var(--p-muted)] tabular-nums hidden sm:inline">
              {formatClock(hud.elapsedSec)}
            </span>
          </div>
        </div>

        {/* Right: Enemy Stronghold + Battle Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="w-[155px] space-y-1 mr-1">
            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
              <span className="text-rose-400">Stronghold</span>
              <span className="text-white">
                {Math.ceil(hud.enemyHp).toLocaleString()}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-zinc-900 border border-[var(--line)] overflow-hidden">
              <div
                className="h-full bg-rose-500 transition-[width] duration-75 ml-auto"
                style={{ width: `${enemyHpPct}%` }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              sfx.playClick();
              onToggleAdmin();
            }}
            title="Live Battle Sandbox [F9]"
            className={`ui-btn-sm rounded-lg border px-2 font-mono text-xs cursor-pointer ${
              adminOpen
                ? 'bg-[var(--p-action)] text-[var(--p-action-ink)] border-transparent font-medium'
                : 'bg-[var(--p-surface)] border-[var(--line-strong)] text-white hover:border-white/40'
            }`}
          >
            <Terminal className="w-3.5 h-3.5 inline mr-1" />
            <span className="hidden md:inline">Admin</span>
          </button>

          <button
            type="button"
            onClick={() =>
              actions.setSpeed(hud.speedMultiplier === 1 ? 2 : 1)
            }
            title="Toggle Simulation Speed [F]"
            className={`ui-btn-sm rounded-lg border px-2 font-mono text-xs tabular-nums cursor-pointer ${
              hud.speedMultiplier === 2
                ? 'bg-amber-400 text-black border-transparent font-medium'
                : 'bg-[var(--p-surface)] border-[var(--line)] text-white'
            }`}
          >
            <span className="inline-flex items-center gap-1">
              <FastForward className="w-3.5 h-3.5" />
              {hud.speedMultiplier}x
            </span>
          </button>

          <button
            type="button"
            onClick={actions.togglePause}
            aria-label={hud.paused ? 'Resume battle' : 'Pause battle'}
            title="Pause / Resume [Space]"
            className="ui-btn-sm rounded-lg bg-[var(--p-surface)] border border-[var(--line)] p-1.5 text-white cursor-pointer"
          >
            {hud.paused ? (
              <Play className="w-4 h-4 text-emerald-400" />
            ) : (
              <Pause className="w-4 h-4 text-[var(--p-accent)]" />
            )}
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={save.soundMuted ? 'Unmute audio' : 'Mute audio'}
            className="ui-btn-sm rounded-lg bg-[var(--p-surface)] border border-[var(--line)] p-1.5 text-white cursor-pointer"
          >
            {save.soundMuted ? (
              <VolumeX className="w-4 h-4 text-rose-400" />
            ) : (
              <Volume2 className="w-4 h-4 text-[var(--p-accent)]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              sfx.playClick();
              onRetreat();
            }}
            className="ui-btn-danger ui-btn-sm px-2.5 text-xs"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Retreat</span>
          </button>
        </div>
      </header>

      {/* Center Battle Canvas */}
      <div className="relative flex-1 min-h-0 bg-[#050811]">
        <BattleCanvas
          engineRef={engineRef}
          onLaneClick={(lane) => actions.setLane(lane)}
        />

        {/* Boss HP Overlay Bar */}
        {hud.bossActive && hud.bossName && (
          <div className="pointer-events-none absolute top-2.5 left-1/2 -translate-x-1/2 z-10 w-[340px] max-w-[90%] rounded-lg bg-black/90 border border-rose-500/70 px-3 py-1.5">
            <div className="flex items-center justify-between text-[11px] font-mono mb-1">
              <span className="inline-flex items-center gap-1 text-rose-300">
                <Skull className="w-3.5 h-3.5 text-rose-400" />
                {hud.bossName}
              </span>
              <span className="text-rose-200 tabular-nums">
                {Math.round(Math.max(0, hud.bossHpRatio) * 100)}%
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-zinc-900 overflow-hidden">
              <div
                className="h-full bg-rose-500 transition-[width] duration-75"
                style={{
                  width: `${Math.max(0, Math.min(100, hud.bossHpRatio * 100))}%`,
                }}
              />
            </div>
          </div>
        )}

        {/* Overdrive Active Indicator */}
        {hud.overdriveActiveTimer > 0 && (
          <div className="pointer-events-none absolute top-2.5 right-3 z-10 px-2.5 py-1 rounded bg-black/85 border border-amber-400/70 text-amber-300 font-mono text-xs tabular-nums">
            Overdrive {hud.overdriveActiveTimer.toFixed(1)}s
          </div>
        )}

        {/* Paused Overlay */}
        {hud.paused && hud.status === 'running' && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/65">
            <div className="ui-panel px-6 py-5 text-center space-y-3 border-[var(--line-strong)]">
              <div className="font-display text-2xl font-medium text-white">
                Simulation paused
              </div>
              <button
                type="button"
                onClick={actions.togglePause}
                className="ui-btn-primary ui-btn-sm"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Resume [Space]</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Compact Bottom Tactical Command Deck (162px) */}
      <section
        aria-label="Tactical Command Deck"
        className="shrink-0 h-[162px] px-3 py-2 bg-[var(--p-bg)] border-t border-[var(--line)] flex items-stretch gap-2.5"
      >
        {/* Left: Energy & Reactor + Lane Selector */}
        <div className="w-[242px] shrink-0 flex flex-col justify-between gap-1.5">
          <div className="ui-panel p-2 flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs font-mono tabular-nums">
              <span className="inline-flex items-center gap-1 text-[var(--p-accent)]">
                <Zap className="w-3.5 h-3.5 text-amber-300" />
                {Math.floor(hud.energy)} / {hud.maxEnergy}
              </span>
              <span className="text-[11px] text-emerald-300">
                +{hud.energyRegen.toFixed(1)}/s
              </span>
            </div>

            <div className="h-1.5 w-full rounded-full bg-zinc-900 overflow-hidden">
              <div
                className="h-full bg-[var(--p-action)] transition-[width] duration-75"
                style={{ width: `${energyPct}%` }}
              />
            </div>

            <button
              type="button"
              disabled={!canUpgradeReactor}
              onClick={actions.upgradeReactor}
              className={`ui-btn-sm w-full rounded-md border px-2 font-display text-xs flex items-center justify-between cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                canUpgradeReactor
                  ? 'bg-emerald-400 text-black border-transparent font-medium'
                  : 'bg-[var(--p-bg)] border-[var(--line)] text-[var(--p-muted)]'
              }`}
            >
              <span>Reactor Lv.{hud.reactorLevel}</span>
              <span className="font-mono text-[11px] tabular-nums">
                {reactorMaxed ? 'MAX' : `${hud.reactorUpgradeCost} EN [R]`}
              </span>
            </button>
          </div>

          <div className="grid grid-cols-4 gap-1">
            {LANE_OPTIONS.map((opt) => {
              const active = hud.selectedLane === opt.mode;
              return (
                <button
                  key={String(opt.mode)}
                  type="button"
                  onClick={() => actions.setLane(opt.mode)}
                  className={`py-1.5 px-1 rounded-md border flex flex-col items-center justify-center leading-none cursor-pointer ${
                    active
                      ? 'bg-[var(--p-action)] text-[var(--p-action-ink)] border-transparent font-medium'
                      : 'bg-[var(--p-surface)] border-[var(--line)] text-[var(--p-muted)] hover:text-white'
                  }`}
                >
                  <span className="font-display text-[11px]">{opt.label}</span>
                  <span className="font-mono text-[9px] opacity-80 mt-0.5">
                    [{opt.hotkey}]
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Center: 6 Ship Deploy Cards */}
        <div className="flex-1 min-w-0 grid grid-cols-6 gap-2">
          {SHIP_CLASS_ORDER.map((classId, idx) => {
            const progress = save.ships[classId];
            const stats = getShipStats(classId, progress, bonuses);
            const cooldown = hud.shipCooldowns[classId] ?? 0;
            const maxCooldown = Math.max(
              0.1,
              hud.shipMaxCooldowns[classId] ?? stats.cooldown,
            );
            const cdRatio = Math.max(0, Math.min(1, cooldown / maxCooldown));
            const lowEnergy = hud.energy < stats.energyCost;
            const onCooldown = cooldown > 0.02;
            const disabled =
              !progress.unlocked ||
              onCooldown ||
              lowEnergy ||
              hud.status !== 'running';

            return (
              <button
                key={classId}
                type="button"
                disabled={disabled}
                onClick={() => actions.deployShip(classId)}
                className={`relative overflow-hidden rounded-lg border p-1.5 flex flex-col items-center justify-between text-center transition-colors ${
                  !progress.unlocked
                    ? 'bg-[var(--p-surface)] border-[var(--line)] opacity-45 cursor-not-allowed'
                    : disabled
                      ? 'bg-[var(--p-surface)] border-[var(--line)] opacity-75 cursor-not-allowed'
                      : 'bg-[var(--p-surface)] border-[var(--line-strong)] hover:border-[var(--p-action)] cursor-pointer'
                }`}
              >
                {progress.unlocked && onCooldown && (
                  <div
                    className="pointer-events-none absolute inset-x-0 bottom-0 bg-black/75 border-t border-[var(--p-action)]/45 transition-[height] duration-75"
                    style={{ height: `${cdRatio * 100}%` }}
                  />
                )}

                <div className="relative z-10 w-full flex items-center justify-between text-[10px] font-mono">
                  <span className="px-1 rounded bg-[var(--p-bg)] border border-[var(--line)] text-[var(--p-muted)]">
                    [{idx + 1}]
                  </span>
                  {progress.unlocked ? (
                    <span
                      className="px-1 rounded"
                      style={{
                        backgroundColor: `${stats.accentColor}22`,
                        color: stats.accentColor,
                      }}
                    >
                      T{progress.tier}
                    </span>
                  ) : (
                    <Lock className="w-3 h-3 text-[var(--p-muted)]" />
                  )}
                </div>

                <div className="relative z-10 flex items-center justify-center my-0.5">
                  <ShipPreviewCanvas
                    classId={classId}
                    tier={progress.tier}
                    branch={progress.branch}
                    width={64}
                    height={40}
                  />
                  {progress.unlocked && onCooldown && (
                    <span className="absolute inset-0 flex items-center justify-center">
                      <span className="px-1.5 py-0.5 rounded bg-black/85 border border-white/20 font-mono text-[11px] font-medium text-white tabular-nums">
                        {cooldown.toFixed(1)}s
                      </span>
                    </span>
                  )}
                </div>

                <div className="relative z-10 w-full">
                  <div className="font-display text-[11px] font-medium text-white truncate leading-tight">
                    {stats.name}
                  </div>
                  {progress.unlocked ? (
                    <div
                      className={`mt-0.5 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded font-mono text-[10px] tabular-nums ${
                        lowEnergy
                          ? 'bg-rose-950/70 text-rose-300 border border-rose-500/40'
                          : 'bg-[#93f1f7]/15 text-[#93f1f7] border border-[#93f1f7]/35'
                      }`}
                    >
                      <Zap className="w-2.5 h-2.5" />
                      {stats.energyCost}
                    </div>
                  ) : (
                    <div className="mt-0.5 font-mono text-[10px] text-[var(--p-muted)]">
                      Stg {SHIP_UNLOCK_COSTS[classId].stageReq}
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Right: 3 Super Weapons */}
        <div className="w-[222px] shrink-0 grid grid-cols-3 gap-1.5">
          {SUPER_WEAPON_ORDER.map((weaponId) => {
            const meta = SUPER_WEAPONS[weaponId];
            const cd = hud.superWeaponCooldowns[weaponId] ?? 0;
            const maxCd = Math.max(
              1,
              hud.superWeaponMaxCooldowns[weaponId] ?? meta.baseCooldown,
            );
            const cdRatio = Math.max(0, Math.min(1, cd / maxCd));
            const onCd = cd > 0.05;
            const ready = !onCd && hud.status === 'running';

            return (
              <button
                key={weaponId}
                type="button"
                disabled={!ready}
                title={`${meta.name} [${meta.hotkey}]`}
                onClick={() => actions.triggerSuperWeapon(weaponId)}
                className={`relative overflow-hidden rounded-lg border p-1.5 flex flex-col items-center justify-between text-center transition-colors ${
                  ready
                    ? 'bg-[var(--p-surface)] cursor-pointer hover:border-white/60'
                    : 'bg-[var(--p-surface)] opacity-70 cursor-not-allowed'
                }`}
                style={{
                  borderColor: ready ? meta.accentColor : 'var(--line)',
                }}
              >
                {onCd && (
                  <div
                    className="pointer-events-none absolute inset-x-0 bottom-0 bg-black/80 transition-[height] duration-75"
                    style={{ height: `${cdRatio * 100}%` }}
                  />
                )}

                <span className="relative z-10 px-1.5 py-0.5 rounded bg-[var(--p-bg)] border border-[var(--line)] font-mono text-[10px] text-white">
                  [{meta.hotkey}]
                </span>

                <div className="relative z-10 p-1.5 rounded bg-[var(--p-bg)] border border-[var(--line)]">
                  <WeaponIcon id={weaponId} />
                </div>

                <div className="relative z-10 w-full">
                  <div className="font-display text-[11px] font-medium text-white leading-tight truncate">
                    {WEAPON_SHORT_NAMES[weaponId]}
                  </div>
                  <div
                    className={`font-mono text-[10px] tabular-nums mt-0.5 ${
                      ready ? 'text-emerald-300' : 'text-amber-300'
                    }`}
                  >
                    {onCd ? `${cd.toFixed(1)}s` : 'READY'}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Battle Outcome Dialog */}
      <BattleResultModal
        outcome={lastOutcome}
        stageOrEndless={stageOrEndless}
        hasNextStage={hasNextStage}
        onNextStage={onNextStage}
        onReplay={onReplay}
        onReturnToHangar={onRetreat}
      />
    </div>
  );
}
