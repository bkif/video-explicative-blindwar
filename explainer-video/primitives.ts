import {
  FONT_DISPLAY,
  FONT_MONO,
  FONT_SANS,
  RenderContext2D,
  TABLETOP_THEME,
  drawTextWithShadow,
  traceRoundedRect,
} from './theme';

export function clamp(value: number, min = 0, max = 1): number {
  return Math.max(min, Math.min(max, value));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t, 0, 1);
}

export function easeOutCubic(t: number): number {
  const x = clamp(t, 0, 1);
  return 1 - Math.pow(1 - x, 3);
}

export function easeInOutCubic(t: number): number {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function easeOutBack(t: number): number {
  const x = clamp(t, 0, 1);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

export type BlindWarRole =
  | 'Révélateur'
  | 'Builder'
  | 'Phantom'
  | 'Bombardier'
  | 'Gardien'
  | 'Bodybuilder'
  | 'Provocateur'
  | 'Dummy';

export interface TabletopPiece {
  readonly id: string;
  readonly row: number;
  readonly col: number;
  readonly owner: 'near' | 'far';
  readonly role: BlindWarRole;
  readonly isMasked: boolean;
  readonly hasShield?: boolean;
}

export interface HandGesture {
  readonly player: 'near' | 'far';
  readonly action: 'move' | 'place_wall' | 'shield' | 'reveal' | 'point';
  readonly from?: readonly [number, number];
  readonly to?: readonly [number, number];
  readonly startProgress: number;
  readonly endProgress: number;
}

export interface BoardRect {
  readonly x: number;
  readonly y: number;
  readonly size: number;
}

export interface TileHighlight {
  readonly col: number;
  readonly row: number;
  readonly color: string;
  readonly alpha: number;
}

export function boardSquareCenter(
  rect: BoardRect,
  col: number,
  row: number,
): { cx: number; cy: number; cellSize: number } {
  const pad = rect.size * 0.048;
  const inner = rect.size - pad * 2;
  const cellSize = inner / 9;
  return {
    cx: rect.x + pad + (col + 0.5) * cellSize,
    cy: rect.y + pad + (row + 0.5) * cellSize,
    cellSize,
  };
}

const COL_LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'] as const;

/**
 * Draws the physical wood-and-slate 9x9 BLIND WAR board with cast shadow,
 * beveled hardwood frame, brass trim, and engraved coordinates.
 */
export function drawTabletopBoard9x9(
  ctx: RenderContext2D,
  rect: BoardRect,
  highlights: readonly TileHighlight[] = [],
): void {
  const pad = rect.size * 0.048;
  const innerSize = rect.size - pad * 2;
  const cell = innerSize / 9;

  ctx.save();

  // Soft cast shadow on wooden tabletop
  ctx.fillStyle = 'rgba(8, 4, 2, 0.56)';
  traceRoundedRect(ctx, rect.x + 14, rect.y + 18, rect.size, rect.size, 18);
  ctx.fill();

  // Outer beveled hardwood frame
  traceRoundedRect(ctx, rect.x, rect.y, rect.size, rect.size, 16);
  const frameGrad = ctx.createLinearGradient(rect.x, rect.y, rect.x + rect.size, rect.y + rect.size);
  frameGrad.addColorStop(0, '#2B221D');
  frameGrad.addColorStop(0.5, TABLETOP_THEME.boardFrame);
  frameGrad.addColorStop(1, '#120E0C');
  ctx.fillStyle = frameGrad;
  ctx.fill();

  ctx.strokeStyle = TABLETOP_THEME.boardBrass;
  ctx.lineWidth = 2.6;
  ctx.stroke();

  // 9x9 grid (81 squares)
  const gridX = rect.x + pad;
  const gridY = rect.y + pad;

  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 9; col++) {
      const isLight = (row + col) % 2 === 0;
      const tx = gridX + col * cell;
      const ty = gridY + row * cell;
      ctx.fillStyle = isLight ? TABLETOP_THEME.tileLight : TABLETOP_THEME.tileDark;
      ctx.fillRect(tx, ty, cell + 0.4, cell + 0.4);
      ctx.strokeStyle = TABLETOP_THEME.tileBorder;
      ctx.lineWidth = 1;
      ctx.strokeRect(tx, ty, cell, cell);
    }
  }

  // Translucent tactical projections on tiles
  for (const hl of highlights) {
    const tx = gridX + hl.col * cell;
    const ty = gridY + hl.row * cell;
    ctx.save();
    ctx.globalAlpha = clamp(hl.alpha, 0, 1);
    ctx.fillStyle = hl.color;
    ctx.fillRect(tx + 2, ty + 2, cell - 4, cell - 4);
    ctx.strokeStyle = hl.color;
    ctx.lineWidth = 2.4;
    ctx.strokeRect(tx + 2, ty + 2, cell - 4, cell - 4);
    ctx.restore();
  }

  // Engraved brass coordinates A-I & 9-1
  ctx.fillStyle = TABLETOP_THEME.goldBright;
  ctx.font = `700 ${Math.max(11, Math.round(pad * 0.46))}px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 9; i++) {
    ctx.fillText(COL_LABELS[i] ?? '', gridX + (i + 0.5) * cell, rect.y + rect.size - pad * 0.46);
    ctx.fillText(String(9 - i), rect.x + pad * 0.46, gridY + (i + 0.5) * cell);
  }

  ctx.restore();
}

const ROLE_SHORT_CODES: Readonly<Record<BlindWarRole, string>> = {
  Révélateur: 'REV',
  Builder: 'BLD',
  Phantom: 'PHT',
  Bombardier: 'BMB',
  Gardien: 'GRD',
  Bodybuilder: 'BDY',
  Provocateur: 'PRV',
  Dummy: 'DMY',
};

function drawRoleEmblem(
  ctx: RenderContext2D,
  role: BlindWarRole,
  r: number,
  color: string,
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(2, r * 0.1);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (role) {
    case 'Révélateur':
      // Eye + scan iris
      ctx.beginPath();
      ctx.moveTo(-r * 0.48, 0);
      ctx.quadraticCurveTo(0, -r * 0.42, r * 0.48, 0);
      ctx.quadraticCurveTo(0, r * 0.42, -r * 0.48, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'Builder':
      // Stacked masonry blocks
      ctx.strokeRect(-r * 0.38, -r * 0.28, r * 0.76, r * 0.24);
      ctx.strokeRect(-r * 0.38, r * 0.04, r * 0.36, r * 0.24);
      ctx.strokeRect(r * 0.02, r * 0.04, r * 0.36, r * 0.24);
      break;
    case 'Phantom':
      // Ethereal phasing silhouette
      ctx.beginPath();
      ctx.arc(0, -r * 0.1, r * 0.32, Math.PI, Math.PI * 2);
      ctx.lineTo(r * 0.32, r * 0.34);
      ctx.lineTo(r * 0.12, r * 0.18);
      ctx.lineTo(0, r * 0.34);
      ctx.lineTo(-r * 0.12, r * 0.18);
      ctx.lineTo(-r * 0.32, r * 0.34);
      ctx.closePath();
      ctx.stroke();
      break;
    case 'Bombardier':
      // Crisp X crosshairs + center core
      ctx.beginPath();
      ctx.moveTo(-r * 0.36, -r * 0.36);
      ctx.lineTo(r * 0.36, r * 0.36);
      ctx.moveTo(r * 0.36, -r * 0.36);
      ctx.lineTo(-r * 0.36, r * 0.36);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.15, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'Gardien':
      // Protective crest shield
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.42);
      ctx.lineTo(r * 0.38, -r * 0.24);
      ctx.lineTo(r * 0.3, r * 0.18);
      ctx.lineTo(0, r * 0.44);
      ctx.lineTo(-r * 0.3, r * 0.18);
      ctx.lineTo(-r * 0.38, -r * 0.24);
      ctx.closePath();
      ctx.stroke();
      break;
    case 'Bodybuilder':
      // Upward launch chevron
      ctx.beginPath();
      ctx.moveTo(-r * 0.38, r * 0.12);
      ctx.lineTo(0, -r * 0.34);
      ctx.lineTo(r * 0.38, r * 0.12);
      ctx.moveTo(-r * 0.24, r * 0.36);
      ctx.lineTo(0, r * 0.04);
      ctx.lineTo(r * 0.24, r * 0.36);
      ctx.stroke();
      break;
    case 'Provocateur':
      // Bullseye magnet / taunt diamond
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.42);
      ctx.lineTo(r * 0.42, 0);
      ctx.lineTo(0, r * 0.42);
      ctx.lineTo(-r * 0.42, 0);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.12, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'Dummy':
      // Minimal hollow decoy circle
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      break;
  }

  ctx.restore();
}

export interface PhysicalPieceRenderOptions {
  readonly lift?: number; // 0 = resting on board, 1 = lifted by player hand
  readonly revealT?: number; // 0 = closed mask, 1 = hinged/slid open
  readonly shieldShatterT?: number; // 0 = intact, >0 = shattering
  readonly alpha?: number;
}

/**
 * Draws a dual-sided physical tabletop piece:
 * - Near player (or unmasked): carved wooden/slate token showing character icon & code
 * - Far player (masked): solid opaque physical mask/shield face hiding identity
 */
export function drawPhysicalPiece(
  ctx: RenderContext2D,
  cx: number,
  cy: number,
  cellSize: number,
  piece: TabletopPiece,
  opts: PhysicalPieceRenderOptions = {},
): void {
  const r = cellSize * 0.38;
  const lift = clamp(opts.lift ?? 0, 0, 1);
  const revealT = clamp(opts.revealT ?? (piece.isMasked ? 0 : 1), 0, 1);
  const alpha = clamp(opts.alpha ?? 1, 0, 1);
  if (alpha <= 0.01) return;

  ctx.save();
  ctx.globalAlpha *= alpha;

  // Elevation lift shadow offset
  const shadowOffX = 4 + lift * 14;
  const shadowOffY = 6 + lift * 18;
  ctx.fillStyle = `rgba(10, 6, 4, ${0.42 - lift * 0.14})`;
  ctx.beginPath();
  ctx.ellipse(cx + shadowOffX, cy + shadowOffY, r * 0.96, r * 0.92, 0, 0, Math.PI * 2);
  ctx.fill();

  const drawX = cx;
  const drawY = cy - lift * 14;
  const scale = 1 + lift * 0.09;

  ctx.translate(drawX, drawY);
  ctx.scale(scale, scale);

  // Physical base token disc
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle =
    piece.owner === 'near' ? TABLETOP_THEME.nearPieceFill : TABLETOP_THEME.farPieceFill;
  ctx.fill();
  ctx.strokeStyle =
    piece.owner === 'near' ? TABLETOP_THEME.nearPieceRim : TABLETOP_THEME.farPieceRim;
  ctx.lineWidth = 2.8;
  ctx.stroke();

  // Inner carved ring
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
  ctx.strokeStyle =
    piece.owner === 'near' ? 'rgba(139, 98, 27, 0.35)' : 'rgba(207, 160, 73, 0.35)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Character emblem & short label (visible if near player or mask lifted)
  if (!piece.isMasked || revealT > 0.08) {
    ctx.save();
    ctx.globalAlpha *= piece.isMasked ? easeOutCubic(revealT) : 1;
    const iconColor = piece.owner === 'near' ? TABLETOP_THEME.inkDark : TABLETOP_THEME.goldBright;
    drawRoleEmblem(ctx, piece.role, r * 0.85, iconColor);
    ctx.fillStyle = iconColor;
    ctx.font = `700 ${Math.max(8, Math.round(r * 0.3))}px ${FONT_MONO}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ROLE_SHORT_CODES[piece.role], 0, r * 0.56);
    ctx.restore();
  }

  // Solid opaque physical mask face covering hidden opponent pieces
  if (piece.isMasked && revealT < 0.98) {
    const maskClose = 1 - easeOutCubic(revealT);
    ctx.save();
    ctx.globalAlpha *= maskClose;
    // Hinged/sliding upward lift as mask opens
    ctx.translate(0, -revealT * r * 0.95);
    ctx.scale(1, Math.max(0.12, maskClose));

    ctx.beginPath();
    ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2);
    const maskGrad = ctx.createLinearGradient(-r, -r, r, r);
    maskGrad.addColorStop(0, '#2A2530');
    maskGrad.addColorStop(1, TABLETOP_THEME.farPieceMask);
    ctx.fillStyle = maskGrad;
    ctx.fill();
    ctx.strokeStyle = TABLETOP_THEME.boardBrass;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Embossed physical shield/mask crest on front
    ctx.strokeStyle = 'rgba(243, 207, 122, 0.72)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-r * 0.42, -r * 0.14);
    ctx.quadraticCurveTo(0, -r * 0.38, r * 0.42, -r * 0.14);
    ctx.quadraticCurveTo(r * 0.3, r * 0.24, 0, r * 0.16);
    ctx.quadraticCurveTo(-r * 0.3, r * 0.24, -r * 0.42, -r * 0.14);
    ctx.stroke();
    ctx.restore();
  }

  // Physical Gardien Shield Ring
  if (piece.hasShield) {
    const shatterT = clamp(opts.shieldShatterT ?? 0, 0, 1);
    if (shatterT < 0.05) {
      ctx.strokeStyle = TABLETOP_THEME.shieldBlue;
      ctx.lineWidth = 3.5;
      ctx.shadowColor = TABLETOP_THEME.shieldBlue;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.shadowBlur = 0;
    } else if (shatterT < 0.98) {
      // Shattering ring shards
      ctx.save();
      ctx.globalAlpha *= 1 - shatterT;
      ctx.strokeStyle = TABLETOP_THEME.shieldBlue;
      ctx.lineWidth = 3;
      for (let s = 0; s < 6; s++) {
        const a0 = (s / 6) * Math.PI * 2;
        const a1 = a0 + 0.45;
        const dist = r * (1.18 + shatterT * 0.7);
        ctx.beginPath();
        ctx.arc(0, 0, dist, a0, a1);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  ctx.restore();
}

/**
 * Draws a physical dark-slate resin wall token placed by Builder.
 */
export function drawPhysicalWallToken(
  ctx: RenderContext2D,
  cx: number,
  cy: number,
  cellSize: number,
  dropT = 1,
): void {
  const t = easeOutCubic(clamp(dropT, 0, 1));
  if (t <= 0.01) return;
  const w = cellSize * 0.84;
  const h = cellSize * 0.44;
  const lift = (1 - t) * 18;

  ctx.save();
  ctx.fillStyle = 'rgba(8, 4, 2, 0.48)';
  traceRoundedRect(ctx, cx - w / 2 + 5 + lift * 0.5, cy - h / 2 + 6 + lift * 0.5, w, h, 6);
  ctx.fill();

  traceRoundedRect(ctx, cx - w / 2, cy - h / 2 - lift, w, h, 6);
  const grad = ctx.createLinearGradient(cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2);
  grad.addColorStop(0, '#57534E');
  grad.addColorStop(1, '#292524');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = TABLETOP_THEME.boardBrass;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Subtle carved stone seam
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.28, cy - lift);
  ctx.lineTo(cx + w * 0.28, cy - lift);
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws a cleanly illustrated articulated real-life player hand reaching into frame
 * from the bottom ('near') or top ('far') with realistic soft drop shadow.
 */
export function drawPlayerHand(
  ctx: RenderContext2D,
  targetX: number,
  targetY: number,
  player: 'near' | 'far',
  pinch = 0.5,
  alpha = 1,
): void {
  if (alpha <= 0.01) return;
  const isNear = player === 'near';

  ctx.save();
  ctx.globalAlpha *= clamp(alpha, 0, 1);
  ctx.translate(targetX, targetY);
  if (!isNear) {
    ctx.rotate(Math.PI);
  }

  // Soft overhead lamp shadow cast onto the board
  ctx.fillStyle = 'rgba(10, 5, 2, 0.34)';
  ctx.beginPath();
  ctx.ellipse(16, 62, 42, 68, 0.14, 0, Math.PI * 2);
  ctx.fill();

  // Forearm sleeve cuff
  ctx.fillStyle = isNear ? '#2B3A4A' : '#3E2B2F';
  traceRoundedRect(ctx, -34, 110, 68, 130, 18);
  ctx.fill();

  // Palm & wrist
  const skinBase = isNear ? '#E8BE9E' : '#D9A785';
  const skinShade = isNear ? '#C99773' : '#B58261';
  const palmGrad = ctx.createLinearGradient(-34, 24, 34, 115);
  palmGrad.addColorStop(0, skinBase);
  palmGrad.addColorStop(1, skinShade);
  ctx.fillStyle = palmGrad;
  ctx.strokeStyle = 'rgba(60, 34, 20, 0.45)';
  ctx.lineWidth = 1.8;

  ctx.beginPath();
  ctx.moveTo(-28, 118);
  ctx.quadraticCurveTo(-36, 72, -30, 38);
  ctx.quadraticCurveTo(-8, 22, 26, 36);
  ctx.quadraticCurveTo(36, 72, 28, 118);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Thumb & index finger pinching/guiding the piece
  const gap = lerp(16, 7, clamp(pinch, 0, 1));
  ctx.fillStyle = skinBase;

  // Thumb (left)
  ctx.beginPath();
  ctx.ellipse(-gap - 4, 18, 10, 24, 0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Index finger (right)
  ctx.beginPath();
  ctx.ellipse(gap, 10, 9.5, 28, -0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Middle finger curled slightly behind
  ctx.fillStyle = skinShade;
  ctx.beginPath();
  ctx.ellipse(gap + 15, 28, 9, 22, -0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

/**
 * Draws the Révélateur 3x3 translucent scan projection directly on the board.
 */
export function drawRevealScan3x3(
  ctx: RenderContext2D,
  boardRect: BoardRect,
  centerCol: number,
  centerRow: number,
  scanT: number,
): void {
  const t = clamp(scanT, 0, 1);
  if (t <= 0.01) return;

  const topLeft = boardSquareCenter(boardRect, centerCol - 1, centerRow - 1);
  const boxX = topLeft.cx - topLeft.cellSize / 2;
  const boxY = topLeft.cy - topLeft.cellSize / 2;
  const boxSize = topLeft.cellSize * 3;

  ctx.save();
  ctx.fillStyle = `rgba(56, 189, 248, ${0.14 * t})`;
  ctx.fillRect(boxX, boxY, boxSize, boxSize);

  ctx.strokeStyle = TABLETOP_THEME.scanCyan;
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 6]);
  ctx.strokeRect(boxX, boxY, boxSize, boxSize);
  ctx.setLineDash([]);

  drawTextWithShadow(ctx, 'SCAN 3×3 · 1 PIÈCE RÉVÉLÉE (2 TOURS)', boxX + boxSize / 2, boxY - 16, {
    font: `700 13px ${FONT_MONO}`,
    color: TABLETOP_THEME.scanCyan,
    shadowColor: 'rgba(0,0,0,0.9)',
    shadowBlur: 8,
  });
  ctx.restore();
}

/**
 * Draws Bombardier's X-pattern strike: center square (strongest) + 4 diagonal adjacent squares
 * while orthogonal squares remain untouched.
 */
export function drawBombardierXBlast(
  ctx: RenderContext2D,
  boardRect: BoardRect,
  centerCol: number,
  centerRow: number,
  blastT: number,
): void {
  const t = clamp(blastT, 0, 1);
  if (t <= 0.01) return;

  const center = boardSquareCenter(boardRect, centerCol, centerRow);
  const cell = center.cellSize;
  const pulse = Math.sin(t * Math.PI);

  ctx.save();
  // Center square (strongest impact)
  ctx.fillStyle = `rgba(239, 68, 68, ${0.46 * (0.5 + 0.5 * pulse)})`;
  ctx.fillRect(center.cx - cell / 2 + 2, center.cy - cell / 2 + 2, cell - 4, cell - 4);
  ctx.strokeStyle = TABLETOP_THEME.blastCrimson;
  ctx.lineWidth = 3;
  ctx.strokeRect(center.cx - cell / 2 + 2, center.cy - cell / 2 + 2, cell - 4, cell - 4);

  // Four diagonal adjacent squares (X-shape)
  const diagonals = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const;
  for (const [dc, dr] of diagonals) {
    const pos = boardSquareCenter(boardRect, centerCol + dc, centerRow + dr);
    ctx.fillStyle = `rgba(249, 115, 22, ${0.32 * (0.5 + 0.5 * pulse)})`;
    ctx.fillRect(pos.cx - cell / 2 + 3, pos.cy - cell / 2 + 3, cell - 6, cell - 6);
    ctx.strokeStyle = TABLETOP_THEME.blastAmber;
    ctx.lineWidth = 2.4;
    ctx.strokeRect(pos.cx - cell / 2 + 3, pos.cy - cell / 2 + 3, cell - 6, cell - 6);
  }
  ctx.restore();
}

/**
 * Draws Bodybuilder's dashed parabolic throw arc over a wall onto an empty square.
 */
export function drawThrowArc(
  ctx: RenderContext2D,
  boardRect: BoardRect,
  fromCol: number,
  fromRow: number,
  toCol: number,
  toRow: number,
  arcT: number,
): void {
  const t = clamp(arcT, 0, 1);
  if (t <= 0.01) return;
  const p0 = boardSquareCenter(boardRect, fromCol, fromRow);
  const p1 = boardSquareCenter(boardRect, toCol, toRow);
  const midX = (p0.cx + p1.cx) / 2;
  const midY = Math.min(p0.cy, p1.cy) - p0.cellSize * 1.4;

  ctx.save();
  ctx.strokeStyle = TABLETOP_THEME.throwEmerald;
  ctx.lineWidth = 3.5;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(p0.cx, p0.cy);
  ctx.quadraticCurveTo(midX, midY, p1.cx, p1.cy);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

/**
 * Draws Provocateur's magnetic redirect tether pulling an enemy attack onto itself.
 */
export function drawProvocateurTether(
  ctx: RenderContext2D,
  boardRect: BoardRect,
  fromCol: number,
  fromRow: number,
  toCol: number,
  toRow: number,
  tetherT: number,
): void {
  const t = clamp(tetherT, 0, 1);
  if (t <= 0.01) return;
  const p0 = boardSquareCenter(boardRect, fromCol, fromRow);
  const p1 = boardSquareCenter(boardRect, toCol, toRow);

  ctx.save();
  ctx.strokeStyle = TABLETOP_THEME.provokeViolet;
  ctx.lineWidth = 4;
  ctx.shadowColor = TABLETOP_THEME.provokeViolet;
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.moveTo(p0.cx, p0.cy);
  ctx.lineTo(lerp(p0.cx, p1.cx, t), lerp(p0.cy, p1.cy, t));
  ctx.stroke();
  ctx.restore();
}

export function drawAnnouncementBadge(
  ctx: RenderContext2D,
  cx: number,
  cy: number,
  text: string,
  accent: string,
  popT: number,
): void {
  const t = clamp(popT, 0, 1);
  if (t <= 0.01) return;
  const s = easeOutBack(t);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  ctx.font = `700 16px ${FONT_SANS}`;
  const w = Math.max(220, ctx.measureText(text).width + 44);
  const h = 42;
  traceRoundedRect(ctx, -w / 2, -h / 2, w, h, 21);
  ctx.fillStyle = TABLETOP_THEME.obsidianPill;
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = TABLETOP_THEME.textLight;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, 1);
  ctx.restore();
}

export interface SequenceBarItem {
  readonly id: string;
  readonly label: string;
  readonly startFrame: number;
  readonly durationFrames: number;
}

export function drawSequenceProgressBar(
  ctx: RenderContext2D,
  width: number,
  height: number,
  sequences: readonly SequenceBarItem[],
  currentFrame: number,
  totalFrames: number,
  isVertical: boolean,
): void {
  const marginX = isVertical ? 48 : 84;
  const barH = isVertical ? 54 : 50;
  const y = height - barH - (isVertical ? 116 : 22);
  const totalW = width - marginX * 2;

  ctx.save();
  traceRoundedRect(ctx, marginX, y, totalW, barH, 14);
  ctx.fillStyle = 'rgba(14, 11, 10, 0.86)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(207, 160, 73, 0.42)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  const innerPad = 12;
  const segGap = 6;
  const segAreaW = totalW - innerPad * 2;
  const trackY = y + barH - 12;
  const trackH = 4.5;

  for (let i = 0; i < sequences.length; i++) {
    const seq = sequences[i];
    if (!seq) continue;
    const fracStart = seq.startFrame / totalFrames;
    const fracLen = seq.durationFrames / totalFrames;
    const sx = marginX + innerPad + fracStart * segAreaW + (i > 0 ? segGap * 0.5 : 0);
    const sw = Math.max(12, fracLen * segAreaW - segGap);
    const prog = clamp((currentFrame - seq.startFrame) / seq.durationFrames, 0, 1);
    const isActive = currentFrame >= seq.startFrame && currentFrame < seq.startFrame + seq.durationFrames;

    traceRoundedRect(ctx, sx, trackY, sw, trackH, 2);
    ctx.fillStyle = 'rgba(214, 206, 194, 0.22)';
    ctx.fill();

    if (prog > 0) {
      traceRoundedRect(ctx, sx, trackY, sw * prog, trackH, 2);
      ctx.fillStyle = TABLETOP_THEME.goldBright;
      ctx.fill();
    }

    const labelText = isVertical ? `0${i + 1}` : seq.label;
    ctx.fillStyle = isActive
      ? TABLETOP_THEME.goldBright
      : prog >= 1
        ? TABLETOP_THEME.textSoft
        : 'rgba(214, 206, 194, 0.55)';
    ctx.font = `${isActive ? 700 : 600} ${isVertical ? 13 : 11}px ${FONT_MONO}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(labelText, sx + sw / 2, y + 18, sw - 4);
  }

  ctx.restore();
}

export function drawTitleStamp(
  ctx: RenderContext2D,
  cx: number,
  cy: number,
  title: string,
  subtitle: string,
): void {
  drawTextWithShadow(ctx, title, cx, cy - 18, {
    font: `700 44px ${FONT_DISPLAY}`,
    color: TABLETOP_THEME.goldBright,
    shadowColor: 'rgba(0,0,0,0.85)',
    shadowBlur: 18,
  });
  drawTextWithShadow(ctx, subtitle, cx, cy + 28, {
    font: `600 18px ${FONT_MONO}`,
    color: TABLETOP_THEME.textSoft,
    shadowColor: 'rgba(0,0,0,0.85)',
    shadowBlur: 10,
  });
}
