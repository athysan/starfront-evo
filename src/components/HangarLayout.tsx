import type { ReactNode } from 'react';
import {
  ArrowLeft,
  Coins,
  Cpu,
  GitBranch,
  Map as MapIcon,
  Radio,
  Shield,
  Sparkles,
  Star,
  Terminal,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { sfx } from '../engine/audio';
import {
  computeEvolutionProgress,
  computeFleetPower,
  computeLevelProgress,
} from '../state/progression';
import type { SaveSlotId, SaveState } from '../types/game';

export type HangarTab = 'starmap' | 'fleet' | 'modules' | 'mothership';

interface HangarLayoutProps {
  save: SaveState;
  activeSlotId: SaveSlotId;
  activeTab: HangarTab;
  onSelectTab: (tab: HangarTab) => void;
  onToggleMute: () => void;
  onBackToTitle: () => void;
  onOpenAdmin: () => void;
  children: ReactNode;
}

const TABS: {
  id: HangarTab;
  label: string;
  icon: typeof MapIcon;
}[] = [
    { id: 'starmap', label: 'Star map', icon: MapIcon },
    { id: 'fleet', label: 'Fleet evo', icon: GitBranch },
    { id: 'modules', label: 'Modules', icon: Cpu },
    { id: 'mothership', label: 'Mothership', icon: Radio },
  ];

export function HangarLayout({
  save,
  activeSlotId,
  activeTab,
  onSelectTab,
  onToggleMute,
  onBackToTitle,
  onOpenAdmin,
  children,
}: HangarLayoutProps) {
  const fleetPower = computeFleetPower(save);
  const levelInfo = computeLevelProgress(save);
  const evoInfo = computeEvolutionProgress(save);

  const stackCounts = new Map<string, number>();
  for (const mod of save.modules) {
    if (mod.rarity === 'legendary') continue;
    const key = `${mod.templateId}::${mod.rarity}`;
    stackCounts.set(key, (stackCounts.get(key) ?? 0) + 1);
  }
  let fusableGroups = 0;
  for (const count of stackCounts.values()) {
    if (count >= 3) fusableGroups += 1;
  }

  return (
    <div className="min-h-dvh flex flex-col bg-[var(--p-bg)] text-[var(--p-ink)]">
      {/* Persistent Opaque Command Header */}
      <header className="sticky top-0 z-30 bg-[var(--p-bg)] border-b border-[var(--line)]">
        <div className="max-w-[1280px] mx-auto px-6 lg:px-8 h-[72px] flex items-center justify-between gap-3">
          {/* Left: Back to Save Slots + Active Slot Badge */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                sfx.playClick();
                onBackToTitle();
              }}
              title="Return to Title & Save Slots"
              className="ui-btn-secondary ui-btn-sm shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Menu</span>
            </button>

            <div className="flex items-center gap-2 shrink-0">
              <span className="font-display text-base sm:text-lg font-medium text-white whitespace-nowrap">
                Starfront: Evo
              </span>
              <span className="hidden xl:inline-flex items-center px-2 py-0.5 rounded bg-[var(--p-surface)] border border-[var(--line)] font-mono text-[11px] text-[var(--p-muted)] whitespace-nowrap tabular-nums">
                Slot 0{activeSlotId} · Evo {evoInfo.pct}%
              </span>
            </div>
          </div>

          {/* Center Nav Tabs (desktop) */}
          <nav
            aria-label="Hangar Navigation"
            role="tablist"
            className="hidden lg:flex items-center gap-1 h-full"
          >
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => {
                    sfx.playClick();
                    onSelectTab(tab.id);
                  }}
                  className="ui-tab-nav h-full"
                >
                  <Icon className="w-4 h-4" />
                  <span>{tab.label}</span>
                  {tab.id === 'modules' && fusableGroups > 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-400 text-black font-mono text-[10px] font-medium leading-none">
                      {fusableGroups}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right: Economy Telemetry + Admin + Audio */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:flex items-center gap-3 px-3 py-1.5 rounded-lg bg-[var(--p-surface)] border border-[var(--line)] font-mono text-xs tabular-nums">
              <span
                className="inline-flex items-center gap-1 text-[var(--p-accent)]"
                title="Fleet Combat Power"
              >
                <Shield className="w-3.5 h-3.5" />
                {fleetPower.toLocaleString()}
              </span>
              <span className="text-[var(--line-strong)]">|</span>
              <span
                className="inline-flex items-center gap-1 text-amber-300"
                title="Credits"
              >
                <Coins className="w-3.5 h-3.5" />
                {save.credits.toLocaleString()}
              </span>
              <span className="text-[var(--line-strong)]">|</span>
              <span
                className="inline-flex items-center gap-1 text-emerald-300"
                title="Evolution Cores"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {save.evoCores}
              </span>
              <span className="text-[var(--line-strong)] hidden md:inline">|</span>
              <span
                className="hidden md:inline-flex items-center gap-1 text-yellow-300"
                title="Campaign Stars"
              >
                <Star className="w-3.5 h-3.5 fill-yellow-300" />
                {levelInfo.totalStars}/{levelInfo.maxStars}
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                sfx.playClick();
                onOpenAdmin();
              }}
              title="Admin & QA Panel [F9]"
              className="ui-btn-secondary ui-btn-sm"
            >
              <Terminal className="w-3.5 h-3.5 text-[var(--p-accent)]" />
              <span className="hidden sm:inline">Admin</span>
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={save.soundMuted ? 'Unmute audio' : 'Mute audio'}
              className="ui-btn-secondary ui-btn-sm px-2.5"
            >
              {save.soundMuted ? (
                <VolumeX className="w-4 h-4 text-rose-400" />
              ) : (
                <Volume2 className="w-4 h-4 text-[var(--p-accent)]" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile / Tablet Navigation Bar */}
        <nav
          aria-label="Hangar Navigation Mobile"
          role="tablist"
          className="lg:hidden border-t border-[var(--line)] px-4 flex items-center gap-2 overflow-x-auto"
        >
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => {
                  sfx.playClick();
                  onSelectTab(tab.id);
                }}
                className="ui-tab-nav"
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
                {tab.id === 'modules' && fusableGroups > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-400 text-black font-mono text-[10px] font-medium leading-none">
                    {fusableGroups}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Active Hangar View */}
      <main className="flex-1 max-w-[1280px] w-full mx-auto px-6 lg:px-10 py-6">
        {children}
      </main>
    </div>
  );
}
