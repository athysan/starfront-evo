import { useEffect, useRef } from 'react';
import { getShipNode } from '../data/ships';
import { ENEMY_SPECS } from '../data/stages';
import type {
  EnemyArchetypeId,
  EvolutionBranch,
  EvolutionTier,
  ShipClassId,
} from '../types/game';
import { drawEnemyShip, drawPlayerShip } from './shipSprites';

export interface ShipPreviewCanvasProps {
  classId?: ShipClassId;
  tier?: EvolutionTier;
  branch?: EvolutionBranch;
  enemyId?: EnemyArchetypeId;
  accentColor?: string;
  width?: number;
  height?: number;
  animate?: boolean;
  className?: string;
}

function getPlayerBounds(
  classId: ShipClassId,
  tier: EvolutionTier,
): { w: number; h: number } {
  const baseByClass: Record<ShipClassId, [number, number]> = {
    scout: [44, 30],
    fighter: [50, 34],
    corvette: [50, 38],
    frigate: [54, 42],
    support: [48, 36],
    gunship: [64, 44],
  };
  const [bw, bh] = baseByClass[classId];
  const tierScale = 1 + (tier - 1) * 0.14;
  return { w: bw * tierScale, h: bh * tierScale };
}

function getEnemyBounds(enemyId: EnemyArchetypeId): { w: number; h: number } {
  if (
    enemyId === 'boss_iron_hulk' ||
    enemyId === 'boss_brood_queen' ||
    enemyId === 'boss_solar_dreadnought'
  ) {
    return { w: 126, h: 100 };
  }
  const spec = ENEMY_SPECS[enemyId];
  const r = spec?.radius ?? 20;
  return { w: r * 2.5 + 14, h: r * 2.1 + 8 };
}

export function ShipPreviewCanvas({
  classId,
  tier = 1,
  branch = 'base',
  enemyId,
  accentColor,
  width = 80,
  height = 56,
  animate = false,
  className,
}: ShipPreviewCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    const resolvedClass: ShipClassId = classId ?? 'fighter';
    const resolvedBranch: EvolutionBranch = tier >= 3 && branch === 'base' ? 'A' : branch;

    const drawFrame = (timeSec: number) => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const bobY = animate ? Math.sin(timeSec * 2.6) * 2.2 : 0;

      if (enemyId) {
        const spec = ENEMY_SPECS[enemyId];
        const primary = spec?.primaryColor ?? '#be123c';
        const accent = accentColor ?? spec?.accentColor ?? '#fb923c';
        const bounds = getEnemyBounds(enemyId);
        const scale = Math.max(
          0.35,
          Math.min(2.2, Math.min((width * 0.82) / bounds.w, (height * 0.82) / bounds.h)),
        );

        ctx.save();
        ctx.translate(width * 0.5 - 3, height * 0.5 + bobY);
        ctx.scale(scale, scale);
        drawEnemyShip(ctx, enemyId, primary, accent, timeSec, {
          radius: spec?.radius,
        });
        ctx.restore();
      } else {
        const node = getShipNode(resolvedClass, tier, resolvedBranch);
        const accent = accentColor ?? node?.accentColor ?? '#38bdf8';
        const bounds = getPlayerBounds(resolvedClass, tier);
        const scale = Math.max(
          0.4,
          Math.min(2.3, Math.min((width * 0.82) / bounds.w, (height * 0.82) / bounds.h)),
        );

        ctx.save();
        ctx.translate(width * 0.5 + 3, height * 0.5 + bobY);
        ctx.scale(scale, scale);
        drawPlayerShip(ctx, resolvedClass, tier, resolvedBranch, accent, timeSec);
        ctx.restore();
      }
    };

    if (!animate) {
      drawFrame(0.35);
      return;
    }

    let rafId = 0;
    const tick = (nowMs: number) => {
      drawFrame(nowMs * 0.001);
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [classId, tier, branch, enemyId, accentColor, width, height, animate]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      className={className ? `block shrink-0 ${className}` : 'block shrink-0'}
      aria-hidden="true"
    />
  );
}
