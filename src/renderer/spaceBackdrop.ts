import type { BattleState, LaneIndex, SectorId } from '../types/game';

interface StarSpec {
  x: number;
  y: number;
  r: number;
  speed: number;
  phase: number;
  tint: string;
}

interface AsteroidSpec {
  x: number;
  y: number;
  rx: number;
  ry: number;
  rot: number;
  rotSpeed: number;
  driftSpeed: number;
  sides: number;
  isScrap: boolean;
  seed: number;
}

interface SporeSpec {
  x: number;
  y: number;
  r: number;
  driftX: number;
  bobAmp: number;
  phase: number;
  hue: string;
}

interface SectorTheme {
  bgTop: string;
  bgMid: string;
  bgBottom: string;
  nebulaA: string;
  nebulaB: string;
  laneFill: string;
  laneBorder: string;
  laneActiveFill: string;
  laneActiveGlow: string;
  markerColor: string;
}

const INK = '#070b14';
const LANE_LABELS: readonly string[] = ['TOP', 'MID', 'BOT'];

const SECTOR_THEMES: Record<SectorId, SectorTheme> = {
  scrap_belt: {
    bgTop: '#0a1022',
    bgMid: '#121833',
    bgBottom: '#0b1124',
    nebulaA: 'rgba(245, 158, 11, 0.14)',
    nebulaB: 'rgba(234, 88, 12, 0.10)',
    laneFill: 'rgba(15, 25, 48, 0.34)',
    laneBorder: 'rgba(251, 191, 36, 0.16)',
    laneActiveFill: 'rgba(56, 189, 248, 0.10)',
    laneActiveGlow: '#38bdf8',
    markerColor: 'rgba(251, 191, 36, 0.42)',
  },
  crimson_nebula: {
    bgTop: '#160718',
    bgMid: '#260d24',
    bgBottom: '#130616',
    nebulaA: 'rgba(244, 63, 94, 0.18)',
    nebulaB: 'rgba(192, 38, 211, 0.14)',
    laneFill: 'rgba(34, 12, 34, 0.34)',
    laneBorder: 'rgba(244, 114, 182, 0.18)',
    laneActiveFill: 'rgba(56, 189, 248, 0.10)',
    laneActiveGlow: '#38bdf8',
    markerColor: 'rgba(251, 113, 133, 0.45)',
  },
  obsidian_core: {
    bgTop: '#080c17',
    bgMid: '#10182b',
    bgBottom: '#070a13',
    nebulaA: 'rgba(234, 179, 8, 0.11)',
    nebulaB: 'rgba(59, 130, 246, 0.11)',
    laneFill: 'rgba(12, 18, 34, 0.36)',
    laneBorder: 'rgba(250, 204, 21, 0.17)',
    laneActiveFill: 'rgba(56, 189, 248, 0.11)',
    laneActiveGlow: '#38bdf8',
    markerColor: 'rgba(250, 204, 21, 0.42)',
  },
  endless: {
    bgTop: '#060c1e',
    bgMid: '#0d1838',
    bgBottom: '#070b1c',
    nebulaA: 'rgba(34, 211, 238, 0.14)',
    nebulaB: 'rgba(139, 92, 246, 0.16)',
    laneFill: 'rgba(10, 20, 46, 0.34)',
    laneBorder: 'rgba(34, 211, 238, 0.18)',
    laneActiveFill: 'rgba(56, 189, 248, 0.11)',
    laneActiveGlow: '#22d3ee',
    markerColor: 'rgba(34, 211, 238, 0.45)',
  },
};

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const STARS: StarSpec[] = (() => {
  const rng = mulberry32(4219);
  const tints = ['#ffffff', '#bae6fd', '#fde68a', '#fbcfe8', '#ddd6fe'];
  const list: StarSpec[] = [];
  for (let i = 0; i < 85; i++) {
    list.push({
      x: rng() * 1280,
      y: rng() * 540,
      r: 0.9 + rng() * 1.9,
      speed: 4 + rng() * 14,
      phase: rng() * Math.PI * 2,
      tint: tints[Math.floor(rng() * tints.length)],
    });
  }
  return list;
})();

