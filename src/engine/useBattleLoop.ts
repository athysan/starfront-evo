import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SHIP_CLASS_ORDER } from '../data/ships';
import type {
  BattleHudSnapshot,
  BattleOutcome,
  LaneIndex,
  LaneMode,
  SaveState,
  ShipClassId,
  StageSpec,
  SuperWeaponId,
} from '../types/game';
import { sfx } from './audio';
import { BattleEngine } from './battleEngine';

export interface BattleLoopActions {
  deployShip: (classId: ShipClassId, laneOverride?: LaneIndex) => boolean;
  upgradeReactor: () => boolean;
  triggerSuperWeapon: (id: SuperWeaponId) => boolean;
  setLane: (lane: LaneMode) => void;
  setSpeed: (mult: 1 | 2) => void;
  togglePause: () => void;
  syncHudNow: () => void;
}

export interface UseBattleLoopResult {
  engineRef: React.MutableRefObject<BattleEngine | null>;
  hud: BattleHudSnapshot;
  actions: BattleLoopActions;
}

const HUD_SYNC_INTERVAL_MS = 55; // ~18 Hz

function getStageKey(stageOrEndless: StageSpec | 'endless'): string {
  return stageOrEndless === 'endless' ? 'endless' : stageOrEndless.id;
}

export function useBattleLoop(
  save: SaveState,
  stageOrEndless: StageSpec | 'endless',
  onComplete?: (outcome: BattleOutcome) => void,
): UseBattleLoopResult {
  const stageKey = getStageKey(stageOrEndless);
  const saveRef = useRef<SaveState>(save);
  saveRef.current = save;

  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const engineRef = useRef<BattleEngine | null>(null);
  const activeStageKeyRef = useRef<string>(stageKey);
  const completedNotifiedRef = useRef<boolean>(false);

  if (!engineRef.current || activeStageKeyRef.current !== stageKey) {
    engineRef.current = new BattleEngine(saveRef.current, stageOrEndless);
    activeStageKeyRef.current = stageKey;
    completedNotifiedRef.current = false;
  }

  const [hud, setHud] = useState<BattleHudSnapshot>(() =>
    engineRef.current!.getHudSnapshot(),
  );

  useEffect(() => {
    if (activeStageKeyRef.current !== stageKey || !engineRef.current) {
      engineRef.current = new BattleEngine(saveRef.current, stageOrEndless);
      activeStageKeyRef.current = stageKey;
      completedNotifiedRef.current = false;
      setHud(engineRef.current.getHudSnapshot());
    }
  }, [stageKey, stageOrEndless]);

  const notifyCompleteIfFinished = useCallback((engine: BattleEngine) => {
    if (
      engine.state.status !== 'running' &&
      engine.state.outcome &&
      !completedNotifiedRef.current
    ) {
      completedNotifiedRef.current = true;
      onCompleteRef.current?.(engine.state.outcome);
    }
  }, []);

  const syncHudNow = useCallback(() => {
    const engine = engineRef.current;
    if (engine) {
      setHud(engine.getHudSnapshot());
      notifyCompleteIfFinished(engine);
    }
  }, [notifyCompleteIfFinished]);

  const actions = useMemo<BattleLoopActions>(
    () => ({
      deployShip: (classId, laneOverride) => {
        const engine = engineRef.current;
        if (!engine) return false;
        const ok = engine.deployShip(classId, laneOverride);
        if (ok) {
          syncHudNow();
        }
        return ok;
      },
      upgradeReactor: () => {
        const engine = engineRef.current;
        if (!engine) return false;
        const ok = engine.upgradeReactor();
        if (ok) {
          syncHudNow();
        }
        return ok;
      },
      triggerSuperWeapon: (id) => {
        const engine = engineRef.current;
        if (!engine) return false;
        const ok = engine.triggerSuperWeapon(id);
        if (ok) {
          syncHudNow();
        }
        return ok;
      },
      setLane: (lane) => {
        const engine = engineRef.current;
        if (!engine) return;
        engine.setLane(lane);
        sfx.playClick();
        syncHudNow();
      },
      setSpeed: (mult) => {
        const engine = engineRef.current;
        if (!engine) return;
        engine.setSpeed(mult);
        sfx.playClick();
        syncHudNow();
      },
      togglePause: () => {
        const engine = engineRef.current;
        if (!engine) return;
        engine.setPaused(!engine.state.paused);
        sfx.playClick();
        syncHudNow();
      },
      syncHudNow,
    }),
    [syncHudNow],
  );

  // Main animation frame simulation loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let lastHudSync = lastTime;

    const tick = (now: number): void => {
      const dtSec = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      const engine = engineRef.current;
      if (engine) {
        const prevStatus = engine.state.status;
        engine.step(dtSec);
        const nextStatus = engine.state.status;
        const statusChanged = nextStatus !== prevStatus;

        if (statusChanged || now - lastHudSync >= HUD_SYNC_INTERVAL_MS) {
          lastHudSync = now;
          setHud(engine.getHudSnapshot());
        }

        notifyCompleteIfFinished(engine);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [stageKey, notifyCompleteIfFinished]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'Backquote' || e.key === 'F9') return;
      if (document.querySelector('dialog[open]:modal')) return;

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

      const engine = engineRef.current;
      if (!engine || engine.state.status !== 'running') return;

      const key = e.key.toLowerCase();

      if (e.code === 'Space' || key === ' ') {
        if (e.repeat) return;
        e.preventDefault();
        actions.togglePause();
        return;
      }

      if (key >= '1' && key <= '6') {
        if (e.repeat) return;
        const idx = Number(key) - 1;
        const classId = SHIP_CLASS_ORDER[idx];
        if (classId) {
          actions.deployShip(classId);
        }
        return;
      }

      switch (key) {
        case 'q':
          actions.setLane(0);
          break;
        case 'w':
          actions.setLane(1);
          break;
        case 'e':
          actions.setLane(2);
          break;
        case 'a':
          actions.setLane('auto');
          break;
        case 'r':
          if (!e.repeat) actions.upgradeReactor();
          break;
        case 'z':
          if (!e.repeat) actions.triggerSuperWeapon('orbital_beam');
          break;
        case 'x':
          if (!e.repeat) actions.triggerSuperWeapon('emp_pulse');
          break;
        case 'c':
          if (!e.repeat) actions.triggerSuperWeapon('fleet_overdrive');
          break;
        case 'f':
          if (!e.repeat) {
            actions.setSpeed(engine.state.speedMultiplier === 1 ? 2 : 1);
          }
          break;
        default:
          break;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [actions]);

  return {
    engineRef,
    hud,
    actions,
  };
}
