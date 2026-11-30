import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  Pencil,
  Play,
  Plus,
  Terminal,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { getShipNode, SHIP_CLASS_ORDER } from '../data/ships';
import { sfx } from '../engine/audio';
import { ShipPreviewCanvas } from '../renderer/ShipPreviewCanvas';
import { getSlotSummary, SAVE_SLOT_IDS } from '../state/saveStore';
import type { SaveSlotId, SaveStoreBundle } from '../types/game';

interface TitleScreenProps {
  bundle: SaveStoreBundle;
  onSelectSlot: (slotId: SaveSlotId) => void;
  onPlaySlot: (slotId: SaveSlotId) => void;
  onCreateSlot: (slotId: SaveSlotId) => void;
  onClearSlot: (slotId: SaveSlotId) => void;
  onDuplicateSlot: (fromSlot: SaveSlotId, toSlot: SaveSlotId) => void;
  onRenameSlot: (slotId: SaveSlotId, name: string) => void;
  onToggleMute: () => void;
  onOpenAdmin: () => void;
}

function formatPlayTime(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  if (h > 0) {
    return `${h}h ${String(m).padStart(2, '0')}m`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatLastPlayed(ts: number | null): string {
  if (!ts) return 'Never';
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date(ts));
  } catch {
    return 'Saved';
  }
}