const ASTEROIDS: AsteroidSpec[] = (() => {
  const rng = mulberry32(9001);
  const list: AsteroidSpec[] = [];
  for (let i = 0; i < 12; i++) {
    list.push({
      x: rng() * 1400,
      y: 34 + rng() * 472,
      rx: 14 + rng() * 24,
      ry: 11 + rng() * 18,
      rot: rng() * Math.PI * 2,
      rotSpeed: (rng() - 0.5) * 0.25,
      driftSpeed: 8 + rng() * 16,
      sides: 6 + Math.floor(rng() * 3),
      isScrap: i % 3 === 0,
      seed: rng() * 100,
    });
  }
  return list;
})();

const SPORES: SporeSpec[] = (() => {
  const rng = mulberry32(7713);
  const hues = ['#fb7185', '#e879f9', '#2dd4bf', '#f472b6'];
  const list: SporeSpec[] = [];
  for (let i = 0; i < 24; i++) {
    list.push({
      x: rng() * 1280,
      y: 24 + rng() * 492,
      r: 2.2 + rng() * 4.2,
      driftX: 10 + rng() * 18,
      bobAmp: 8 + rng() * 14,
      phase: rng() * Math.PI * 2,
      hue: hues[Math.floor(rng() * hues.length)],
    });
  }
  return list;
})();

function wrapCoord(v: number, span: number): number {
  const mod = v % span;
  return mod < 0 ? mod + span : mod;
}

function drawNebulaClouds(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  colorA: string,
  colorB: string,
  timeSec: number,
): void {
  const driftA = Math.sin(timeSec * 0.12) * 28;
  const driftB = Math.cos(timeSec * 0.09) * 24;

  const gradA = ctx.createRadialGradient(
    w * 0.28 + driftA,
    h * 0.3,
    24,
    w * 0.28 + driftA,
    h * 0.3,
    w * 0.36,
  );
  gradA.addColorStop(0, colorA);
  gradA.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gradA;
  ctx.fillRect(0, 0, w, h);

  const gradB = ctx.createRadialGradient(
    w * 0.74 + driftB,
    h * 0.68,
    30,
    w * 0.74 + driftB,
    h * 0.68,
    w * 0.4,
  );
  gradB.addColorStop(0, colorB);
  gradB.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gradB;
  ctx.fillRect(0, 0, w, h);
}

