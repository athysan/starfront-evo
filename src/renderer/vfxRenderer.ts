import type { BattleEffect, BattleProjectile, BattleUnit } from '../types/game';

const INK = '#070b14';

export function drawUnitBars(ctx: CanvasRenderingContext2D, unit: BattleUnit): void {
  if (unit.hp <= 0) return;

  const isPlayer = unit.team === 'player';
  const hpRatio = Math.max(0, Math.min(1, unit.hp / Math.max(1, unit.maxHp)));
  const hasShield = unit.maxShield > 0 && unit.shield > 0;
  const shieldRatio = hasShield
    ? Math.max(0, Math.min(1, unit.shield / Math.max(1, unit.maxShield)))
    : 0;

  // Keep mini drones completely uncluttered unless damaged
  if (unit.isMiniDrone && hpRatio >= 0.99 && !hasShield) {
    return;
  }

  const barW = unit.isBoss
    ? Math.max(72, unit.radius * 1.6)
    : unit.isMiniDrone
      ? 22
      : Math.max(30, Math.min(54, unit.radius * 1.75));
  const barH = unit.isBoss ? 7 : unit.isMiniDrone ? 3.5 : 4.5;
  const x = unit.x - barW / 2;
  const y = unit.y - unit.radius - (unit.isBoss ? 18 : 13);

  ctx.save();

  // HP bar background with dark cartoon ink border
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.roundRect(x - 1.5, y - 1.5, barW + 3, barH + 3, 3);
  ctx.fill();

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(x, y, barW, barH);

  // HP fill
  ctx.fillStyle = unit.isBoss ? '#f59e0b' : isPlayer ? '#22c55e' : '#f43f5e';
  if (hpRatio > 0) {
    ctx.fillRect(x, y, Math.max(2, barW * hpRatio), barH);
  }

  // Thin cyan shield strip directly above HP bar when shield is active
  if (hasShield) {
    const sy = y - 5;
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.roundRect(x - 1, sy - 1, barW + 2, 4, 2);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(x, sy, Math.max(2, barW * shieldRatio), 2.2);
  }

  // Minimal status indicator pips above bar
  let pipX = unit.x - 6;
  const pipY = (hasShield ? y - 5 : y) - 5;
  if (unit.slowTimer > 0) {
    ctx.fillStyle = '#67e8f9';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(pipX, pipY, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    pipX += 7;
  }
  if (unit.overclockTimer > 0) {
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(pipX, pipY, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    pipX += 7;
  }
  if (unit.empStunTimer > 0) {
    ctx.fillStyle = '#c084fc';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(pipX, pipY, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

export function drawProjectiles(
  ctx: CanvasRenderingContext2D,
  projectiles: BattleProjectile[],
): void {
  for (let i = 0; i < projectiles.length; i++) {
    const p = projectiles[i];
    const angle = Math.atan2(p.vy, p.vx);

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(angle);

    if (p.kind === 'laser') {
      const len = p.isCrit ? 34 : 26;
      const thick = p.isCrit ? 5.5 : 4;
      ctx.globalAlpha = 0.38;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.roundRect(-len * 0.65, -thick * 1.4, len * 1.15, thick * 2.8, thick);
      ctx.fill();

      ctx.globalAlpha = 1;
      ctx.fillStyle = p.color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(-len * 0.55, -thick * 0.65, len, thick * 1.3, 3);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(-len * 0.42, -thick * 0.25, len * 0.78, thick * 0.5, 2);
      ctx.fill();
    } else if (p.kind === 'missile') {
      // Trailing cartoon smoke puffs behind missile
      const lifeRatio = Math.max(0, Math.min(1, p.life / Math.max(0.01, p.maxLife)));
      ctx.fillStyle = 'rgba(226, 232, 240, 0.42)';
      for (let s = 1; s <= 3; s++) {
        const puffX = -8 - s * 7;
        const puffY = Math.sin(lifeRatio * 18 + s * 2.1) * 1.8;
        ctx.beginPath();
        ctx.arc(puffX, puffY, 3.6 - s * 0.6, 0, Math.PI * 2);
        ctx.fill();
      }

      // Thruster flame
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.moveTo(-6, -2.5);
      ctx.lineTo(-14, 0);
      ctx.lineTo(-6, 2.5);
      ctx.closePath();
      ctx.fill();

      // Missile body with dark ink outline
      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-6, -3.5);
      ctx.lineTo(4, -3.5);
      ctx.lineTo(9, 0);
      ctx.lineTo(4, 3.5);
      ctx.lineTo(-6, 3.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Colored warhead tip
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(3, -3);
      ctx.lineTo(8.5, 0);
      ctx.lineTo(3, 3);
      ctx.closePath();
      ctx.fill();
    } else if (p.kind === 'plasma') {
      const r = p.isCrit ? 7.5 : 5.5;
      ctx.globalAlpha = 0.34;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.75, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = 1;
      ctx.fillStyle = p.color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(1.2, -1, r * 0.45, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'cryo') {
      // Crystal cryo shard
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = '#67e8f9';
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = 1;
      ctx.fillStyle = '#a5f3fc';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(0, -4.5);
      ctx.lineTo(-9, 0);
      ctx.lineTo(0, 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(6, 0);
      ctx.lineTo(0, -2);
      ctx.lineTo(-4, 0);
      ctx.lineTo(0, 2);
      ctx.closePath();
      ctx.fill();
    } else if (p.kind === 'turret') {
      // Heavy mothership turret cannon bolt
      ctx.globalAlpha = 0.36;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.roundRect(-14, -5.5, 24, 11, 5);
      ctx.fill();

      ctx.globalAlpha = 1;
      ctx.fillStyle = p.color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(-10, -3.5, 19, 7, 3.5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(-6, -1.5, 12, 3, 1.5);
      ctx.fill();
    } else {
      // 'bolt' & 'drone_shot'
      const isDrone = p.kind === 'drone_shot';
      const len = isDrone ? 9 : p.isCrit ? 17 : 13;
      const halfH = isDrone ? 2 : p.isCrit ? 3.6 : 2.7;

      ctx.globalAlpha = 0.35;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.roundRect(-len * 0.85, -halfH * 1.6, len * 1.5, halfH * 3.2, halfH * 1.6);
      ctx.fill();

      ctx.globalAlpha = 1;
      ctx.fillStyle = p.color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = isDrone ? 1.5 : 1.9;
      ctx.beginPath();
      ctx.roundRect(-len * 0.5, -halfH, len, halfH * 2, halfH);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(-len * 0.32, -halfH * 0.45, len * 0.68, halfH * 0.9, halfH * 0.45);
      ctx.fill();
    }

    ctx.restore();
  }
}

function drawExplosion(ctx: CanvasRenderingContext2D, e: BattleEffect): void {
  const progress = 1 - Math.max(0, Math.min(1, e.life / Math.max(0.01, e.maxLife)));
  const maxR = e.radius ?? 34;

  ctx.save();
  ctx.translate(e.x, e.y);

  // Outer comic puff ring
  if (progress > 0.18) {
    const ringAlpha = Math.max(0, 1 - (progress - 0.18) / 0.82);
    const ringR = maxR * (0.4 + progress * 0.95);
    ctx.globalAlpha = ringAlpha * 0.72;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, ringR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, ringR, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Cartoon fireball lobes
  if (progress < 0.78) {
    const fireAlpha = 1 - progress / 0.78;
    const fireR = maxR * (0.35 + Math.sin(progress * Math.PI * 0.7) * 0.75);
    ctx.globalAlpha = fireAlpha;
    ctx.fillStyle = e.color || '#f97316';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    const lobes = 7;
    for (let k = 0; k < lobes * 2; k++) {
      const ang = (k / (lobes * 2)) * Math.PI * 2 + e.id * 0.7;
      const rad = k % 2 === 0 ? fireR : fireR * 0.68;
      const px = Math.cos(ang) * rad;
      const py = Math.sin(ang) * rad;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Blinding initial flash core
  if (progress < 0.42) {
    const flashAlpha = 1 - progress / 0.42;
    const flashR = maxR * (0.55 - progress * 0.7);
    ctx.globalAlpha = flashAlpha;
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(3, flashR), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(2, flashR * 0.55), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawLightningArc(ctx: CanvasRenderingContext2D, e: BattleEffect): void {
  const x2 = e.x2 ?? e.x + 60;
  const y2 = e.y2 ?? e.y;
  const alpha = Math.max(0, Math.min(1, e.life / Math.max(0.01, e.maxLife)));

  const dx = x2 - e.x;
  const dy = y2 - e.y;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = -dy / dist;
  const ny = dx / dist;
  const segs = 6;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const buildPath = () => {
    ctx.beginPath();
    ctx.moveTo(e.x, e.y);
    for (let s = 1; s < segs; s++) {
      const t = s / segs;
      const jitter = Math.sin(e.id * 13.7 + s * 4.3 + e.life * 45) * 14;
      ctx.lineTo(e.x + dx * t + nx * jitter, e.y + dy * t + ny * jitter);
    }
    ctx.lineTo(x2, y2);
  };

  ctx.strokeStyle = e.color || '#38bdf8';
  ctx.lineWidth = 6;
  buildPath();
  ctx.stroke();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.2;
  buildPath();
  ctx.stroke();
  ctx.restore();
}

export function drawEffects(
  ctx: CanvasRenderingContext2D,
  effects: BattleEffect[],
  arenaWidth: number,
  arenaHeight: number,
): void {
  for (let i = 0; i < effects.length; i++) {
    const e = effects[i];
    const ratio = Math.max(0, Math.min(1, e.life / Math.max(0.01, e.maxLife)));
    const progress = 1 - ratio;

    if (e.kind === 'explosion') {
      drawExplosion(ctx, e);
    } else if (e.kind === 'hit_spark') {
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.globalAlpha = ratio;
      const r = (e.radius ?? 14) * (0.45 + progress * 0.75);
      ctx.fillStyle = e.color || '#fde047';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let k = 0; k < 8; k++) {
        const ang = (k / 8) * Math.PI * 2 + e.id * 0.5;
        const rad = k % 2 === 0 ? r : r * 0.3;
        const px = Math.cos(ang) * rad;
        const py = Math.sin(ang) * rad;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else if (e.kind === 'beam') {
      const x2 = e.x2 ?? e.x + 120;
      const y2 = e.y2 ?? e.y;
      ctx.save();
      ctx.globalAlpha = ratio;
      ctx.lineCap = 'round';
      ctx.strokeStyle = e.color || '#38bdf8';
      ctx.lineWidth = 8 * ratio + 2;
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3 * ratio + 1;
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.restore();
    } else if (e.kind === 'lightning') {
      drawLightningArc(ctx, e);
    } else if (e.kind === 'shield_pulse') {
      const r = (e.radius ?? 68) * (0.3 + progress * 0.85);
      ctx.save();
      ctx.globalAlpha = ratio * 0.85;
      ctx.strokeStyle = e.color || '#38bdf8';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(e.x, e.y, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
      ctx.beginPath();
      ctx.arc(e.x, e.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (e.kind === 'cryo_ring') {
      const r = (e.radius ?? 46) * (0.28 + progress * 0.85);
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.globalAlpha = ratio * 0.9;
      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();

      for (let k = 0; k < 6; k++) {
        const ang = (k / 6) * Math.PI * 2 + progress * 0.4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * (r - 5), Math.sin(ang) * (r - 5));
        ctx.lineTo(Math.cos(ang) * (r + 5), Math.sin(ang) * (r + 5));
        ctx.stroke();
      }
      ctx.restore();
    } else if (e.kind === 'heal_beam') {
      const x2 = e.x2 ?? e.x + 60;
      const y2 = e.y2 ?? e.y;
      ctx.save();
      ctx.globalAlpha = ratio;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.strokeStyle = '#ecfdf5';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      // Tiny '+' heal spark at target
      ctx.strokeStyle = '#6ee7b7';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x2 - 5, y2);
      ctx.lineTo(x2 + 5, y2);
      ctx.moveTo(x2, y2 - 5);
      ctx.lineTo(x2, y2 + 5);
      ctx.stroke();
      ctx.restore();
    } else if (e.kind === 'orbital_beam') {
      // Giant lane-sweeping orbital strike + vertical targeting pillar
      const laneY = e.y;
      const beamH = (e.radius ?? 56) * (0.45 + 0.55 * Math.sin(ratio * Math.PI));
      ctx.save();
      ctx.globalAlpha = Math.min(1, ratio * 1.25);

      // Lane flash bloom
      const grad = ctx.createLinearGradient(0, laneY - beamH, 0, laneY + beamH);
      grad.addColorStop(0, 'rgba(56, 189, 248, 0)');
      grad.addColorStop(0.5, 'rgba(56, 189, 248, 0.55)');
      grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, laneY - beamH, arenaWidth, beamH * 2);

      // Horizontal mega laser beam across the entire arena lane
      ctx.fillStyle = e.color || '#38bdf8';
      ctx.fillRect(88, laneY - beamH * 0.42, arenaWidth - 176, beamH * 0.84);

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(88, laneY - beamH * 0.18, arenaWidth - 176, beamH * 0.36);

      // Vertical orbital satellite beam drop at impact focal x
      const impactX = e.x > 100 ? e.x : arenaWidth * 0.55;
      ctx.fillStyle = 'rgba(125, 211, 252, 0.48)';
      ctx.fillRect(impactX - 24, 0, 48, laneY);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(impactX - 8, 0, 16, laneY);

      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(impactX, laneY, 54 * (1 + progress), 20 * (1 + progress), 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.restore();
    } else if (e.kind === 'emp_wave') {
      const maxR = e.radius ?? Math.max(arenaWidth, arenaHeight) * 0.72;
      const r = maxR * (0.08 + progress * 0.92);
      ctx.save();
      ctx.globalAlpha = ratio * 0.9;

      ctx.strokeStyle = '#60a5fa';
      ctx.lineWidth = 10 * ratio + 2;
      ctx.beginPath();
      ctx.arc(e.x, e.y, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(e.x, e.y, r, 0, Math.PI * 2);
      ctx.stroke();

      // Crackling perimeter arcs
      ctx.strokeStyle = '#a78bfa';
      ctx.lineWidth = 2.5;
      for (let k = 0; k < 8; k++) {
        const a0 = (k / 8) * Math.PI * 2 + progress * 2.5;
        ctx.beginPath();
        ctx.arc(e.x, e.y, r + Math.sin(k * 3 + progress * 12) * 8, a0, a0 + 0.22);
        ctx.stroke();
      }
      ctx.restore();
    } else if (e.kind === 'overdrive_flash') {
      ctx.save();
      ctx.globalAlpha = ratio * 0.35;
      ctx.strokeStyle = e.color || '#facc15';
      ctx.lineWidth = 14;
      ctx.strokeRect(7, 7, arenaWidth - 14, arenaHeight - 14);

      ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
      ctx.fillRect(0, 0, arenaWidth, arenaHeight);
      ctx.restore();
    } else if (e.kind === 'floating_text' && e.text) {
      const rise = progress * 24;
      ctx.save();
      ctx.globalAlpha = Math.min(1, ratio * 1.4);
      const isCrit = e.text.includes('!') || e.text.includes('CRIT');
      ctx.font = isCrit
        ? '800 15px "Chakra Petch", "Space Grotesk", sans-serif'
        : '700 12px "Chakra Petch", "Space Grotesk", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.strokeText(e.text, e.x, e.y - rise);
      ctx.fillStyle = e.color || '#ffffff';
      ctx.fillText(e.text, e.x, e.y - rise);
      ctx.restore();
    }
  }
}
