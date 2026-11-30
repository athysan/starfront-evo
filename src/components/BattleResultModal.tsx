import { useEffect, useRef } from 'react';
import {
  ArrowRight,
  Clock,
  Coins,
  Cpu,
  Home,
  RotateCcw,
  Skull,
  Sparkles,
  Star,
  Swords,
  Trophy,
} from 'lucide-react';
import {
  getModuleEffectValue,
  getModuleTemplate,
  RARITY_COLORS,
} from '../data/modules';
import { sfx } from '../engine/audio';
import type { BattleOutcome, StageSpec } from '../types/game';

interface BattleResultModalProps {
  outcome: BattleOutcome | null;
  stageOrEndless: StageSpec | 'endless';
  hasNextStage: boolean;
  onNextStage: () => void;
  onReplay: () => void;
  onReturnToHangar: () => void;
}

function formatTime(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function BattleResultModal({
  outcome,
  stageOrEndless,
  hasNextStage,
  onNextStage,
  onReplay,
  onReturnToHangar,
}: BattleResultModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (outcome && !dialog.open) {
      dialog.showModal();
    } else if (!outcome && dialog.open) {
      dialog.close();
    }
  }, [outcome]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      if (outcome) onReturnToHangar();
    };
    dialog.addEventListener('close', handleClose);

    if ('closedBy' in HTMLDialogElement.prototype) {
      return () => dialog.removeEventListener('close', handleClose);
    }

    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };
    const onDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) dialog.close();
    };
    dialog.addEventListener('pointerdown', onDown);
    dialog.addEventListener('pointerup', onUp);

    return () => {
      dialog.removeEventListener('close', handleClose);
      dialog.removeEventListener('pointerdown', onDown);
      dialog.removeEventListener('pointerup', onUp);
    };
  }, [outcome, onReturnToHangar]);

  if (!outcome) {
    return <dialog ref={dialogRef} className="hidden" />;
  }

  const droppedMod = outcome.droppedModule;
  const droppedTpl = droppedMod
    ? getModuleTemplate(droppedMod.templateId)
    : null;
  const droppedRar = droppedMod ? RARITY_COLORS[droppedMod.rarity] : null;
  const stageTitle =
    stageOrEndless === 'endless'
      ? 'Endless Frontier'
      : `Stage ${stageOrEndless.stageNumber} — ${stageOrEndless.name}`;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="battle-result-title"
      {...({ closedby: 'any' } as Record<string, string>)}
      className="m-auto p-0 bg-transparent text-white max-w-lg w-[calc(100%-2rem)]"
    >
      <div
        className={`bg-[var(--p-bg)] border rounded-xl p-6 space-y-5 ${
          outcome.victory ? 'border-[var(--p-action)]' : 'border-rose-500/65'
        }`}
      >
        {/* Result Banner */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center p-3 rounded-xl bg-[var(--p-surface)] border border-[var(--line)]">
            {outcome.victory ? (
              <Trophy className="w-7 h-7 text-amber-300" />
            ) : (
              <Skull className="w-7 h-7 text-rose-400" />
            )}
          </div>

          <h1
            id="battle-result-title"
            className={`font-display text-3xl font-medium ${
              outcome.victory ? 'text-white' : 'text-rose-400'
            }`}
          >
            {outcome.isEndless
              ? 'Gauntlet complete'
              : outcome.victory
                ? 'Operation cleared'
                : 'Mothership lost'}
          </h1>

          <p className="text-xs font-mono text-[var(--p-muted)]">{stageTitle}</p>

          {outcome.isEndless ? (
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--p-surface)] border border-[var(--line-strong)] text-[var(--p-accent)] font-mono text-xs">
              Wave {outcome.endlessWaveReached ?? 0} reached
            </div>
          ) : (
            <div className="flex items-center justify-center gap-2 pt-1">
              {[1, 2, 3].map((idx) => {
                const earned = outcome.victory && outcome.stars >= idx;
                return (
                  <Star
                    key={idx}
                    className={`w-7 h-7 ${
                      earned ? 'text-amber-300 fill-amber-300' : 'text-zinc-800'
                    }`}
                  />
                );
              })}
            </div>
          )}
        </div>

        {/* Earned Rewards */}
        <div className="ui-panel p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-[var(--p-muted)]">
              Salvage &amp; payouts
            </span>
            {outcome.isFirstClear && (
              <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/40 text-[11px] font-mono text-emerald-300">
                First clear bonus
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="ui-panel-flat px-3 py-2.5 flex items-center gap-2.5">
              <Coins className="w-5 h-5 text-amber-300 shrink-0" />
              <div>
                <div className="text-[11px] font-mono text-[var(--p-muted)]">
                  Credits
                </div>
                <div className="font-mono text-lg font-medium text-amber-300 tabular-nums">
                  +{outcome.creditsEarned.toLocaleString()}
                </div>
              </div>
            </div>

            <div className="ui-panel-flat px-3 py-2.5 flex items-center gap-2.5">
              <Sparkles className="w-5 h-5 text-[var(--p-accent)] shrink-0" />
              <div>
                <div className="text-[11px] font-mono text-[var(--p-muted)]">
                  Evo cores
                </div>
                <div className="font-mono text-lg font-medium text-[var(--p-accent)] tabular-nums">
                  +{outcome.coresEarned.toLocaleString()}
                </div>
              </div>
            </div>
          </div>

          {droppedMod && droppedTpl && droppedRar && (
            <div
              className={`rounded-lg border p-3 flex items-center justify-between gap-3 ${droppedRar.bg} ${droppedRar.border}`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="p-2 rounded-lg bg-[var(--p-bg)] border border-[var(--line)] shrink-0">
                  <Cpu
                    className="w-5 h-5"
                    style={{ color: droppedTpl.accentColor }}
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-mono text-emerald-300">
                      Module drop
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-medium ${droppedRar.badge}`}
                    >
                      {droppedRar.label}
                    </span>
                  </div>
                  <div className="font-display text-sm font-medium text-white truncate">
                    {droppedTpl.name}
                  </div>
                  <div className="text-xs text-[var(--p-muted)] truncate">
                    {droppedTpl.shortDesc}
                  </div>
                </div>
              </div>
              <span className="font-mono text-sm font-medium text-emerald-300 tabular-nums shrink-0">
                +{getModuleEffectValue(droppedMod)}%
              </span>
            </div>
          )}
        </div>

        {/* Telemetry */}
        <div className="grid grid-cols-3 gap-2.5 text-center">
          <div className="ui-panel-flat py-2 px-2">
            <div className="inline-flex items-center gap-1 text-[11px] font-mono text-[var(--p-muted)]">
              <Clock className="w-3 h-3" /> Time
            </div>
            <div className="font-mono text-sm text-white tabular-nums mt-0.5">
              {formatTime(outcome.durationSec)}
            </div>
          </div>

          <div className="ui-panel-flat py-2 px-2">
            <div className="inline-flex items-center gap-1 text-[11px] font-mono text-[var(--p-muted)]">
              <Skull className="w-3 h-3" /> Destroyed
            </div>
            <div className="font-mono text-sm text-rose-300 tabular-nums mt-0.5">
              {outcome.enemiesDestroyed}
            </div>
          </div>

          <div className="ui-panel-flat py-2 px-2">
            <div className="inline-flex items-center gap-1 text-[11px] font-mono text-[var(--p-muted)]">
              <Swords className="w-3 h-3" /> Deployed
            </div>
            <div className="font-mono text-sm text-[var(--p-accent)] tabular-nums mt-0.5">
              {outcome.unitsDeployed}
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => {
              sfx.playClick();
              onReturnToHangar();
            }}
            className="ui-btn-secondary flex-1 sm:flex-none"
          >
            <Home className="w-4 h-4" />
            <span>Hangar</span>
          </button>

          <button
            type="button"
            onClick={() => {
              sfx.playClick();
              onReplay();
            }}
            className="ui-btn-secondary flex-1 sm:flex-none"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Replay</span>
          </button>

          {outcome.victory && !outcome.isEndless && hasNextStage && (
            <button
              type="button"
              autoFocus
              onClick={() => {
                sfx.playClick();
                onNextStage();
              }}
              className="ui-btn-primary flex-1 sm:flex-none"
            >
              <span>Next stage</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}