function drawStarfield(
  ctx: CanvasRenderingContext2D,
  w: number,
  timeSec: number,
  twinkleBoost: number,
): void {
  for (let i = 0; i < STARS.length; i++) {
    const s = STARS[i];
    const x = wrapCoord(s.x - timeSec * s.speed, w);
    const twinkle = 0.45 + 0.55 * Math.sin(timeSec * (1.8 + twinkleBoost) + s.phase);
    ctx.globalAlpha = 0.28 + twinkle * 0.62;
    ctx.fillStyle = s.tint;
    ctx.beginPath();
    ctx.arc(x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();

    if (s.r > 2.2 && twinkle > 0.72) {
      ctx.strokeStyle = s.tint;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x - s.r * 2.1, s.y);
      ctx.lineTo(x + s.r * 2.1, s.y);
      ctx.moveTo(x, s.y - s.r * 2.1);
      ctx.lineTo(x, s.y + s.r * 2.1);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

function drawScrapBeltLayer(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  timeSec: number,
): void {
  // Distant warm dust band
  ctx.save();
  ctx.fillStyle = 'rgba(245, 158, 11, 0.06)';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.68);
  ctx.bezierCurveTo(w * 0.3, h * 0.48, w * 0.65, h * 0.8, w, h * 0.36);
  ctx.lineTo(w, h * 0.62);
  ctx.bezierCurveTo(w * 0.68, h * 0.94, w * 0.28, h * 0.66, 0, h * 0.85);
  ctx.closePath();
  ctx.fill();

  for (let i = 0; i < ASTEROIDS.length; i++) {
    const a = ASTEROIDS[i];
    const x = wrapCoord(a.x - timeSec * a.driftSpeed, w + 140) - 70;
    const y = a.y + Math.sin(timeSec * 0.4 + a.seed) * 6;
    const rot = a.rot + timeSec * a.rotSpeed;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha = 0.55;

    if (a.isScrap) {
      // Comic-outlined scrap girder / hull plate silhouette
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-a.rx, -a.ry * 0.55, a.rx * 2, a.ry * 1.1, 4);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#d97706';
      ctx.fillRect(-a.rx * 0.65, -a.ry * 0.22, a.rx * 0.55, a.ry * 0.44);
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(a.rx * 0.38, 0, a.ry * 0.26, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Cel-shaded asteroid silhouette
      ctx.fillStyle = '#475569';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let k = 0; k < a.sides; k++) {
        const ang = (k / a.sides) * Math.PI * 2;
        const jitter = 0.78 + 0.28 * Math.sin(a.seed + k * 2.1);
        const px = Math.cos(ang) * a.rx * jitter;
        const py = Math.sin(ang) * a.ry * jitter;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Asteroid crater highlight
      ctx.fillStyle = '#64748b';
      ctx.beginPath();
      ctx.ellipse(-a.rx * 0.22, -a.ry * 0.22, a.rx * 0.26, a.ry * 0.2, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
}

function drawCrimsonNebulaLayer(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  timeSec: number,
): void {
  ctx.save();
  // Distant organic spire silhouettes along bottom-right & top-left
  ctx.fillStyle = 'rgba(88, 28, 135, 0.22)';
  ctx.beginPath();
  ctx.moveTo(w * 0.58, h);
  ctx.quadraticCurveTo(w * 0.68, h * 0.74, w * 0.82, h * 0.84);
  ctx.quadraticCurveTo(w * 0.92, h * 0.66, w, h * 0.75);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  // Bioluminescent drifting spores
  for (let i = 0; i < SPORES.length; i++) {
    const sp = SPORES[i];
    const x = wrapCoord(sp.x - timeSec * sp.driftX, w + 40) - 20;
    const y = sp.y + Math.sin(timeSec * 1.2 + sp.phase) * sp.bobAmp;
    const pulse = 0.65 + 0.35 * Math.sin(timeSec * 2.6 + sp.phase);

    ctx.globalAlpha = 0.25 * pulse;
    ctx.fillStyle = sp.hue;
    ctx.beginPath();
    ctx.arc(x, y, sp.r * 2.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 0.78 * pulse;
    ctx.beginPath();
    ctx.arc(x, y, sp.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawObsidianCoreLayer(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  timeSec: number,
): void {
  ctx.save();

  // Faint imperial tactical grid
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.055)';
  ctx.lineWidth = 1;
  const gridStep = 64;
  const scrollX = -(timeSec * 6) % gridStep;
  for (let gx = scrollX; gx < w; gx += gridStep) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, h);
    ctx.stroke();
  }
  for (let gy = 0; gy < h; gy += gridStep) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(w, gy);
    ctx.stroke();
  }

  // Distant ringed fortress planet
  const px = w * 0.72;
  const py = h * 0.28;
  const pr = 96;

  // Back ring
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(-0.24);
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.22)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.ellipse(0, 0, pr * 1.85, pr * 0.42, 0, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Planet body
  const pGrad = ctx.createLinearGradient(px - pr, py - pr, px + pr, py + pr);
  pGrad.addColorStop(0, '#1e293b');
  pGrad.addColorStop(0.55, '#0f172a');
  pGrad.addColorStop(1, '#070b14');
  ctx.fillStyle = pGrad;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(px, py, pr, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Equatorial fortress trench lights
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.48)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(px, py, pr - 4, -0.35, 0.35);
  ctx.stroke();

  for (let i = -3; i <= 3; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(251, 191, 36, 0.55)' : 'rgba(56, 189, 248, 0.45)';
    ctx.fillRect(px + i * 18 - 3, py - 2, 6, 4);
  }

  // Front ring
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(-0.24);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.ellipse(0, 0, pr * 1.85, pr * 0.42, 0, 0, Math.PI);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(250, 204, 21, 0.34)';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.ellipse(0, 0, pr * 1.85, pr * 0.42, 0, 0, Math.PI);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

function drawEndlessAuroraLayer(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  timeSec: number,
): void {
  ctx.save();
  const ribbons = [
    { baseY: h * 0.24, amp: 28, freq: 0.0055, speed: 0.7, color: 'rgba(34, 211, 238, 0.14)', width: 52 },
    { baseY: h * 0.46, amp: 34, freq: 0.0045, speed: -0.55, color: 'rgba(167, 139, 250, 0.12)', width: 64 },
    { baseY: h * 0.74, amp: 24, freq: 0.006, speed: 0.9, color: 'rgba(45, 212, 191, 0.10)', width: 44 },
  ];

  for (const r of ribbons) {
    ctx.strokeStyle = r.color;
    ctx.lineWidth = r.width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let x = 0; x <= w; x += 64) {
      const y =
        r.baseY +
        Math.sin(x * r.freq + timeSec * r.speed) * r.amp +
        Math.cos(x * r.freq * 0.5 - timeSec * 0.4) * (r.amp * 0.4);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawFlightLanes(
  ctx: CanvasRenderingContext2D,
  state: BattleState,
  theme: SectorTheme,
  timeSec: number,
): void {
  const { arenaWidth, laneYs, selectedLane, nextAutoLane } = state;
  const laneStartX = 148;
  const laneEndX = arenaWidth - 148;
  const laneWidth = laneEndX - laneStartX;
  const bandHeight = 96;

  for (let i = 0; i < 3; i++) {
    const laneIdx = i as LaneIndex;
    const cy = laneYs[i];
    const topY = cy - bandHeight / 2;
    const isManualSelected = selectedLane === laneIdx;
    const isAutoNext = selectedLane === 'auto' && nextAutoLane === laneIdx;

    // Lane corridor fill
    ctx.fillStyle = isManualSelected ? theme.laneActiveFill : theme.laneFill;
    ctx.beginPath();
    ctx.roundRect(laneStartX, topY, laneWidth, bandHeight, 12);
    ctx.fill();

    // Subtle directional centerline dashes
    ctx.save();
    ctx.strokeStyle = isManualSelected
      ? 'rgba(56, 189, 248, 0.28)'
      : 'rgba(148, 163, 184, 0.10)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([14, 18]);
    ctx.lineDashOffset = -timeSec * 28;
    ctx.beginPath();
    ctx.moveTo(laneStartX + 46, cy);
    ctx.lineTo(laneEndX - 46, cy);
    ctx.stroke();
    ctx.restore();

    // Highlight border on selected lane or next auto lane
    if (isManualSelected) {
      const pulse = 0.65 + 0.35 * Math.sin(timeSec * 5.2);
      ctx.save();
      ctx.strokeStyle = theme.laneActiveGlow;
      ctx.globalAlpha = 0.45 + 0.3 * pulse;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(laneStartX, topY, laneWidth, bandHeight, 12);
      ctx.stroke();

      // Forward launch chevron glow near player launch side
      ctx.fillStyle = theme.laneActiveGlow;
      ctx.globalAlpha = 0.45 * pulse;
      for (let c = 0; c < 3; c++) {
        const cx = laneStartX + 74 + c * 22 + ((timeSec * 36) % 22);
        ctx.beginPath();
        ctx.moveTo(cx - 5, cy - 8);
        ctx.lineTo(cx + 5, cy);
        ctx.lineTo(cx - 5, cy + 8);
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = theme.laneActiveGlow;
        ctx.stroke();
      }
      ctx.restore();
    } else if (isAutoNext) {
      const pulse = 0.5 + 0.5 * Math.sin(timeSec * 4.5);
      ctx.save();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
      ctx.globalAlpha = 0.35 + 0.3 * pulse;
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.roundRect(laneStartX, topY, laneWidth, bandHeight, 12);
      ctx.stroke();
      ctx.restore();
    }

    // Tactical lane marker badge (TOP / MID / BOT)
    ctx.save();
    ctx.font = '700 11px "Chakra Petch", "Space Grotesk", sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = isManualSelected
      ? '#7dd3fc'
      : isAutoNext
        ? '#fcd34d'
        : theme.markerColor;
    ctx.fillText(LANE_LABELS[i], laneStartX + 12, cy);

    if (isAutoNext) {
      ctx.font = '700 9px "JetBrains Mono", monospace';
      ctx.fillStyle = 'rgba(252, 211, 77, 0.78)';
      ctx.fillText('AUTO', laneStartX + 12, cy + 14);
    }
    ctx.restore();
  }

  // Crisp lane divider rails between lanes 0-1 and 1-2
  ctx.save();
  ctx.strokeStyle = theme.laneBorder;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 10]);
  for (let i = 0; i < 2; i++) {
    const divY = (laneYs[i] + laneYs[i + 1]) * 0.5;
    ctx.beginPath();
    ctx.moveTo(laneStartX + 10, divY);
    ctx.lineTo(laneEndX - 10, divY);
    ctx.stroke();
  }
  ctx.restore();

  // Subtle launch conduits linking Player & Enemy Motherships to all 3 lanes
  ctx.save();
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const ly = laneYs[i];
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
    ctx.beginPath();
    ctx.moveTo(116, 270);
    ctx.quadraticCurveTo(134, ly, laneStartX, ly);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(244, 63, 94, 0.20)';
    ctx.beginPath();
    ctx.moveTo(arenaWidth - 116, 270);
    ctx.quadraticCurveTo(arenaWidth - 134, ly, laneEndX, ly);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawSpaceBackdrop(
  ctx: CanvasRenderingContext2D,
  state: BattleState,
  timeSec: number,
): void {
  const { arenaWidth: w, arenaHeight: h, sectorId } = state;
  const theme = SECTOR_THEMES[sectorId] ?? SECTOR_THEMES.scrap_belt;

  // Base vertical cosmic gradient
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, theme.bgTop);
  bg.addColorStop(0.5, theme.bgMid);
  bg.addColorStop(1, theme.bgBottom);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Soft nebula clouds & starfield
  drawNebulaClouds(ctx, w, h, theme.nebulaA, theme.nebulaB, timeSec);
  drawStarfield(ctx, w, timeSec, sectorId === 'endless' ? 1.2 : 0);

  // Sector-specific parallax scenery
  if (sectorId === 'scrap_belt') {
    drawScrapBeltLayer(ctx, w, h, timeSec);
  } else if (sectorId === 'crimson_nebula') {
    drawCrimsonNebulaLayer(ctx, w, h, timeSec);
  } else if (sectorId === 'obsidian_core') {
    drawObsidianCoreLayer(ctx, w, h, timeSec);
  } else {
    drawEndlessAuroraLayer(ctx, w, h, timeSec);
  }

  // 3-lane flight corridors & tactical lane highlights
  drawFlightLanes(ctx, state, theme, timeSec);

  // Subtle overdrive speed streaks across arena when Fleet Overdrive is active
  if (state.overdriveActiveTimer > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 10; i++) {
      const sy = 36 + i * 52;
      const sx = ((timeSec * 680 + i * 190) % (w + 220)) - 220;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 130, sy);
      ctx.stroke();
    }
    ctx.restore();
  }
}
