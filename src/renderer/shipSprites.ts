import type {
  EnemyArchetypeId,
  EvolutionBranch,
  EvolutionTier,
  MothershipState,
  ShipClassId,
} from '../types/game';

const INK = '#070b14';

export interface PlayerShipDrawOpts {
  isMiniDrone?: boolean;
  recoil?: number;
  hitFlash?: boolean;
  shieldActive?: boolean;
  overclocked?: boolean;
  slowed?: boolean;
}

export interface EnemyShipDrawOpts {
  radius?: number;
  recoil?: number;
  hitFlash?: boolean;
  shieldActive?: boolean;
  slowed?: boolean;
  empStunned?: boolean;
}

type Point = readonly [number, number];

function drawPoly(
  ctx: CanvasRenderingContext2D,
  pts: readonly Point[],
  fill: string,
  lineWidth = 2.6,
  stroke = INK,
): void {
  if (pts.length === 0) return;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i][0], pts[i][1]);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (lineWidth > 0) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  }
}

function drawThruster(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  len: number,
  halfH: number,
  flameColor: string,
  timeSec: number,
  phase = 0,
  dir: 1 | -1 = -1,
): void {
  const flicker = 0.82 + 0.28 * Math.sin(timeSec * 38 + phase) * Math.cos(timeSec * 19 + phase);
  const tipX = x + dir * len * flicker;

  // Outer glow
  ctx.save();
  ctx.globalAlpha = 0.4;
  ctx.fillStyle = flameColor;
  ctx.beginPath();
  ctx.moveTo(x, y - halfH * 1.45);
  ctx.lineTo(tipX + dir * len * 0.25, y);
  ctx.lineTo(x, y + halfH * 1.45);
  ctx.closePath();
  ctx.fill();

  // Main cartoon flame
  ctx.globalAlpha = 0.95;
  ctx.fillStyle = flameColor;
  ctx.beginPath();
  ctx.moveTo(x, y - halfH);
  ctx.lineTo(tipX, y);
  ctx.lineTo(x, y + halfH);
  ctx.closePath();
  ctx.fill();

  // Hot white core
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(x, y - halfH * 0.45);
  ctx.lineTo(x + dir * len * 0.55 * flicker, y);
  ctx.lineTo(x, y + halfH * 0.45);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawCockpit(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  color = '#67e8f9',
): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Comic specular glint
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(x + rx * 0.16, y - ry * 0.28, rx * 0.42, ry * 0.25, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCoreNode(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  timeSec: number,
  phase = 0,
): void {
  const pulse = 0.85 + 0.15 * Math.sin(timeSec * 8 + phase);
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(x, y, r * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x - r * 0.22, y - r * 0.22, r * 0.36, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawApexCrestAndFins(
  ctx: CanvasRenderingContext2D,
  spanX: number,
  spanY: number,
  accent: string,
  timeSec: number,
): void {
  const float = Math.sin(timeSec * 5) * 1.6;
  // Floating plasma fins above and below wingtips
  drawPoly(
    ctx,
    [
      [-spanX * 0.65, -spanY - 3 - float],
      [spanX * 0.22, -spanY - 8 - float],
      [spanX * 0.05, -spanY + 1 - float],
      [-spanX * 0.78, -spanY + 2 - float],
    ],
    accent,
    2.2,
  );
  drawPoly(
    ctx,
    [
      [-spanX * 0.65, spanY + 3 + float],
      [spanX * 0.22, spanY + 8 + float],
      [spanX * 0.05, spanY - 1 + float],
      [-spanX * 0.78, spanY - 2 + float],
    ],
    accent,
    2.2,
  );
  // Heroic halo arc behind ship
  ctx.save();
  ctx.strokeStyle = accent;
  ctx.globalAlpha = 0.72;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(-spanX * 0.15, 0, spanY * 0.92, Math.PI * 0.66, Math.PI * 1.34);
  ctx.stroke();
  ctx.restore();
}

function drawStatusOverlays(
  ctx: CanvasRenderingContext2D,
  radius: number,
  timeSec: number,
  opts: {
    hitFlash?: boolean;
    shieldActive?: boolean;
    overclocked?: boolean;
    slowed?: boolean;
    empStunned?: boolean;
  },
  isPlayer: boolean,
): void {
  if (opts.hitFlash) {
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.95, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (opts.shieldActive) {
    const pulse = 0.72 + 0.25 * Math.sin(timeSec * 6);
    ctx.save();
    ctx.globalAlpha = 0.2 * pulse;
    ctx.fillStyle = isPlayer ? '#38bdf8' : '#a855f7';
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.25, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 0.85;
    ctx.strokeStyle = isPlayer ? '#7dd3fc' : '#d8b4fe';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.25, -0.95, 0.95);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.25, Math.PI - 0.75, Math.PI + 0.75);
    ctx.stroke();
    ctx.restore();
  }

  if (opts.overclocked) {
    ctx.save();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.75;
    const rot = timeSec * 4;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.16, rot, rot + 1.1);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.16, rot + Math.PI, rot + Math.PI + 1.1);
    ctx.stroke();
    ctx.restore();
  }

  if (opts.slowed) {
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#67e8f9';
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.08, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 0.9;
    ctx.fillStyle = '#cffafe';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 3; i++) {
      const ang = timeSec * 1.5 + (i * Math.PI * 2) / 3;
      const cx = Math.cos(ang) * radius * 0.92;
      const cy = Math.sin(ang) * radius * 0.92;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 4);
      ctx.lineTo(cx + 3, cy);
      ctx.lineTo(cx, cy + 4);
      ctx.lineTo(cx - 3, cy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  if (opts.empStunned) {
    ctx.save();
    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 2; i++) {
      const a = timeSec * 11 + i * Math.PI;
      const x1 = Math.cos(a) * radius * 0.85;
      const y1 = Math.sin(a) * radius * 0.85;
      const x2 = Math.cos(a + 0.9) * radius * 0.95;
      const y2 = Math.sin(a + 0.9) * radius * 0.95;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo((x1 + x2) * 0.45 + 5, (y1 + y2) * 0.45 - 5);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawScoutShip(
  ctx: CanvasRenderingContext2D,
  tier: EvolutionTier,
  branch: EvolutionBranch,
  accent: string,
  timeSec: number,
): number {
  const hullLight = '#e2e8f0';
  const hullMid = '#94a3b8';
  const hullDark = '#475569';

  if (tier === 1) {
    drawThruster(ctx, -12, 0, 12, 4, accent, timeSec);
    drawPoly(ctx, [[-12, -8], [14, 0], [-12, 8], [-8, 0]], hullMid);
    drawPoly(ctx, [[-8, -5], [14, 0], [-6, 0]], hullLight, 2);
    drawCockpit(ctx, 2, 0, 4.5, 2.6, accent);
    return 15;
  }

  if (tier === 2) {
    drawThruster(ctx, -14, -5, 13, 3.5, accent, timeSec, 0.5);
    drawThruster(ctx, -14, 5, 13, 3.5, accent, timeSec, 2.1);
    // Twin forward interceptor canards
    drawPoly(ctx, [[-13, -12], [10, -6], [2, -3], [-15, -5]], hullDark);
    drawPoly(ctx, [[-13, 12], [10, 6], [2, 3], [-15, 5]], hullDark);
    drawPoly(ctx, [[-11, -7], [17, 0], [-11, 7], [-7, 0]], hullLight);
    drawPoly(ctx, [[-8, 0], [17, 0], [-11, 7], [-7, 0]], hullMid, 2);
    drawCockpit(ctx, 3, 0, 5, 2.8, accent);
    return 18;
  }

  if (branch === 'B') {
    // Swarm Carrier (Tier 3) -> Hive Sovereign (Tier 4): Wide twin-bay drone carrier
    const isApex = tier === 4;
    if (isApex) {
      drawThruster(ctx, -19, -9, 14, 3.5, accent, timeSec, 0);
      drawThruster(ctx, -20, 0, 17, 4.5, accent, timeSec, 1.4);
      drawThruster(ctx, -19, 9, 14, 3.5, accent, timeSec, 2.8);
      drawApexCrestAndFins(ctx, 20, 19, accent, timeSec);
    } else {
      drawThruster(ctx, -18, -7, 13, 3.5, accent, timeSec, 0.4);
      drawThruster(ctx, -18, 7, 13, 3.5, accent, timeSec, 2.0);
    }
    // Wide outer drone carrier pods with glowing launch bays
    drawPoly(ctx, [[-17, -17], [8, -15], [12, -8], [-15, -8]], hullDark);
    drawPoly(ctx, [[-17, 17], [8, 15], [12, 8], [-15, 8]], hullDark);
    // Launch bay glow strips
    ctx.fillStyle = accent;
    ctx.fillRect(-2, -13.5, 9, 3.5);
    ctx.fillRect(-2, 10, 9, 3.5);
    // Central broad carrier fuselage
    drawPoly(ctx, [[-16, -9], [16, -6], [20, 0], [16, 6], [-16, 9]], hullLight);
    drawPoly(ctx, [[-16, 0], [20, 0], [16, 6], [-16, 9]], hullMid, 2);
    drawCoreNode(ctx, 3, 0, isApex ? 4.5 : 3.6, accent, timeSec);
    if (isApex) {
      drawPoly(ctx, [[-4, -5], [8, 0], [-4, 5]], '#fde047', 1.8);
    }
    return isApex ? 23 : 20;
  }

  // Branch A: Phantom Striker (Tier 3) -> Phantom Wraith (Tier 4): Razor stealth delta
  const isApex = tier === 4;
  if (isApex) {
    drawThruster(ctx, -18, -6, 14, 3, accent, timeSec, 0.2);
    drawThruster(ctx, -20, 0, 18, 4.2, accent, timeSec, 1.8);
    drawThruster(ctx, -18, 6, 14, 3, accent, timeSec, 3.1);
    drawApexCrestAndFins(ctx, 22, 17, accent, timeSec);
  } else {
    drawThruster(ctx, -17, -5, 13, 3, accent, timeSec, 0.5);
    drawThruster(ctx, -17, 5, 13, 3, accent, timeSec, 2.3);
  }
  // Razor sawtooth stealth delta wings
  drawPoly(ctx, [[-19, -16], [4, -5], [23, 0], [4, 5], [-19, 16], [-11, 7], [-16, 0], [-11, -7]], '#312e81');
  drawPoly(ctx, [[-14, -9], [23, 0], [-12, 0]], '#6366f1', 2);
  // Glowing phase slit visor
  drawPoly(ctx, [[0, -2.5], [12, 0], [0, 2.5]], accent, 1.8);
  return isApex ? 22 : 19;
}

function drawFighterShip(
  ctx: CanvasRenderingContext2D,
  tier: EvolutionTier,
  branch: EvolutionBranch,
  accent: string,
  timeSec: number,
): number {
  const hullLight = '#f1f5f9';
  const hullMid = '#cbd5e1';
  const wingBlue = '#2563eb';

  if (tier === 1) {
    drawThruster(ctx, -14, 0, 14, 4.5, accent, timeSec);
    drawPoly(ctx, [[-13, -13], [4, -4], [4, 4], [-13, 13], [-9, 0]], wingBlue);
    drawPoly(ctx, [[-13, -5], [16, 0], [-13, 5]], hullLight);
    drawPoly(ctx, [[-13, 0], [16, 0], [-13, 5]], hullMid, 2);
    drawCockpit(ctx, 3, 0, 4.5, 2.7, '#38bdf8');
    return 17;
  }

  if (tier === 2) {
    drawThruster(ctx, -16, -5, 14, 3.8, accent, timeSec, 0.4);
    drawThruster(ctx, -16, 5, 14, 3.8, accent, timeSec, 1.9);
    // Wing-mounted plasma barrels
    drawPoly(ctx, [[2, -13], [16, -11], [16, -8], [2, -8]], '#475569', 2);
    drawPoly(ctx, [[2, 13], [16, 11], [16, 8], [2, 8]], '#475569', 2);
    drawPoly(ctx, [[-15, -15], [6, -6], [6, 6], [-15, 15], [-10, 0]], wingBlue);
    drawPoly(ctx, [[-14, -6], [19, 0], [-14, 6]], hullLight);
    drawPoly(ctx, [[-14, 0], [19, 0], [-14, 6]], hullMid, 2);
    drawCockpit(ctx, 4, 0, 5.2, 3, accent);
    return 20;
  }

  if (branch === 'B') {
    // Rapid Vulcan (Tier 3) -> Gatling Tempest (Tier 4): Dual rotary vulcan pods
    const isApex = tier === 4;
    if (isApex) {
      drawThruster(ctx, -19, -8, 15, 3.8, accent, timeSec, 0);
      drawThruster(ctx, -20, 0, 18, 4.8, accent, timeSec, 1.2);
      drawThruster(ctx, -19, 8, 15, 3.8, accent, timeSec, 2.4);
      drawApexCrestAndFins(ctx, 22, 19, accent, timeSec);
    } else {
      drawThruster(ctx, -18, -6, 14, 3.8, accent, timeSec, 0.3);
      drawThruster(ctx, -18, 6, 14, 3.8, accent, timeSec, 1.9);
    }
    // Chunky shoulder vulcan gun pods + multi-barrels
    drawPoly(ctx, [[-8, -16], [10, -16], [12, -9], [-10, -9]], '#f59e0b');
    drawPoly(ctx, [[-8, 16], [10, 16], [12, 9], [-10, 9]], '#f59e0b');
    // Triple gatling barrels per pod
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    for (const sy of [-14, -12, -10, 10, 12, 14]) {
      ctx.fillStyle = '#64748b';
      ctx.fillRect(10, sy - 1, isApex ? 11 : 8, 2);
      ctx.strokeRect(10, sy - 1, isApex ? 11 : 8, 2);
    }
    // Armored fuselage
    drawPoly(ctx, [[-17, -8], [15, -5], [19, 0], [15, 5], [-17, 8]], hullLight);
    drawPoly(ctx, [[-17, 0], [19, 0], [15, 5], [-17, 8]], hullMid, 2);
    drawCockpit(ctx, 3, 0, 5.2, 3, '#fde047');
    return isApex ? 24 : 21;
  }

  // Branch A: Beam Lancer (Tier 3) -> Hyperion Lance (Tier 4): Twin long forward lance prongs
  const isApex = tier === 4;
  if (isApex) {
    drawThruster(ctx, -18, -7, 15, 3.6, accent, timeSec, 0.1);
    drawThruster(ctx, -20, 0, 19, 4.8, accent, timeSec, 1.5);
    drawThruster(ctx, -18, 7, 15, 3.6, accent, timeSec, 2.9);
    drawApexCrestAndFins(ctx, 23, 18, accent, timeSec);
  } else {
    drawThruster(ctx, -17, -5, 14, 3.6, accent, timeSec, 0.3);
    drawThruster(ctx, -17, 5, 14, 3.6, accent, timeSec, 2.1);
  }
  // Swept wing blades
  drawPoly(ctx, [[-17, -16], [2, -6], [2, 6], [-17, 16], [-11, 0]], isApex ? '#1d4ed8' : wingBlue);
  // Twin LONG forward lance prongs with glowing energy channel
  const lanceLen = isApex ? 28 : 24;
  drawPoly(ctx, [[-4, -7], [lanceLen, -3.5], [lanceLen - 4, -1.5], [-4, -3]], hullLight);
  drawPoly(ctx, [[-4, 7], [lanceLen, 3.5], [lanceLen - 4, 1.5], [-4, 3]], hullLight);
  // Glowing energy core channel between prongs
  ctx.fillStyle = accent;
  ctx.fillRect(6, -1.6, lanceLen - 8, 3.2);
  // Main cockpit hull
  drawPoly(ctx, [[-15, -5], [8, -4], [11, 0], [8, 4], [-15, 5]], hullMid);
  drawCockpit(ctx, -1, 0, 5, 2.8, accent);
  if (isApex) {
    drawCoreNode(ctx, 13, 0, 3.2, '#fde047', timeSec);
  }
  return isApex ? 25 : 22;
}

function drawCorvetteShip(
  ctx: CanvasRenderingContext2D,
  tier: EvolutionTier,
  branch: EvolutionBranch,
  accent: string,
  timeSec: number,
): number {
  const hullTop = '#cbd5e1';
  const hullBot = '#64748b';
  const armor = '#334155';

  if (tier === 1) {
    drawThruster(ctx, -15, -4, 12, 3.5, accent, timeSec, 0);
    drawThruster(ctx, -15, 4, 12, 3.5, accent, timeSec, 1.5);
    drawPoly(ctx, [[-14, -10], [8, -11], [15, -5], [15, 5], [8, 11], [-14, 10]], hullTop);
    drawPoly(ctx, [[-14, 0], [15, 0], [15, 5], [8, 11], [-14, 10]], hullBot, 2);
    // Front bumper shield bar
    drawPoly(ctx, [[10, -9], [16, -5], [16, 5], [10, 9]], accent, 2.2);
    drawCockpit(ctx, -1, 0, 4.5, 3, '#38bdf8');
    return 19;
  }

  if (tier === 2) {
    drawThruster(ctx, -17, -6, 13, 4, accent, timeSec, 0.2);
    drawThruster(ctx, -17, 6, 13, 4, accent, timeSec, 1.9);
    drawPoly(ctx, [[-16, -13], [8, -14], [17, -8], [17, 8], [8, 14], [-16, 13]], hullTop);
    drawPoly(ctx, [[-16, 0], [17, 0], [17, 8], [8, 14], [-16, 13]], hullBot, 2);
    // Layered forward Aegis armor shield prow
    drawPoly(ctx, [[8, -14], [19, -7], [19, 7], [8, 14], [12, 0]], armor);
    drawCoreNode(ctx, 13, -7, 2.6, accent, timeSec, 0);
    drawCoreNode(ctx, 13, 7, 2.6, accent, timeSec, 2);
    drawCockpit(ctx, -2, 0, 5, 3.4, accent);
    return 22;
  }

  if (branch === 'B') {
    // Gravity Ram (Tier 3) -> Singularity Juggernaut (Tier 4): Heavy spiked gravity prow
    const isApex = tier === 4;
    if (isApex) {
      drawThruster(ctx, -21, -9, 15, 4, accent, timeSec, 0);
      drawThruster(ctx, -22, 0, 18, 5, accent, timeSec, 1.1);
      drawThruster(ctx, -21, 9, 15, 4, accent, timeSec, 2.2);
      drawApexCrestAndFins(ctx, 22, 22, accent, timeSec);
    } else {
      drawThruster(ctx, -19, -7, 14, 4, accent, timeSec, 0.3);
      drawThruster(ctx, -19, 7, 14, 4, accent, timeSec, 1.7);
    }
    // Heavy armored core chassis
    drawPoly(ctx, [[-19, -15], [4, -17], [12, -11], [12, 11], [4, 17], [-19, 15]], armor);
    // Brutal spiked gravity-ram jaws facing +X
    drawPoly(ctx, [[4, -17], [24, -10], [13, -5], [27, 0], [13, 5], [24, 10], [4, 17], [8, 0]], '#6d28d9');
    drawPoly(ctx, [[8, -10], [27, 0], [8, 10]], '#a855f7', 2.2);
    // Swirling singularity gravity core
    drawCoreNode(ctx, 3, 0, isApex ? 6.2 : 5, '#e879f9', timeSec);
    return isApex ? 27 : 24;
  }

  // Branch A: Reflector Wall (Tier 3) -> Citadel Mirror (Tier 4): Curved radiant mirror buckler
  const isApex = tier === 4;
  if (isApex) {
    drawThruster(ctx, -20, -8, 15, 4, accent, timeSec, 0);
    drawThruster(ctx, -21, 0, 18, 5, accent, timeSec, 1.3);
    drawThruster(ctx, -20, 8, 15, 4, accent, timeSec, 2.6);
    drawApexCrestAndFins(ctx, 22, 22, accent, timeSec);
  } else {
    drawThruster(ctx, -18, -7, 14, 4, accent, timeSec, 0.2);
    drawThruster(ctx, -18, 7, 14, 4, accent, timeSec, 2.0);
  }
  // Hull behind mirror wall
  drawPoly(ctx, [[-18, -13], [8, -14], [12, 0], [8, 14], [-18, 13]], hullTop);
  drawPoly(ctx, [[-18, 0], [12, 0], [8, 14], [-18, 13]], hullBot, 2);
  // Giant curved radiant mirror buckler across front +X
  drawPoly(
    ctx,
    [
      [8, -20],
      [19, -15],
      [23, -6],
      [23, 6],
      [19, 15],
      [8, 20],
      [13, 9],
      [14, 0],
      [13, -9],
    ],
    accent,
    2.8,
  );
  // Mirror facet highlight strips
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(4, 0, 16, -0.78, 0.78);
  ctx.stroke();
  drawCockpit(ctx, -4, 0, 5.2, 3.4, '#e0f2fe');
  return isApex ? 27 : 24;
}

function drawFrigateShip(
  ctx: CanvasRenderingContext2D,
  tier: EvolutionTier,
  branch: EvolutionBranch,
  accent: string,
  timeSec: number,
): number {
  const hullTop = '#e2e8f0';
  const hullMid = '#94a3b8';
  const podDark = '#334155';

  if (tier === 1) {
    drawThruster(ctx, -16, -5, 13, 3.6, accent, timeSec, 0);
    drawThruster(ctx, -16, 5, 13, 3.6, accent, timeSec, 1.6);
    // Side missile racks
    drawPoly(ctx, [[-9, -13], [7, -13], [7, -8], [-9, -8]], podDark);
    drawPoly(ctx, [[-9, 13], [7, 13], [7, 8], [-9, 8]], podDark);
    ctx.fillStyle = '#f97316';
    ctx.fillRect(5, -12, 4, 3);
    ctx.fillRect(5, 9, 4, 3);
    drawPoly(ctx, [[-15, -8], [13, -6], [17, 0], [13, 6], [-15, 8]], hullTop);
    drawPoly(ctx, [[-15, 0], [17, 0], [13, 6], [-15, 8]], hullMid, 2);
    drawCockpit(ctx, 2, 0, 4.8, 2.8, accent);
    return 19;
  }

  if (tier === 2) {
    drawThruster(ctx, -19, -6, 15, 4, accent, timeSec, 0.2);
    drawThruster(ctx, -19, 6, 15, 4, accent, timeSec, 1.8);
    drawPoly(ctx, [[-12, -16], [10, -15], [12, -9], [-14, -9]], podDark);
    drawPoly(ctx, [[-12, 16], [10, 15], [12, 9], [-14, 9]], podDark);
    ctx.fillStyle = '#fb923c';
    ctx.fillRect(9, -14, 4, 4);
    ctx.fillRect(9, 10, 4, 4);
    drawPoly(ctx, [[-18, -9], [16, -7], [21, 0], [16, 7], [-18, 9]], hullTop);
    drawPoly(ctx, [[-18, 0], [21, 0], [16, 7], [-18, 9]], hullMid, 2);
    // Dorsal quad-cell salvo bay
    drawPoly(ctx, [[-7, -5], [5, -5], [5, 5], [-7, 5]], '#475569', 2);
    drawCockpit(ctx, 10, 0, 4.5, 2.6, accent);
    return 23;
  }

  if (branch === 'B') {
    // Cryo Torpedo (Tier 3) -> Absolute Zero (Tier 4): Crystal cryo-torpedo rails
    const isApex = tier === 4;
    if (isApex) {
      drawThruster(ctx, -21, -8, 15, 3.8, '#67e8f9', timeSec, 0);
      drawThruster(ctx, -22, 0, 18, 4.6, '#67e8f9', timeSec, 1.1);
      drawThruster(ctx, -21, 8, 15, 3.8, '#67e8f9', timeSec, 2.2);
      drawApexCrestAndFins(ctx, 24, 21, '#67e8f9', timeSec);
    } else {
      drawThruster(ctx, -20, -6, 15, 4, '#67e8f9', timeSec, 0.3);
      drawThruster(ctx, -20, 6, 15, 4, '#67e8f9', timeSec, 2.1);
    }
    // Sleek frost-navy chassis
    drawPoly(ctx, [[-19, -11], [15, -8], [21, 0], [15, 8], [-19, 11]], '#0ea5e9');
    drawPoly(ctx, [[-19, 0], [21, 0], [15, 8], [-19, 11]], '#0369a1', 2);
    // Twin crystalline cryo-torpedo rails projecting out front
    drawPoly(ctx, [[-8, -16], [22, -13], [27, -10], [18, -7], [-10, -9]], '#cffafe');
    drawPoly(ctx, [[-8, 16], [22, 13], [27, 10], [18, 7], [-10, 9]], '#cffafe');
    // Glowing cyan coolant coil core
    drawCoreNode(ctx, -1, 0, isApex ? 5.2 : 4.2, '#67e8f9', timeSec);
    drawCockpit(ctx, 10, 0, 4.5, 2.8, '#ffffff');
    return isApex ? 27 : 24;
  }

  // Branch A: Cluster Bomber (Tier 3) -> Cataclysm Barrage (Tier 4): Wide salvo bomber bays
  const isApex = tier === 4;
  if (isApex) {
    drawThruster(ctx, -21, -8, 15, 3.8, accent, timeSec, 0.1);
    drawThruster(ctx, -22, 0, 18, 4.6, accent, timeSec, 1.5);
    drawThruster(ctx, -21, 8, 15, 3.8, accent, timeSec, 2.9);
    drawApexCrestAndFins(ctx, 23, 24, accent, timeSec);
  } else {
    drawThruster(ctx, -20, -6, 15, 4, accent, timeSec, 0.4);
    drawThruster(ctx, -20, 6, 15, 4, accent, timeSec, 1.9);
  }
  // Wide heavy bomber wing bays packed with glowing orange warheads
  drawPoly(ctx, [[-17, -22], [8, -19], [13, -10], [-14, -10]], podDark);
  drawPoly(ctx, [[-17, 22], [8, 19], [13, 10], [-14, 10]], podDark);
  ctx.fillStyle = '#fb923c';
  for (const wy of [-18, -14, 11, 15]) {
    ctx.fillRect(-3, wy, 12, 3);
  }
  drawPoly(ctx, [[-19, -10], [17, -7], [22, 0], [17, 7], [-19, 10]], hullTop);
  drawPoly(ctx, [[-19, 0], [22, 0], [17, 7], [-19, 10]], hullMid, 2);
  drawCoreNode(ctx, -2, 0, 4.5, '#f97316', timeSec);
  drawCockpit(ctx, 10, 0, 4.8, 3, '#fde047');
  return isApex ? 28 : 25;
}

function drawSupportShip(
  ctx: CanvasRenderingContext2D,
  tier: EvolutionTier,
  branch: EvolutionBranch,
  accent: string,
  timeSec: number,
): number {
  const hullLight = '#ecfdf5';
  const hullTeal = '#10b981';

  if (tier === 1) {
    drawThruster(ctx, -14, 0, 12, 4, '#34d399', timeSec);
    // Forward twin repair manipulator prongs
    drawPoly(ctx, [[6, -9], [16, -7], [16, -4], [6, -5]], '#94a3b8', 2);
    drawPoly(ctx, [[6, 9], [16, 7], [16, 4], [6, 5]], '#94a3b8', 2);
    drawPoly(ctx, [[-13, -9], [7, -10], [11, 0], [7, 10], [-13, 9]], hullLight);
    drawPoly(ctx, [[-9, -5], [6, -5], [6, 5], [-9, 5]], hullTeal, 2);
    drawCoreNode(ctx, 1, 0, 3.6, '#6ee7b7', timeSec);
    return 17;
  }

  if (tier === 2) {
    drawThruster(ctx, -16, -5, 13, 3.5, '#34d399', timeSec, 0.2);
    drawThruster(ctx, -16, 5, 13, 3.5, '#34d399', timeSec, 1.7);
    // Catamaran repair cradle + nanite tank
    drawPoly(ctx, [[-14, -14], [14, -11], [17, -7], [6, -7], [-14, -9]], hullLight);
    drawPoly(ctx, [[-14, 14], [14, 11], [17, 7], [6, 7], [-14, 9]], hullLight);
    drawPoly(ctx, [[-13, -7], [8, -7], [10, 0], [8, 7], [-13, 7]], hullTeal);
    drawCoreNode(ctx, 0, 0, 5, '#6ee7b7', timeSec);
    return 20;
  }

  if (branch === 'B') {
    // Overclock Relay (Tier 3) -> Chrono Spire (Tier 4): Spinning chrono relay rings
    const isApex = tier === 4;
    if (isApex) {
      drawThruster(ctx, -19, -7, 13, 3.5, '#facc15', timeSec, 0);
      drawThruster(ctx, -20, 0, 16, 4.2, '#38bdf8', timeSec, 1.2);
      drawThruster(ctx, -19, 7, 13, 3.5, '#facc15', timeSec, 2.4);
      drawApexCrestAndFins(ctx, 21, 21, '#facc15', timeSec);
    } else {
      drawThruster(ctx, -18, -5, 13, 3.5, '#38bdf8', timeSec, 0.3);
      drawThruster(ctx, -18, 5, 13, 3.5, '#38bdf8', timeSec, 1.8);
    }
    // Spinning golden/cyan chrono-gyro rings
    ctx.save();
    ctx.rotate(timeSec * 2.8);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, 17, 9, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.rotate(-timeSec * 2.2);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, isApex ? 19 : 15, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Central relay hull & forward speed mast
    drawPoly(ctx, [[-15, -7], [14, -4], [21, 0], [14, 4], [-15, 7]], '#e2e8f0');
    drawCoreNode(ctx, 0, 0, isApex ? 5.6 : 4.6, '#fde047', timeSec);
    return isApex ? 25 : 22;
  }

  // Branch A: Shield Weaver (Tier 3) -> Astral Sanctuary (Tier 4): Orbiting shield halo emitter
  const isApex = tier === 4;
  if (isApex) {
    drawThruster(ctx, -19, -7, 13, 3.5, '#34d399', timeSec, 0);
    drawThruster(ctx, -20, 0, 16, 4.2, '#38bdf8', timeSec, 1.1);
    drawThruster(ctx, -19, 7, 13, 3.5, '#34d399', timeSec, 2.2);
    drawApexCrestAndFins(ctx, 21, 21, '#34d399', timeSec);
  } else {
    drawThruster(ctx, -18, -5, 13, 3.5, '#34d399', timeSec, 0.3);
    drawThruster(ctx, -18, 5, 13, 3.5, '#34d399', timeSec, 2.0);
  }
  // Curved angelic sanctuary dish wings
  drawPoly(ctx, [[-14, -17], [10, -14], [14, -7], [-8, -8]], hullLight);
  drawPoly(ctx, [[-14, 17], [10, 14], [14, 7], [-8, 8]], hullLight);
  drawPoly(ctx, [[-15, -8], [13, -5], [17, 0], [13, 5], [-15, 8]], hullTeal);
  // Orbiting shield halo + 3 emitter nodes
  const haloR = isApex ? 18 : 15;
  ctx.save();
  ctx.strokeStyle = accent || '#38bdf8';
  ctx.lineWidth = 2.2;
  ctx.globalAlpha = 0.8;
  ctx.beginPath();
  ctx.arc(0, 0, haloR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  for (let i = 0; i < 3; i++) {
    const a = timeSec * 2.5 + (i * Math.PI * 2) / 3;
    drawCoreNode(ctx, Math.cos(a) * haloR, Math.sin(a) * haloR, 2.7, '#7dd3fc', timeSec, i);
  }
  drawCoreNode(ctx, 1, 0, 5, '#a7f3d0', timeSec);
  return isApex ? 25 : 22;
}

function drawGunshipShip(
  ctx: CanvasRenderingContext2D,
  tier: EvolutionTier,
  branch: EvolutionBranch,
  accent: string,
  timeSec: number,
): number {
  const hullLight = '#e2e8f0';
  const hullMid = '#64748b';
  const armorDark = '#1e293b';

  if (tier === 1) {
    drawThruster(ctx, -20, -6, 15, 4.2, accent, timeSec, 0);
    drawThruster(ctx, -20, 6, 15, 4.2, accent, timeSec, 1.5);
    // Heavy siege cannon barrel
    drawPoly(ctx, [[4, -4], [25, -3], [25, 3], [4, 4]], '#475569');
    drawPoly(ctx, [[-19, -12], [12, -11], [17, -6], [17, 6], [12, 11], [-19, 12]], hullMid);
    drawPoly(ctx, [[-16, -8], [10, -8], [12, 0], [10, 8], [-16, 8]], hullLight, 2);
    drawCockpit(ctx, 2, 0, 5.5, 3.2, accent);
    return 24;
  }

  if (tier === 2) {
    drawThruster(ctx, -23, -7, 17, 4.5, accent, timeSec, 0.2);
    drawThruster(ctx, -23, 7, 17, 4.5, accent, timeSec, 1.8);
    // Long split-rail forward railgun accelerator
    drawPoly(ctx, [[2, -9], [28, -6], [28, -2.5], [2, -4]], hullLight);
    drawPoly(ctx, [[2, 9], [28, 6], [28, 2.5], [2, 4]], hullLight);
    ctx.fillStyle = accent;
    ctx.fillRect(6, -1.8, 20, 3.6);
    drawPoly(ctx, [[-22, -15], [10, -14], [15, -8], [15, 8], [10, 14], [-22, 15]], armorDark);
    drawPoly(ctx, [[-18, -10], [8, -10], [11, 0], [8, 10], [-18, 10]], hullMid, 2);
    drawCoreNode(ctx, -3, 0, 4.6, accent, timeSec);
    return 27;
  }

  if (branch === 'B') {
    // Tesla Tempest (Tier 3) -> Arc Leviathan (Tier 4): Twin tesla arc coils
    const isApex = tier === 4;
    if (isApex) {
      drawThruster(ctx, -25, -10, 18, 4.5, '#38bdf8', timeSec, 0);
      drawThruster(ctx, -26, 0, 22, 5.5, '#38bdf8', timeSec, 1.1);
      drawThruster(ctx, -25, 10, 18, 4.5, '#38bdf8', timeSec, 2.2);
      drawApexCrestAndFins(ctx, 28, 26, '#38bdf8', timeSec);
    } else {
      drawThruster(ctx, -24, -8, 17, 4.5, '#38bdf8', timeSec, 0.3);
      drawThruster(ctx, -24, 8, 17, 4.5, '#38bdf8', timeSec, 1.9);
    }
    // Broad storm-hull
    drawPoly(ctx, [[-23, -18], [12, -17], [22, -8], [22, 8], [12, 17], [-23, 18]], armorDark);
    drawPoly(ctx, [[-19, -12], [11, -11], [17, 0], [11, 11], [-19, 12]], '#334155', 2);
    // Forward twin arc prongs
    drawPoly(ctx, [[15, -12], [29, -8], [29, -5], [15, -7]], '#bae6fd', 2);
    drawPoly(ctx, [[15, 12], [29, 8], [29, 5], [15, 7]], '#bae6fd', 2);
    // Twin elevated Tesla Coil capacitor spheres
    drawCoreNode(ctx, 0, -12, isApex ? 5.8 : 4.8, '#38bdf8', timeSec, 0);
    drawCoreNode(ctx, 0, 12, isApex ? 5.8 : 4.8, '#38bdf8', timeSec, 1.5);
    // Crackling arc between the two tesla coils
    ctx.save();
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 2;
    const jitter = Math.sin(timeSec * 36) * 4;
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.lineTo(jitter, 0);
    ctx.lineTo(0, 12);
    ctx.stroke();
    ctx.restore();
    drawCockpit(ctx, 9, 0, 5.5, 3.2, '#7dd3fc');
    return isApex ? 32 : 29;
  }

  // Branch A: Nova Dreadnought (Tier 3) -> Supernova Titan (Tier 4): Massive triple-core siege dreadnought
  const isApex = tier === 4;
  if (isApex) {
    drawThruster(ctx, -26, -11, 18, 4.8, accent, timeSec, 0);
    drawThruster(ctx, -28, 0, 24, 6, accent, timeSec, 1.3);
    drawThruster(ctx, -26, 11, 18, 4.8, accent, timeSec, 2.6);
    drawApexCrestAndFins(ctx, 29, 27, '#fde047', timeSec);
  } else {
    drawThruster(ctx, -25, -8, 18, 4.8, accent, timeSec, 0.2);
    drawThruster(ctx, -25, 8, 18, 4.8, accent, timeSec, 1.7);
  }
  // Colossal siege cannon prow
  drawPoly(ctx, [[10, -6], [32, -4], [32, 4], [10, 6]], '#f59e0b');
  // Massive tri-hull citadel body
  drawPoly(ctx, [[-24, -20], [10, -18], [21, -9], [21, 9], [10, 18], [-24, 20]], armorDark);
  drawPoly(ctx, [[-20, -14], [10, -13], [16, 0], [10, 13], [-20, 14]], hullLight, 2);
  drawPoly(ctx, [[-20, 0], [16, 0], [10, 13], [-20, 14]], hullMid, 2);
  // 3 blazing reactor cores!
  drawCoreNode(ctx, -9, -7.5, isApex ? 4.4 : 3.6, accent, timeSec, 0);
  drawCoreNode(ctx, -9, 7.5, isApex ? 4.4 : 3.6, accent, timeSec, 1.5);
  drawCoreNode(ctx, 3, 0, isApex ? 5.6 : 4.6, '#fde047', timeSec, 3);
  return isApex ? 33 : 30;
}

export function drawPlayerShip(
  ctx: CanvasRenderingContext2D,
  classId: ShipClassId,
  tier: EvolutionTier,
  branch: EvolutionBranch,
  accentColor: string,
  timeSec: number,
  opts?: PlayerShipDrawOpts,
): void {
  ctx.save();
  const recoil = opts?.recoil ? Math.min(8, Math.max(0, opts.recoil)) : 0;
  if (recoil > 0) ctx.translate(-recoil, 0);

  if (opts?.isMiniDrone) {
    drawThruster(ctx, -9, 0, 8, 2.8, accentColor, timeSec);
    drawPoly(ctx, [[-9, -7], [10, 0], [-9, 7], [-5, 0]], '#e2e8f0', 2);
    drawCoreNode(ctx, 1, 0, 2.5, accentColor, timeSec);
    if (opts.hitFlash) {
      drawStatusOverlays(ctx, 10, timeSec, opts, true);
    }
    ctx.restore();
    return;
  }

  let radius = 18;
  switch (classId) {
    case 'scout':
      radius = drawScoutShip(ctx, tier, branch, accentColor, timeSec);
      break;
    case 'fighter':
      radius = drawFighterShip(ctx, tier, branch, accentColor, timeSec);
      break;
    case 'corvette':
      radius = drawCorvetteShip(ctx, tier, branch, accentColor, timeSec);
      break;
    case 'frigate':
      radius = drawFrigateShip(ctx, tier, branch, accentColor, timeSec);
      break;
    case 'support':
      radius = drawSupportShip(ctx, tier, branch, accentColor, timeSec);
      break;
    case 'gunship':
      radius = drawGunshipShip(ctx, tier, branch, accentColor, timeSec);
      break;
  }

  if (opts) {
    drawStatusOverlays(ctx, radius, timeSec, opts, true);
  }
  ctx.restore();
}

function drawPirateEnemy(
  ctx: CanvasRenderingContext2D,
  enemyId: EnemyArchetypeId,
  primary: string,
  accent: string,
  timeSec: number,
): number {
  const rust = '#78350f';
  const scrap = '#64748b';

  if (enemyId === 'pirate_skiff') {
    drawThruster(ctx, 13, 0, 11, 3.5, accent, timeSec, 0, 1);
    drawPoly(ctx, [[13, -7], [-15, 0], [11, 9], [8, 0]], primary);
    drawPoly(ctx, [[9, -6], [-6, -2], [6, 3]], scrap, 2);
    drawCockpit(ctx, -2, 0, 3.8, 2.4, accent);
    return 15;
  }

  if (enemyId === 'pirate_brawler') {
    drawThruster(ctx, 16, -4, 12, 3.6, accent, timeSec, 0.3, 1);
    drawThruster(ctx, 16, 4, 12, 3.6, accent, timeSec, 1.8, 1);
    // Sawtooth scrap ram prow facing -X
    drawPoly(ctx, [[15, -11], [-6, -12], [-18, -7], [-11, -2], [-18, 2], [-11, 6], [-18, 10], [-5, 12], [15, 11]], primary);
    drawPoly(ctx, [[10, -6], [-4, -6], [-4, 6], [10, 6]], rust, 2);
    drawCockpit(ctx, 1, 0, 4.4, 2.8, accent);
    return 19;
  }

  if (enemyId === 'pirate_bomber') {
    drawThruster(ctx, 17, -6, 13, 4, accent, timeSec, 0.1, 1);
    drawThruster(ctx, 17, 6, 13, 4, accent, timeSec, 1.6, 1);
    // Slung hazard mines
    drawCoreNode(ctx, -5, -13, 4.5, '#facc15', timeSec, 0);
    drawCoreNode(ctx, -5, 13, 4.5, '#facc15', timeSec, 1.5);
    drawPoly(ctx, [[16, -10], [-14, -9], [-18, 0], [-14, 9], [16, 10]], primary);
    drawPoly(ctx, [[6, -9], [-4, -9], [-4, 9], [6, 9]], '#facc15', 2);
    drawCockpit(ctx, -8, 0, 4.5, 2.8, '#fb7185');
    return 21;
  }

  if (enemyId === 'pirate_scrap_tank') {
    drawThruster(ctx, 21, -7, 14, 4.4, accent, timeSec, 0, 1);
    drawThruster(ctx, 21, 7, 14, 4.4, accent, timeSec, 1.4, 1);
    // Heavy steel dozer shield blade at -X
    drawPoly(ctx, [[-12, -18], [-22, -14], [-24, 0], [-22, 14], [-12, 18]], scrap);
    drawPoly(ctx, [[20, -14], [-13, -15], [-13, 15], [20, 14]], primary);
    drawPoly(ctx, [[12, -9], [-6, -9], [-6, 9], [12, 9]], rust, 2);
    drawCoreNode(ctx, 2, 0, 4.5, accent, timeSec);
    return 25;
  }

  // BOSS: Iron Scrapper Hulk
  drawThruster(ctx, 42, -16, 22, 6, '#fb923c', timeSec, 0, 1);
  drawThruster(ctx, 44, 0, 26, 7.5, '#facc15', timeSec, 1.2, 1);
  drawThruster(ctx, 42, 16, 22, 6, '#fb923c', timeSec, 2.4, 1);
  // Twin crane cannon sponsons
  drawPoly(ctx, [[-14, -40], [18, -36], [24, -22], [-18, -22]], scrap);
  drawPoly(ctx, [[-14, 40], [18, 36], [24, 22], [-18, 22]], scrap);
  drawPoly(ctx, [[-14, -36], [-42, -32], [-42, -25], [-14, -27]], '#334155', 2.4);
  drawPoly(ctx, [[-14, 36], [-42, 32], [-42, 25], [-14, 27]], '#334155', 2.4);
  // Massive bolted industrial hull + crusher jaw prow
  drawPoly(
    ctx,
    [[41, -24], [-18, -26], [-46, -17], [-32, -8], [-48, 0], [-32, 8], [-46, 17], [-18, 26], [41, 24]],
    primary,
    3.4,
  );
  // Hazard chevron stripe plate
  drawPoly(ctx, [[18, -18], [-12, -18], [-18, 0], [-12, 18], [18, 18]], '#eab308', 2.4);
  // Furnace core
  drawCoreNode(ctx, -2, 0, 10, '#f97316', timeSec);
  drawCockpit(ctx, -20, -10, 6, 3.6, '#fde047');
  drawCockpit(ctx, -20, 10, 6, 3.6, '#fde047');
  return 48;
}

function drawBioSwarmEnemy(
  ctx: CanvasRenderingContext2D,
  enemyId: EnemyArchetypeId,
  primary: string,
  accent: string,
  timeSec: number,
): number {
  const wiggle = Math.sin(timeSec * 8) * 2.5;

  if (enemyId === 'swarm_mite') {
    // Trailing flagella + scythed mandibles
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.quadraticCurveTo(18, wiggle, 23, -wiggle);
    ctx.stroke();

    drawPoly(ctx, [[-4, -7], [-16, -4], [-8, -2]], '#fde047', 2);
    drawPoly(ctx, [[-4, 7], [-16, 4], [-8, 2]], '#fde047', 2);
    ctx.fillStyle = primary;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(2, 0, 11, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawCoreNode(ctx, -4, 0, 3, accent, timeSec);
    return 15;
  }

  if (enemyId === 'swarm_spitter') {
    ctx.fillStyle = primary;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    // Ribbed bio wings
    drawPoly(ctx, [[8, -14], [-8, -7], [-4, -3], [14, -7]], '#881337');
    drawPoly(ctx, [[8, 14], [-8, 7], [-4, 3], [14, 7]], '#881337');
    // Pulsing venom sac + pointed snout
    drawPoly(ctx, [[15, -7], [-4, -9], [-18, 0], [-4, 9], [15, 7]], primary);
    drawCoreNode(ctx, 5, 0, 5.5, accent, timeSec);
    drawCockpit(ctx, -8, 0, 3.6, 2.2, '#fde047');
    return 18;
  }

  if (enemyId === 'swarm_brood_pod') {
    // Floating bloated hive sac with trailing tentacles
    ctx.strokeStyle = primary;
    ctx.lineWidth = 3;
    for (const ty of [-8, 0, 8]) {
      ctx.beginPath();
      ctx.moveTo(12, ty);
      ctx.quadraticCurveTo(22, ty + wiggle, 28, ty - wiggle);
      ctx.stroke();
    }
    ctx.fillStyle = primary;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, 17, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawCoreNode(ctx, -5, -5, 4.2, accent, timeSec, 0);
    drawCoreNode(ctx, -5, 5, 4.2, accent, timeSec, 1.8);
    drawCoreNode(ctx, 5, 0, 5, '#bef264', timeSec, 3);
    return 22;
  }

  if (enemyId === 'swarm_ravager') {
    // Horned mantis-cruiser with huge scythe claws
    drawPoly(ctx, [[-4, -13], [-24, -17], [-14, -6]], '#fda4af');
    drawPoly(ctx, [[-4, 13], [-24, 17], [-14, 6]], '#fda4af');
    drawPoly(ctx, [[20, -12], [-2, -16], [-18, 0], [-2, 16], [20, 12], [14, 0]], primary);
    drawCoreNode(ctx, -2, 0, 5.5, accent, timeSec);
    drawCockpit(ctx, -10, -5, 3.2, 2, '#fde047');
    drawCockpit(ctx, -10, 5, 3.2, 2, '#fde047');
    return 25;
  }

  // BOSS: Brood Queen Leviathan
  // Undulating rear tentacles
  ctx.strokeStyle = '#9d174d';
  ctx.lineWidth = 4.5;
  for (const ty of [-22, -10, 10, 22]) {
    ctx.beginPath();
    ctx.moveTo(28, ty);
    ctx.quadraticCurveTo(46, ty + wiggle * 1.8, 58, ty - wiggle * 1.8);
    ctx.stroke();
  }
  // Sweeping razor wing-carapaces
  drawPoly(ctx, [[22, -42], [-18, -32], [-6, -16], [32, -20]], '#881337', 3);
  drawPoly(ctx, [[22, 42], [-18, 32], [-6, 16], [32, 20]], '#881337', 3);
  // Crown horns & giant segmented carapace
  drawPoly(ctx, [[-22, -22], [-48, -26], [-32, -10]], '#fda4af', 2.8);
  drawPoly(ctx, [[-22, 22], [-48, 26], [-32, 10]], '#fda4af', 2.8);
  drawPoly(ctx, [[36, -24], [-10, -28], [-40, 0], [-10, 28], [36, 24]], primary, 3.4);
  // Giant throbbing bio-ovipositor core + 4 glowing eyes
  drawCoreNode(ctx, 6, 0, 12, accent, timeSec);
  for (const ey of [-12, -5, 5, 12]) {
    drawCoreNode(ctx, -23, ey, 3, '#fde047', timeSec, ey);
  }
  return 50;
}

function drawImperialEnemy(
  ctx: CanvasRenderingContext2D,
  enemyId: EnemyArchetypeId,
  primary: string,
  accent: string,
  timeSec: number,
): number {
  const obsidian = primary || '#1e1b4b';
  const gold = accent || '#facc15';

  if (enemyId === 'imp_striker') {
    drawThruster(ctx, 13, 0, 12, 3.5, gold, timeSec, 0, 1);
    drawPoly(ctx, [[14, -10], [-16, 0], [14, 10], [7, 0]], obsidian);
    drawPoly(ctx, [[7, -3], [-8, 0], [7, 3]], gold, 1.8);
    return 16;
  }

  if (enemyId === 'imp_phalanx') {
    drawThruster(ctx, 16, -6, 11, 3.5, gold, timeSec, 0.4, 1);
    drawThruster(ctx, 16, 6, 11, 3.5, gold, timeSec, 1.9, 1);
    // Tall geometric shield-monolith facing -X
    drawPoly(ctx, [[-6, -19], [-18, -12], [-18, 12], [-6, 19], [-2, 0]], gold);
    drawPoly(ctx, [[16, -13], [-5, -15], [-5, 15], [16, 13]], obsidian);
    drawCoreNode(ctx, 4, 0, 4.4, '#38bdf8', timeSec);
    return 21;
  }

  if (enemyId === 'imp_rail_cruiser') {
    drawThruster(ctx, 20, -6, 14, 4, gold, timeSec, 0, 1);
    drawThruster(ctx, 20, 6, 14, 4, gold, timeSec, 1.6, 1);
    // Split-prong imperial railgun prow
    drawPoly(ctx, [[6, -12], [-24, -6], [-24, -2.5], [6, -5]], obsidian);
    drawPoly(ctx, [[6, 12], [-24, 6], [-24, 2.5], [6, 5]], obsidian);
    ctx.fillStyle = gold;
    ctx.fillRect(-21, -1.5, 22, 3);
    drawPoly(ctx, [[20, -13], [0, -12], [-4, 0], [0, 12], [20, 13]], '#312e81');
    drawCoreNode(ctx, 8, 0, 4.4, gold, timeSec);
    return 24;
  }

  if (enemyId === 'imp_obelisk') {
    // Rotating golden halo ring around diamond monolith
    ctx.save();
    ctx.rotate(timeSec * 1.8);
    ctx.strokeStyle = gold;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, 19, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    drawPoly(ctx, [[20, 0], [0, -16], [-22, 0], [0, 16]], obsidian);
    drawPoly(ctx, [[12, 0], [0, -9], [-14, 0], [0, 9]], '#312e81', 2);
    drawCoreNode(ctx, -2, 0, 5.2, gold, timeSec);
    return 23;
  }

  // BOSS: Solar Dreadnought
  drawThruster(ctx, 42, -16, 22, 6, gold, timeSec, 0, 1);
  drawThruster(ctx, 45, 0, 28, 8, '#fde047', timeSec, 1.3, 1);
  drawThruster(ctx, 42, 16, 22, 6, gold, timeSec, 2.5, 1);
  // Triple geometric cathedral wings
  drawPoly(ctx, [[28, -46], [-18, -34], [-10, -18], [34, -22]], obsidian, 3);
  drawPoly(ctx, [[28, 46], [-18, 34], [-10, 18], [34, 22]], obsidian, 3);
  // Twin mega rail prongs
  drawPoly(ctx, [[-4, -18], [-50, -10], [-50, -4], [-4, -8]], gold, 2.8);
  drawPoly(ctx, [[-4, 18], [-50, 10], [-50, 4], [-4, 8]], gold, 2.8);
  // Royal flagship diamond monolith hull
  drawPoly(ctx, [[42, -22], [10, -28], [-32, -14], [-32, 14], [10, 28], [42, 22]], obsidian, 3.4);
  drawPoly(ctx, [[28, -14], [6, -18], [-18, 0], [6, 18], [28, 14]], '#312e81', 2.4);
  // Spinning solar-corona core ring
  ctx.save();
  ctx.rotate(-timeSec * 1.4);
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(4, 0, 18, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  drawCoreNode(ctx, 4, 0, 10.5, '#fde047', timeSec);
  return 52;
}

export function drawEnemyShip(
  ctx: CanvasRenderingContext2D,
  enemyId: EnemyArchetypeId,
  primaryColor: string,
  accentColor: string,
  timeSec: number,
  opts?: EnemyShipDrawOpts,
): void {
  ctx.save();
  const recoil = opts?.recoil ? Math.min(8, Math.max(0, opts.recoil)) : 0;
  if (recoil > 0) ctx.translate(recoil, 0);

  let radius = opts?.radius ?? 20;
  if (enemyId.startsWith('pirate_') || enemyId === 'boss_iron_hulk') {
    radius = drawPirateEnemy(ctx, enemyId, primaryColor, accentColor, timeSec);
  } else if (enemyId.startsWith('swarm_') || enemyId === 'boss_brood_queen') {
    radius = drawBioSwarmEnemy(ctx, enemyId, primaryColor, accentColor, timeSec);
  } else {
    radius = drawImperialEnemy(ctx, enemyId, primaryColor, accentColor, timeSec);
  }

  if (opts) {
    drawStatusOverlays(ctx, radius, timeSec, opts, false);
  }
  ctx.restore();
}

export function drawMothership(
  ctx: CanvasRenderingContext2D,
  base: MothershipState,
  timeSec: number,
): void {
  const isPlayer = base.team === 'player';
  const hpRatio = Math.max(0, Math.min(1, base.hp / Math.max(1, base.maxHp)));
  const cy = 270; // Centered vertically on middle lane

  ctx.save();
  ctx.translate(base.x, cy);

  if (isPlayer) {
    // Player Command Dreadnought facing +X
    drawThruster(ctx, -46, -28, 28, 8, '#38bdf8', timeSec, 0);
    drawThruster(ctx, -50, 0, 34, 10, '#38bdf8', timeSec, 1.3);
    drawThruster(ctx, -46, 28, 28, 8, '#38bdf8', timeSec, 2.6);

    // Swept upper & lower stabilizer citadel wings
    drawPoly(ctx, [[-44, -62], [10, -54], [26, -34], [-34, -34]], '#1e3a8a', 3.2);
    drawPoly(ctx, [[-44, 62], [10, 54], [26, 34], [-34, 34]], '#1e3a8a', 3.2);

    // Main chunky heroic armored hull
    drawPoly(
      ctx,
      [[-46, -38], [22, -38], [46, -18], [50, 0], [46, 18], [22, 38], [-46, 38]],
      '#e2e8f0',
      3.4,
    );
    drawPoly(
      ctx,
      [[-46, 0], [50, 0], [46, 18], [22, 38], [-46, 38]],
      '#94a3b8',
      2.4,
    );

    // Cyan tactical stripe & command bridge windows
    drawPoly(ctx, [[-26, -24], [18, -20], [28, 0], [18, 20], [-26, 24]], '#334155', 2.4);
    drawCoreNode(ctx, -8, 0, 8.5, '#38bdf8', timeSec);
    ctx.fillStyle = '#7dd3fc';
    for (const wy of [-16, 12]) {
      ctx.fillRect(10, wy, 12, 4);
    }

    // Rotating Auto-Turret Cannon
    ctx.save();
    ctx.translate(14, 0);
    ctx.rotate(base.turretAngle);
    drawPoly(ctx, [[-6, -7], [28, -4.5], [28, 4.5], [-6, 7]], '#0284c7', 2.5);
    ctx.fillStyle = '#e0f2fe';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else {
    // Enemy Stronghold facing -X, themed per faction
    const faction = base.faction ?? 'pirates';
    if (faction === 'bioswarm') {
      // Crimson Hive Spire
      drawPoly(ctx, [[46, -64], [-12, -50], [-28, -28], [32, -28]], '#881337', 3.2);
      drawPoly(ctx, [[46, 64], [-12, 50], [-28, 28], [32, 28]], '#881337', 3.2);
      drawPoly(
        ctx,
        [[46, -42], [-18, -42], [-48, -16], [-52, 0], [-48, 16], [-18, 42], [46, 42]],
        '#be123c',
        3.4,
      );
      drawCoreNode(ctx, 10, 0, 12, '#fb7185', timeSec);
      drawCoreNode(ctx, -18, -18, 5, '#fde047', timeSec, 0.8);
      drawCoreNode(ctx, -18, 18, 5, '#fde047', timeSec, 2.2);
    } else if (faction === 'imperial') {
      // Obsidian Solar Bastion
      drawPoly(ctx, [[44, -66], [-8, -56], [-22, -32], [36, -32]], '#1e1b4b', 3.2);
      drawPoly(ctx, [[44, 66], [-8, 56], [-22, 32], [36, 32]], '#1e1b4b', 3.2);
      drawPoly(
        ctx,
        [[44, -38], [-12, -40], [-46, -18], [-50, 0], [-46, 18], [-12, 40], [44, 38]],
        '#0f172a',
        3.4,
      );
      drawPoly(ctx, [[22, -24], [-14, -22], [-28, 0], [-14, 22], [22, 24]], '#312e81', 2.4);
      drawCoreNode(ctx, 4, 0, 10.5, '#facc15', timeSec);
    } else {
      // Pirates Iron Junk Citadel
      drawThruster(ctx, 46, -24, 22, 7, '#f97316', timeSec, 0, 1);
      drawThruster(ctx, 46, 24, 22, 7, '#f97316', timeSec, 1.5, 1);
      drawPoly(ctx, [[44, -60], [-12, -52], [-26, -30], [34, -30]], '#475569', 3.2);
      drawPoly(ctx, [[44, 60], [-12, 52], [-26, 30], [34, 30]], '#475569', 3.2);
      drawPoly(
        ctx,
        [[44, -38], [-16, -38], [-46, -20], [-36, -6], [-48, 0], [-36, 6], [-46, 20], [-16, 38], [44, 38]],
        '#9a3412',
        3.4,
      );
      drawPoly(ctx, [[18, -22], [-12, -22], [-12, 22], [18, 22]], '#ca8a04', 2.4);
      drawCoreNode(ctx, 4, 0, 9.5, '#fb923c', timeSec);
    }

    // Enemy Rotating Turret (points along turretAngle; default left -X if ~PI)
    ctx.save();
    ctx.translate(-16, 0);
    ctx.rotate(base.turretAngle);
    drawPoly(ctx, [[-6, -7], [28, -4.5], [28, 4.5], [-6, 7]], '#e11d48', 2.5);
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Hit flash on mothership
  if (base.hitFlashTimer > 0) {
    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(0, 0, 48, 42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Energy Shield Dome when shield > 0
  if (base.shield > 0) {
    const shieldRatio = Math.max(0.25, Math.min(1, base.shield / Math.max(1, base.maxShield)));
    const pulse = 0.82 + 0.18 * Math.sin(timeSec * 4.5);
    ctx.save();
    ctx.strokeStyle = isPlayer ? '#38bdf8' : '#c084fc';
    ctx.lineWidth = 3.5;
    ctx.globalAlpha = (0.45 + 0.4 * shieldRatio) * pulse;
    ctx.beginPath();
    if (isPlayer) {
      ctx.arc(8, 0, 68, -Math.PI * 0.46, Math.PI * 0.46);
    } else {
      ctx.arc(-8, 0, 68, Math.PI * 0.54, Math.PI * 1.46);
    }
    ctx.stroke();

    ctx.fillStyle = isPlayer ? 'rgba(56, 189, 248, 0.10)' : 'rgba(192, 132, 252, 0.10)';
    ctx.fill();
    ctx.restore();
  }

  // Low-HP damage sparks
  if (hpRatio < 0.45) {
    ctx.save();
    for (let s = 0; s < 3; s++) {
      const cycle = (timeSec * 2.2 + s * 0.37) % 1;
      const sx = (isPlayer ? -10 : 10) + Math.sin(s * 9.1) * 20;
      const sy = Math.cos(s * 5.7) * 24 - cycle * 18;
      ctx.globalAlpha = 1 - cycle;
      ctx.fillStyle = s % 2 === 0 ? '#fb923c' : '#fde047';
      ctx.beginPath();
      ctx.arc(sx, sy, 3.5 * (1 - cycle * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.restore();
}
