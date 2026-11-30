import { useEffect, useRef, type MouseEvent, type MutableRefObject } from 'react';
import { ENEMY_SPECS } from '../data/stages';
import type { BattleEngine } from '../engine/battleEngine';
import type { EnemyArchetypeId, LaneIndex } from '../types/game';
import { drawMothership, drawEnemyShip, drawPlayerShip } from './shipSprites';
import { drawSpaceBackdrop } from './spaceBackdrop';
import { drawEffects, drawProjectiles, drawUnitBars } from './vfxRenderer';

export interface BattleCanvasProps {
  engineRef: MutableRefObject<BattleEngine | null>;
  onLaneClick?: (lane: LaneIndex) => void;
}

const LOGICAL_WIDTH = 1280;
const LOGICAL_HEIGHT = 540;
const TARGET_ASPECT = LOGICAL_WIDTH / LOGICAL_HEIGHT;

export function BattleCanvas({ engineRef, onLaneClick }: BattleCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const containerAspect = rect.width / rect.height;
      let fitW = rect.width;
      let fitH = rect.height;
      if (containerAspect > TARGET_ASPECT) {
        fitH = rect.height;
        fitW = fitH * TARGET_ASPECT;
      } else {
        fitW = rect.width;
        fitH = fitW / TARGET_ASPECT;
      }

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.style.width = `${Math.floor(fitW)}px`;
      canvas.style.height = `${Math.floor(fitH)}px`;
      canvas.width = Math.max(1, Math.round(fitW * dpr));
      canvas.height = Math.max(1, Math.round(fitH * dpr));
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(container);
    window.addEventListener('resize', resize);

    let rafId = 0;
    const render = (nowMs: number) => {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const engine = engineRef.current;
        if (!engine) {
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.fillStyle = '#090e1a';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        } else {
          const state = engine.state;
          const timeSec = nowMs * 0.001;
          const scaleX = canvas.width / state.arenaWidth;
          const scaleY = canvas.height / state.arenaHeight;

          ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
          ctx.save();

          if (state.screenShake > 0.05) {
            const mag = Math.min(14, state.screenShake);
            const sx = Math.sin(timeSec * 67) * mag * 0.75;
            const sy = Math.cos(timeSec * 83) * mag * 0.75;
            ctx.translate(sx, sy);
          }

          // 1. Space backdrop & 3-lane flight corridors
          drawSpaceBackdrop(ctx, state, timeSec);

          // 2. Player & Enemy Motherships
          drawMothership(ctx, state.playerBase, timeSec);
          drawMothership(ctx, state.enemyBase, timeSec);

          // 3. Fleet units sorted back-to-front by Y
          const sortedUnits = [...state.units].sort((a, b) => a.y - b.y);
          for (let i = 0; i < sortedUnits.length; i++) {
            const unit = sortedUnits[i];
            ctx.save();
            ctx.translate(unit.x, unit.y);

            if (unit.team === 'player') {
              drawPlayerShip(
                ctx,
                unit.shipClassId ?? 'fighter',
                unit.tier ?? 1,
                unit.branch ?? 'base',
                unit.accentColor,
                timeSec,
                {
                  isMiniDrone: unit.isMiniDrone,
                  recoil: unit.recoilOffset,
                  hitFlash: unit.hitFlashTimer > 0,
                  shieldActive: unit.shield > 0 || unit.barrierTimer > 0,
                  overclocked: unit.overclockTimer > 0 || state.overdriveActiveTimer > 0,
                  slowed: unit.slowTimer > 0,
                },
              );
            } else {
              const enemyId: EnemyArchetypeId = unit.enemyId ?? 'pirate_skiff';
              const spec = ENEMY_SPECS[enemyId];
              drawEnemyShip(
                ctx,
                enemyId,
                spec?.primaryColor ?? '#b91c1c',
                unit.accentColor || spec?.accentColor || '#fb923c',
                timeSec,
                {
                  radius: unit.radius,
                  recoil: unit.recoilOffset,
                  hitFlash: unit.hitFlashTimer > 0,
                  shieldActive: unit.shield > 0 || unit.barrierTimer > 0,
                  slowed: unit.slowTimer > 0,
                  empStunned: unit.empStunTimer > 0,
                },
              );
            }

            ctx.restore();
          }

          // 4. Clutter-free Unit HP + Shield bars above units
          for (let i = 0; i < sortedUnits.length; i++) {
            drawUnitBars(ctx, sortedUnits[i]);
          }

          // 5. Projectiles
          drawProjectiles(ctx, state.projectiles);

          // 6. Explosions, beams, lightning, orbital strikes, floating combat text
          drawEffects(ctx, state.effects, state.arenaWidth, state.arenaHeight);

          ctx.restore();
        }
      }
      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
      window.removeEventListener('resize', resize);
    };
  }, [engineRef]);

  const handleClick = (e: MouseEvent<HTMLCanvasElement>) => {
    if (!onLaneClick) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.height <= 0) return;

    const arenaHeight = engineRef.current?.state.arenaHeight ?? LOGICAL_HEIGHT;
    const laneYs = engineRef.current?.state.laneYs ?? [135, 270, 405];
    const logicalY = ((e.clientY - rect.top) / rect.height) * arenaHeight;

    let bestLane: LaneIndex = 0;
    let bestDist = Infinity;
    for (let i = 0; i < 3; i++) {
      const dist = Math.abs(logicalY - laneYs[i]);
      if (dist < bestDist) {
        bestDist = dist;
        bestLane = i as LaneIndex;
      }
    }
    onLaneClick(bestLane);
  };

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full flex items-center justify-center overflow-hidden bg-[#060a15]"
    >
      <canvas
        ref={canvasRef}
        onClick={handleClick}
        className={onLaneClick ? 'cursor-pointer block select-none' : 'block select-none'}
        aria-label="STARFRONT EVO Space Battle Arena"
      />
    </div>
  );
}