export function TitleScreen({
  bundle,
  onSelectSlot,
  onPlaySlot,
  onCreateSlot,
  onClearSlot,
  onDuplicateSlot,
  onRenameSlot,
  onToggleMute,
  onOpenAdmin,
}: TitleScreenProps) {
  const [editingSlot, setEditingSlot] = useState<SaveSlotId | null>(null);
  const [draftName, setDraftName] = useState('');
  const [slotToClear, setSlotToClear] = useState<SaveSlotId | null>(null);

  const clearDialogRef = useRef<HTMLDialogElement | null>(null);

  const summaries = SAVE_SLOT_IDS.map((id) =>
    getSlotSummary(id, bundle.slots[id]),
  );
  const activeSummary =
    summaries.find((s) => s.slotId === bundle.activeSlotId) ?? summaries[0];
  const activeSave = activeSummary.save;
  const emptySlotTarget = summaries.find((s) => s.isEmpty)?.slotId ?? null;

  useEffect(() => {
    const dialog = clearDialogRef.current;
    if (!dialog) return;
    if (slotToClear !== null && !dialog.open) {
      dialog.showModal();
    } else if (slotToClear === null && dialog.open) {
      dialog.close();
    }
  }, [slotToClear]);

  useEffect(() => {
    const dialog = clearDialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      setSlotToClear(null);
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
  }, []);

  const commitRename = (slotId: SaveSlotId) => {
    onRenameSlot(slotId, draftName);
    setEditingSlot(null);
  };

  const hasAnyProgress =
    activeSave &&
    (activeSave.highestUnlockedStage > 1 ||
      Object.keys(activeSave.stageStars).length > 0 ||
      activeSave.credits !== 180 ||
      activeSave.playTimeSec > 10);

  return (
    <div className="min-h-dvh w-full bg-[var(--p-bg)] text-[var(--p-ink)] flex flex-col">
      {/* 72px Fixed-proportion Editorial Header */}
      <header className="h-[72px] shrink-0 border-b border-[var(--line)] bg-[var(--p-bg)]">
        <div className="max-w-[1280px] mx-auto h-full px-6 lg:px-10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {/* Minimal custom geometric brand mark */}
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
              className="shrink-0"
            >
              <rect
                x="2"
                y="2"
                width="20"
                height="20"
                rx="4"
                stroke="#93f1f7"
                strokeWidth="1.5"
              />
              <path
                d="M7 15.5L12 7L17 15.5H7Z"
                stroke="#ffffff"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
              <circle cx="12" cy="13" r="1.5" fill="#93f1f7" />
            </svg>
            <span className="font-display text-lg font-medium tracking-[-0.02em] text-white">
              Starfront: Evo
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                sfx.playClick();
                onOpenAdmin();
              }}
              className="ui-btn-secondary"
              title="Open Admin & QA Panel [F9]"
            >
              <Terminal className="w-4 h-4 text-[var(--p-accent)]" />
              <span>Admin</span>
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={activeSave?.soundMuted ? 'Unmute audio' : 'Mute audio'}
              className="ui-btn-secondary px-3"
            >
              {activeSave?.soundMuted ? (
                <VolumeX className="w-4 h-4 text-rose-400" />
              ) : (
                <Volume2 className="w-4 h-4 text-[var(--p-accent)]" />
              )}
              <span className="hidden sm:inline">
                {activeSave?.soundMuted ? 'Muted' : 'Sound'}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Split Command Stage */}
      <main className="flex-1 max-w-[1280px] w-full mx-auto px-6 lg:px-10 py-8 lg:py-10 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Left Column: Hero Claim + Primary CTA + Selected Slot Fleet Preview */}
          <div className="lg:col-span-5 space-y-6 taste-enter">
            <div className="space-y-3">
              <p className="font-mono text-[13px] text-[var(--p-muted)] tabular-nums">
                Three-lane fleet strategy · 15 operations · 36 evolved hulls
              </p>

              <h1
                className="font-display text-4xl sm:text-5xl lg:text-[56px] font-medium text-white leading-[1.04]"
                style={{ letterSpacing: 'var(--display-tracking-xl)' }}
              >
                Starfront: Evo
              </h1>

              <p className="text-base text-[var(--p-muted)] leading-relaxed max-w-md">
                Command six starship classes across three lanes, evolve into
                branching Apex hulls, and shatter enemy strongholds.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  sfx.playClick();
                  onPlaySlot(activeSummary.slotId);
                }}
                className="ui-btn-primary"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>
                  {hasAnyProgress
                    ? `Continue Slot 0${activeSummary.slotId}`
                    : `Launch Slot 0${activeSummary.slotId}`}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  sfx.playClick();
                  onOpenAdmin();
                }}
                className="ui-btn-secondary"
              >
                <Terminal className="w-4 h-4" />
                <span>Admin panel</span>
              </button>
            </div>

            {/* Active Slot Live Fleet Preview */}
            {activeSave && (
              <div className="ui-panel p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-medium text-white">
                    Slot 0{activeSummary.slotId} hangar fleet
                  </span>
                  <span className="font-mono text-xs text-[var(--p-accent)] tabular-nums">
                    Evo {activeSummary.evo.pct}% · Power{' '}
                    {activeSummary.fleetPower.toLocaleString()}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {SHIP_CLASS_ORDER.map((classId) => {
                    const p = activeSave.ships[classId];
                    const node = getShipNode(classId, p.tier, p.branch);
                    return (
                      <div
                        key={classId}
                        className={`ui-panel-flat p-2 flex flex-col items-center text-center ${
                          p.unlocked ? '' : 'opacity-40'
                        }`}
                      >
                        <ShipPreviewCanvas
                          classId={classId}
                          tier={p.tier}
                          branch={p.branch}
                          width={74}
                          height={44}
                          animate={p.unlocked}
                        />
                        <span className="mt-1 text-[11px] font-medium text-white truncate w-full">
                          {node.name}
                        </span>
                        <span className="text-[10px] font-mono text-[var(--p-muted)] tabular-nums">
                          {p.unlocked ? `T${p.tier} Lv.${p.upgradeLevel}` : 'Locked'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Right Column: 3-Slot Campaign Save Profiles */}
          <section
            aria-label="Campaign save slots"
            className="lg:col-span-7 space-y-3.5 taste-enter-delay"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-xl font-medium text-white">
                Campaign save slots
              </h2>
              <span className="font-mono text-xs text-[var(--p-muted)]">
                Auto-saved locally · 3 independent profiles
              </span>
            </div>

            <div className="space-y-3">
              {summaries.map((slot) => {
                const isSelected = slot.slotId === bundle.activeSlotId;

                if (slot.isEmpty) {
                  return (
                    <div
                      key={slot.slotId}
                      className="ui-panel p-4 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3">
                        <span className="px-2 py-1 rounded bg-[var(--p-bg)] border border-[var(--line)] font-mono text-xs text-[var(--p-muted)]">
                          Slot 0{slot.slotId}
                        </span>
                        <div>
                          <div className="text-sm font-medium text-white">
                            Empty campaign slot
                          </div>
                          <div className="text-xs text-[var(--p-muted)]">
                            Start a fresh fleet profile with 180 Cr and 1 Core.
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          sfx.playClick();
                          onCreateSlot(slot.slotId);
                        }}
                        className="ui-btn-secondary ui-btn-sm"
                      >
                        <Plus className="w-3.5 h-3.5 text-[var(--p-accent)]" />
                        <span>Create save</span>
                      </button>
                    </div>
                  );
                }

                const isEditing = editingSlot === slot.slotId;

                return (
                  <div
                    key={slot.slotId}
                    onClick={() => {
                      if (!isSelected && !isEditing) {
                        sfx.playClick();
                        onSelectSlot(slot.slotId);
                      }
                    }}
                    className={`ui-panel p-4 transition-colors ${
                      isSelected
                        ? 'border-[var(--p-action)] cursor-default'
                        : 'hover:border-[var(--line-strong)] cursor-pointer'
                    }`}
                  >
                    {/* Top Row: Slot Badge + Name + Timestamp & Playtime */}
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`px-2 py-0.5 rounded font-mono text-xs tabular-nums ${
                            isSelected
                              ? 'bg-[var(--p-action)] text-[var(--p-action-ink)] font-medium'
                              : 'bg-[var(--p-bg)] border border-[var(--line)] text-[var(--p-muted)]'
                          }`}
                        >
                          Slot 0{slot.slotId}
                        </span>

                        {isEditing ? (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              commitRename(slot.slotId);
                            }}
                            onClick={(e) => e.stopPropagation()}
                            className="flex items-center gap-1.5"
                          >
                            <input
                              type="text"
                              value={draftName}
                              maxLength={24}
                              autoFocus
                              aria-label="Commander slot name"
                              onChange={(e) => setDraftName(e.target.value)}
                              className="h-7 px-2 rounded bg-[var(--p-bg)] border border-[var(--p-action)] text-xs text-white w-40"
                            />
                            <button
                              type="submit"
                              aria-label="Save slot name"
                              className="ui-btn-primary ui-btn-sm min-h-7 px-2"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                          </form>
                        ) : (
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="font-display text-base font-medium text-white truncate">
                              {slot.slotName}
                            </span>
                            <button
                              type="button"
                              aria-label={`Rename Slot 0${slot.slotId}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingSlot(slot.slotId);
                                setDraftName(slot.slotName);
                              }}
                              className="p-1 rounded text-[var(--p-muted)] hover:text-white cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-3 font-mono text-xs text-[var(--p-muted)] tabular-nums">
                        <span>{formatLastPlayed(slot.lastPlayedAt)}</span>
                        <span className="inline-flex items-center gap-1 text-white">
                          <Clock className="w-3.5 h-3.5 text-[var(--p-accent)]" />
                          {formatPlayTime(slot.playTimeSec)}
                        </span>
                      </div>
                    </div>

                    {/* Middle Row: Level Progress + Evo Progress Bars */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
                      <div className="ui-panel-flat px-3 py-2 space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                          <span className="text-[var(--p-muted)]">
                            Level · Stage {slot.level.highestUnlockedStage}/
                            {slot.level.totalStages}
                          </span>
                          <span className="text-white">
                            {slot.level.pct}% ({slot.level.totalStars}/
                            {slot.level.maxStars}★)
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-zinc-800 overflow-hidden">
                          <div
                            className="h-full bg-[var(--p-action)] transition-[width] duration-200"
                            style={{ width: `${slot.level.pct}%` }}
                          />
                        </div>
                      </div>

                      <div className="ui-panel-flat px-3 py-2 space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                          <span className="text-[var(--p-muted)]">
                            Evolution progress
                          </span>
                          <span className="text-emerald-300">
                            {slot.evo.pct}% ({slot.evo.unlockedForms}/
                            {slot.evo.totalForms})
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-zinc-800 overflow-hidden">
                          <div
                            className="h-full bg-emerald-400 transition-[width] duration-200"
                            style={{ width: `${slot.evo.pct}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Bottom Row: Telemetry & Actions */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[var(--line)]">
                      <div className="flex flex-wrap items-center gap-3 font-mono text-xs text-[var(--p-muted)] tabular-nums">
                        <span>
                          Power{' '}
                          <strong className="font-medium text-white">
                            {slot.fleetPower.toLocaleString()}
                          </strong>
                        </span>
                        <span>
                          <strong className="font-medium text-amber-300">
                            {slot.credits.toLocaleString()}
                          </strong>{' '}
                          Cr
                        </span>
                        <span>
                          <strong className="font-medium text-[var(--p-accent)]">
                            {slot.evoCores}
                          </strong>{' '}
                          Cores
                        </span>
                        {slot.endlessBestWave > 0 && (
                          <span>Endless W{slot.endlessBestWave}</span>
                        )}
                      </div>

                      <div
                        className="flex items-center gap-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {emptySlotTarget && (
                          <button
                            type="button"
                            title={`Clone into Slot 0${emptySlotTarget}`}
                            onClick={() => {
                              sfx.playClick();
                              onDuplicateSlot(slot.slotId, emptySlotTarget);
                            }}
                            className="ui-btn-secondary ui-btn-sm"
                          >
                            <Copy className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">
                              Copy to 0{emptySlotTarget}
                            </span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            sfx.playClick();
                            setSlotToClear(slot.slotId);
                          }}
                          className="ui-btn-danger ui-btn-sm"
                          aria-label={`Clear Slot 0${slot.slotId}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Clear</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            sfx.playClick();
                            onPlaySlot(slot.slotId);
                          }}
                          className="ui-btn-primary ui-btn-sm"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>Play</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </main>

      {/* Footer line */}
      <footer className="border-t border-[var(--line)] py-3 px-6 text-center font-mono text-xs text-[var(--p-muted)]">
        Hotkeys: 1–6 Deploy · Q/W/E/A Lanes · R Reactor · Z/X/C Super Weapons ·
        F9 Admin
      </footer>

      {/* Clear Save Slot Confirmation Dialog */}
      <dialog
        ref={clearDialogRef}
        aria-labelledby="clear-slot-title"
        {...({ closedby: 'any' } as Record<string, string>)}
        className="m-auto p-0 bg-transparent text-white max-w-md w-[calc(100%-2rem)]"
      >
        <div className="bg-[var(--p-bg)] border border-[var(--line-strong)] rounded-xl p-6 space-y-4">
          <h2 id="clear-slot-title" className="font-display text-lg font-medium text-white">
            Clear Slot 0{slotToClear ?? 1}?
          </h2>
          <p className="text-sm text-[var(--p-muted)] leading-relaxed">
            This permanently deletes all stage stars, Credits, Evo Cores,
            evolved hulls, and Command Modules stored in Slot 0
            {slotToClear ?? 1}.
          </p>
          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              autoFocus
              onClick={() => {
                sfx.playClick();
                setSlotToClear(null);
              }}
              className="ui-btn-secondary ui-btn-sm"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                if (slotToClear !== null) {
                  sfx.playClick();
                  onClearSlot(slotToClear);
                }
                setSlotToClear(null);
              }}
              className="ui-btn-danger ui-btn-sm"
            >
              Clear slot
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
