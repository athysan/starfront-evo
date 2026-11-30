import { useCallback, useEffect, useRef, useState } from 'react';
import { AdminPanel } from './components/AdminPanel';
import { BattleHud } from './components/BattleHud';
import { FleetEvolutionView } from './components/FleetEvolutionView';
import { HangarLayout, type HangarTab } from './components/HangarLayout';
import { ModuleGridView } from './components/ModuleGridView';
import { MothershipView } from './components/MothershipView';
import { StarMapView } from './components/StarMapView';
import { TitleScreen } from './components/TitleScreen';
import { STAGES } from './data/stages';
import { sfx } from './engine/audio';
import type { BattleEngine } from './engine/battleEngine';
import { applyBattleOutcome } from './state/progression';
import {
  clearSlot,
  createSlotSave,
  duplicateSlot,
  loadSaveStore,
  persistSaveStore,
  renameSlot,
} from './state/saveStore';
import type {
  BattleOutcome,
  SaveSlotId,
  SaveState,
  SaveStoreBundle,
  StageSpec,
} from './types/game';

type Screen = 'title' | 'hangar' | 'battle';

export function App() {
  const [screen, setScreen] = useState<Screen>('title');
  const [hangarTab, setHangarTab] = useState<HangarTab>('starmap');
  const [bundle, setBundle] = useState<SaveStoreBundle>(() => loadSaveStore());
  const [activeStage, setActiveStage] = useState<StageSpec | 'endless'>(
    STAGES[0],
  );
  const [battleKey, setBattleKey] = useState<number>(0);
  const [lastOutcome, setLastOutcome] = useState<BattleOutcome | null>(null);
  const [adminOpen, setAdminOpen] = useState<boolean>(false);

  const liveBattleEngineRef = useRef<BattleEngine | null>(null);
  const syncBattleHudRef = useRef<(() => void) | null>(null);

  const activeSlotId = bundle.activeSlotId;
  const activeSave =
    bundle.slots[activeSlotId] ?? createSlotSave(activeSlotId);

  const updateActiveSave = useCallback(
    (updater: (prev: SaveState) => SaveState) => {
      setBundle((prevBundle) => {
        const current =
          prevBundle.slots[prevBundle.activeSlotId] ??
          createSlotSave(prevBundle.activeSlotId);
        const updated = updater(current);
        return {
          ...prevBundle,
          slots: {
            ...prevBundle.slots,
            [prevBundle.activeSlotId]: updated,
          },
        };
      });
    },
    [],
  );

  // Persist multi-slot bundle and sync mute state
  useEffect(() => {
    persistSaveStore(bundle);
    sfx.setMuted(activeSave.soundMuted);
  }, [bundle, activeSave.soundMuted]);

  // Track playtime in seconds while active in Hangar or Battle
  useEffect(() => {
    if (screen === 'title') return;
    const timer = window.setInterval(() => {
      setBundle((prev) => {
        const cur = prev.slots[prev.activeSlotId];
        if (!cur) return prev;
        return {
          ...prev,
          slots: {
            ...prev.slots,
            [prev.activeSlotId]: {
              ...cur,
              playTimeSec: cur.playTimeSec + 1,
              lastPlayedAt: Date.now(),
            },
          },
        };
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [screen]);

  // Global hotkey (` or F9) to toggle Admin Panel
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target;
      if (
        target instanceof HTMLElement &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.code === 'Backquote' || e.key === 'F9') {
        e.preventDefault();
        setAdminOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleToggleMute = useCallback(() => {
    updateActiveSave((prev) => {
      const nextMuted = !prev.soundMuted;
      sfx.setMuted(nextMuted);
      if (!nextMuted) {
        sfx.playClick();
      }
      return { ...prev, soundMuted: nextMuted };
    });
  }, [updateActiveSave]);

  const handleSelectSlot = useCallback((slotId: SaveSlotId) => {
    setBundle((prev) => {
      if (!prev.slots[slotId]) return prev;
      return { ...prev, activeSlotId: slotId };
    });
  }, []);

  const handlePlaySlot = useCallback((slotId: SaveSlotId) => {
    setBundle((prev) => {
      const existing = prev.slots[slotId] ?? createSlotSave(slotId);
      return {
        ...prev,
        activeSlotId: slotId,
        slots: {
          ...prev.slots,
          [slotId]: { ...existing, lastPlayedAt: Date.now() },
        },
      };
    });
    setHangarTab('starmap');
    setScreen('hangar');
  }, []);

  const handleCreateSlot = useCallback((slotId: SaveSlotId) => {
    setBundle((prev) => ({
      ...prev,
      activeSlotId: slotId,
      slots: {
        ...prev.slots,
        [slotId]: createSlotSave(slotId),
      },
    }));
  }, []);

  const handleClearSlot = useCallback((slotId: SaveSlotId) => {
    setBundle((prev) => clearSlot(prev, slotId));
  }, []);

  const handleDuplicateSlot = useCallback(
    (fromSlot: SaveSlotId, toSlot: SaveSlotId) => {
      setBundle((prev) => duplicateSlot(prev, fromSlot, toSlot));
    },
    [],
  );

  const handleRenameSlot = useCallback((slotId: SaveSlotId, name: string) => {
    setBundle((prev) => renameSlot(prev, slotId, name));
  }, []);

  const handleLaunchBattle = useCallback((target: StageSpec | 'endless') => {
    setActiveStage(target);
    setLastOutcome(null);
    setBattleKey((k) => k + 1);
    setScreen('battle');
  }, []);

  const handleBattleComplete = useCallback(
    (outcome: BattleOutcome) => {
      updateActiveSave((prev) => applyBattleOutcome(prev, outcome));
      setLastOutcome(outcome);
    },
    [updateActiveSave],
  );

  const handleRetreat = useCallback(() => {
    setLastOutcome(null);
    setAdminOpen(false);
    setScreen('hangar');
  }, []);

  const handleReplay = useCallback(() => {
    setLastOutcome(null);
    setBattleKey((k) => k + 1);
  }, []);

  const nextStage =
    activeStage !== 'endless'
      ? STAGES.find((s) => s.stageNumber === activeStage.stageNumber + 1)
      : undefined;

  const handleNextStage = useCallback(() => {
    if (!nextStage) {
      setLastOutcome(null);
      setScreen('hangar');
      return;
    }
    setActiveStage(nextStage);
    setLastOutcome(null);
    setBattleKey((k) => k + 1);
  }, [nextStage]);

  const registerBattleBridge = useCallback(
    (engineRef: React.MutableRefObject<BattleEngine | null>, syncHud: () => void) => {
      liveBattleEngineRef.current = engineRef.current;
      syncBattleHudRef.current = syncHud;
    },
    [],
  );

  return (
    <>
      {screen === 'title' && (
        <TitleScreen
          bundle={bundle}
          onSelectSlot={handleSelectSlot}
          onPlaySlot={handlePlaySlot}
          onCreateSlot={handleCreateSlot}
          onClearSlot={handleClearSlot}
          onDuplicateSlot={handleDuplicateSlot}
          onRenameSlot={handleRenameSlot}
          onToggleMute={handleToggleMute}
          onOpenAdmin={() => setAdminOpen(true)}
        />
      )}

      {screen === 'hangar' && (
        <HangarLayout
          save={activeSave}
          activeSlotId={activeSlotId}
          activeTab={hangarTab}
          onSelectTab={setHangarTab}
          onToggleMute={handleToggleMute}
          onBackToTitle={() => {
            setAdminOpen(false);
            setScreen('title');
          }}
          onOpenAdmin={() => setAdminOpen(true)}
        >
          {hangarTab === 'starmap' && (
            <StarMapView save={activeSave} onLaunchBattle={handleLaunchBattle} />
          )}
          {hangarTab === 'fleet' && (
            <FleetEvolutionView
              save={activeSave}
              onUpdateSave={updateActiveSave}
            />
          )}
          {hangarTab === 'modules' && (
            <ModuleGridView
              save={activeSave}
              onUpdateSave={updateActiveSave}
            />
          )}
          {hangarTab === 'mothership' && (
            <MothershipView
              save={activeSave}
              onUpdateSave={updateActiveSave}
            />
          )}
        </HangarLayout>
      )}

      {screen === 'battle' && (
        <BattleHud
          key={battleKey}
          save={activeSave}
          stageOrEndless={activeStage}
          lastOutcome={lastOutcome}
          hasNextStage={Boolean(nextStage)}
          adminOpen={adminOpen}
          onToggleAdmin={() => setAdminOpen((v) => !v)}
          onRegisterBattleBridge={registerBattleBridge}
          onBattleComplete={handleBattleComplete}
          onRetreat={handleRetreat}
          onToggleMute={handleToggleMute}
          onNextStage={handleNextStage}
          onReplay={handleReplay}
        />
      )}

      <AdminPanel
        open={adminOpen}
        mode={screen === 'battle' ? 'battle_drawer' : 'modal'}
        save={activeSave}
        activeSlotId={activeSlotId}
        onClose={() => setAdminOpen(false)}
        onUpdateSave={updateActiveSave}
        onLaunchStage={handleLaunchBattle}
        battleEngineRef={screen === 'battle' ? liveBattleEngineRef : undefined}
        onSyncBattleHud={() => syncBattleHudRef.current?.()}
      />
    </>
  );
}

export default App;
