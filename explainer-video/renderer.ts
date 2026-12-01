import {
  BoardRect,
  PieceFaction,
  PieceType,
  TileHighlight,
  boardSquareCenter,
  clamp,
  computeScreenShake,
  drawBoard9x9,
  drawChapterProgressBar,
  drawChessPiece,
  drawComicCallout,
  drawPowerCard,
  drawShieldBounceImpact,
  drawStalkerPawnTether,
  easeInOutQuart,
  easeOutBack,
  easeOutCubic,
  lerp,
} from './primitives';
import {
  ActiveBeatState,
  ResolvedTimeline,
  getBeatAtFrame,
} from './storyboard';
import { drawSubtitleOverlay, getActiveSubtitleCue } from './subtitles';
import {
  AspectMode,
  BLIND_WAR_THEME,
  FONT_DISPLAY,
  FONT_MONO,
  FONT_SANS,
  RenderContext2D,
  drawAnimeSpeedLines,
  drawCharacterAvatar,
  drawSplitDualityBackground,
  drawTextWithShadow,
  drawWingedMasqueradeEmblem,
  getDimensions,
  traceRoundedRect,
} from './theme';

export interface RenderOptions {
  readonly showSubtitles?: boolean;
}

interface LayoutZones {
  width: number;
  height: number;
  isVertical: boolean;
  boardRect: BoardRect;
  panelRect: { x: number; y: number; w: number; h: number };
  headerY: number;
  leoAvatar: { cx: number; cy: number; r: number };
  samAvatar: { cx: number; cy: number; r: number };
}

function computeLayout(aspectRatio: AspectMode): LayoutZones {
  const { width, height } = getDimensions(aspectRatio);
  const isVertical = aspectRatio === '9:16';

  if (!isVertical) {
    return {
      width,
      height,
      isVertical: false,
      headerY: 56,
      boardRect: { x: 185, y: 158, size: 685 },
      panelRect: { x: 935, y: 158, w: 825, h: 685 },
      leoAvatar: { cx: 94, cy: 310, r: 58 },
      samAvatar: { cx: 94, cy: 560, r: 58 },
    };
  }

  return {
    width,
    height,
    isVertical: true,
    headerY: 74,
    boardRect: { x: 185, y: 215, size: 710 },
    panelRect: { x: 76, y: 955, w: 928, h: 590 },
    leoAvatar: { cx: 96, cy: 365, r: 54 },
    samAvatar: { cx: 984, cy: 365, r: 54 },
  };
}

function seg(t: number, start: number, span: number): number {
  return clamp((t - start) / Math.max(0.0001, span), 0, 1);
}

function drawTopBanner(
  ctx: RenderContext2D,
  layout: LayoutZones,
  label: string,
  headline: string,
): void {
  const { width, isVertical, headerY } = layout;
  ctx.save();
  const barW = isVertical ? width - 64 : 980;
  const barH = isVertical ? 112 : 96;
  traceRoundedRect(ctx, width / 2 - barW / 2, headerY - 40, barW, barH, 20);
  ctx.fillStyle = 'rgba(10, 8, 22, 0.86)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(212, 160, 57, 0.45)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  drawTextWithShadow(ctx, `${label}  ·  BLIND WAR BY MHLGAMES`, width / 2, headerY - 14, {
    font: `700 13px ${FONT_MONO}`,
    color: BLIND_WAR_THEME.goldBright,
    maxWidth: barW - 40,
  });

  drawTextWithShadow(ctx, headline, width / 2, headerY + 26, {
    font: `800 ${isVertical ? 34 : 36}px ${FONT_DISPLAY}`,
    color: BLIND_WAR_THEME.textLight,
    shadowColor: 'rgba(124, 58, 237, 0.7)',
    shadowBlur: 16,
    maxWidth: barW - 48,
  });
  ctx.restore();
}

function drawPanelFrame(
  ctx: RenderContext2D,
  rect: { x: number; y: number; w: number; h: number },
  accent: string,
): void {
  ctx.save();
  traceRoundedRect(ctx, rect.x, rect.y, rect.w, rect.h, 24);
  const bg = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
  bg.addColorStop(0, 'rgba(17, 13, 36, 0.90)');
  bg.addColorStop(1, 'rgba(9, 7, 20, 0.94)');
  ctx.fillStyle = bg;
  ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
  ctx.shadowBlur = 22;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.restore();
}

function renderColdOpenScene(
  ctx: RenderContext2D,
  layout: LayoutZones,
  beat: ActiveBeatState,
  timeSec: number,
): void {
  const { width, height, boardRect, panelRect, isVertical } = layout;
  const lineId = beat.line.id;
  const lineT = beat.lineProgress;

  const isHookLine = lineId === '01-leo';
  const isMaskFlip = lineId === '03-leo';

  drawSplitDualityBackground(ctx, width, height, isHookLine ? 0.5 : 0.2, timeSec, 0.9);

  if (isHookLine) {
    // Anti-scroll 2s cold open: speed-lines + dramatic zoom on disguised Queen
    const zoom = 1 + 0.08 * easeOutCubic(seg(lineT, 0, 0.4));
    const shake = computeScreenShake((1 - seg(lineT, 0.05, 0.35)) * 12, timeSec);
    ctx.save();
    ctx.translate(width / 2 + shake.dx, height / 2 + shake.dy);
    ctx.scale(zoom, zoom);
    ctx.translate(-width / 2, -height / 2);

    drawAnimeSpeedLines(
      ctx,
      width,
      height,
      boardRect.x + boardRect.size / 2,
      boardRect.y + boardRect.size / 2,
      0.55,
      'rgba(244, 63, 94, 0.28)',
      timeSec,
    );

    drawBoard9x9(ctx, boardRect, {
      highlights: [{ col: 4, row: 4, color: BLIND_WAR_THEME.royalCrimson, alpha: 0.45 }],
      showGridBadge: true,
    });

    const qPos = boardSquareCenter(boardRect, 4, 4);
    const maskLift = easeOutCubic(seg(lineT, 0.15, 0.35));
    drawChessPiece(ctx, qPos.cx, qPos.cy, qPos.cellSize, 'queen', 'dark', {
      masked: true,
      maskLift,
      scale: 1 + 0.35 * maskLift,
      glowColor: BLIND_WAR_THEME.royalCrimson,
      timeSec,
    });

    const kPos = boardSquareCenter(boardRect, 3, 6);
    drawChessPiece(ctx, kPos.cx, kPos.cy, kPos.cellSize, 'knight', 'light', { timeSec });

    drawComicCallout(
      ctx,
      qPos.cx,
      qPos.cy - 92,
      'PIÈGE FATAL !',
      seg(lineT, 0.22, 0.25),
      BLIND_WAR_THEME.royalCrimson,
      -0.08,
    );

    ctx.restore();

    // Right / Bottom POV Hook Card
    drawPanelFrame(ctx, panelRect, BLIND_WAR_THEME.royalCrimson);
    const cx = panelRect.x + panelRect.w / 2;
    drawWingedMasqueradeEmblem(ctx, cx, panelRect.y + panelRect.h * 0.35, isVertical ? 0.95 : 1.05, maskLift * 0.4, timeSec);
    drawTextWithShadow(ctx, 'POV : UN PION "GRATUIT"', cx, panelRect.y + panelRect.h * 0.68, {
      font: `800 ${isVertical ? 32 : 34}px ${FONT_DISPLAY}`,
      color: BLIND_WAR_THEME.goldBright,
      maxWidth: panelRect.w - 60,
    });
    drawTextWithShadow(ctx, '…sauf que c’était une Reine masquée.', cx, panelRect.y + panelRect.h * 0.78, {
      font: `600 ${isVertical ? 22 : 24}px ${FONT_SANS}`,
      color: BLIND_WAR_THEME.textSoft,
      maxWidth: panelRect.w - 60,
    });
    return;
  }

  // Lines 02-sam & 03-leo: 9x9 board + Fog of Deception toggle
  const disguiseT = isMaskFlip ? easeInOutQuart(seg(lineT, 0.08, 0.42)) : 0;
  drawBoard9x9(ctx, boardRect, { showGridBadge: true });

  const lightPieces: ReadonlyArray<{ type: PieceType; col: number; row: number }> = [
    { type: 'rook', col: 0, row: 8 },
    { type: 'knight', col: 3, row: 6 },
    { type: 'queen', col: 3, row: 7 },
    { type: 'king', col: 4, row: 8 },
    { type: 'pawn', col: 4, row: 6 },
    { type: 'pawn', col: 6, row: 6 },
  ];
  const darkPieces: ReadonlyArray<{ type: PieceType; col: number; row: number }> = [
    { type: 'king', col: 4, row: 0 },
    { type: 'queen', col: 4, row: 4 },
    { type: 'elite', col: 2, row: 2 },
    { type: 'rook', col: 7, row: 1 },
    { type: 'knight', col: 6, row: 3 },
    { type: 'pawn', col: 1, row: 3 },
  ];

  for (const p of lightPieces) {
    const pos = boardSquareCenter(boardRect, p.col, p.row);
    drawChessPiece(ctx, pos.cx, pos.cy, pos.cellSize, p.type, 'light', { timeSec });
  }
  for (const p of darkPieces) {
    const pos = boardSquareCenter(boardRect, p.col, p.row);
    drawChessPiece(ctx, pos.cx, pos.cy, pos.cellSize, p.type, 'dark', {
      masked: disguiseT > 0.02,
      maskLift: 1 - disguiseT,
      glowColor: disguiseT > 0.5 ? BLIND_WAR_THEME.violetGlow : undefined,
      timeSec,
    });
  }

  drawPanelFrame(ctx, panelRect, disguiseT > 0.5 ? BLIND_WAR_THEME.violetGlow : BLIND_WAR_THEME.goldBright);
  const px = panelRect.x;
  const py = panelRect.y;
  const pw = panelRect.w;
  const ph = panelRect.h;

  drawTextWithShadow(
    ctx,
    disguiseT > 0.5 ? 'VUE DE SAM : TOUT EST MASQUÉ !' : 'ÉCHIQUIER 9 × 9',
    px + pw / 2,
    py + 58,
    {
      font: `800 ${isVertical ? 26 : 28}px ${FONT_MONO}`,
      color: disguiseT > 0.5 ? BLIND_WAR_THEME.cyanRune : BLIND_WAR_THEME.goldBright,
      maxWidth: pw - 56,
    },
  );

  const sampleTypes: readonly PieceType[] = ['queen', 'elite', 'knight'];
  const sampleNames = ['REINE', 'ÉLITE', 'CAVALIER'] as const;
  const colSpan = (pw - 100) / 3;
  const rowY = py + ph * 0.45;

  for (let i = 0; i < 3; i++) {
    const scx = px + 50 + colSpan * (i + 0.5);
    traceRoundedRect(ctx, scx - 84, rowY - 72, 168, 160, 16);
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    ctx.fill();
    ctx.strokeStyle = disguiseT > 0.5 ? BLIND_WAR_THEME.violetGlow : BLIND_WAR_THEME.goldRich;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    drawChessPiece(ctx, scx, rowY - 12, 82, sampleTypes[i]!, 'dark', {
      masked: disguiseT > 0.05,
      maskLift: 1 - disguiseT,
      timeSec,
    });
    drawTextWithShadow(ctx, disguiseT > 0.5 ? 'PION ?' : sampleNames[i]!, scx, rowY + 60, {
      font: `700 16px ${FONT_MONO}`,
      color: disguiseT > 0.5 ? BLIND_WAR_THEME.violetGlow : BLIND_WAR_THEME.goldBright,
    });
  }

  drawTextWithShadow(
    ctx,
    disguiseT > 0.5 ? 'Retiens la position de chaque pièce par cœur !' : 'Sam croit encore que c’est facile…',
    px + pw / 2,
    py + ph - 64,
    {
      font: `600 22px ${FONT_SANS}`,
      color: BLIND_WAR_THEME.textSoft,
      maxWidth: pw - 60,
    },
  );
}

function renderFakePawnTrapScene(
  ctx: RenderContext2D,
  layout: LayoutZones,
  beat: ActiveBeatState,
  timeSec: number,
): void {
  const { width, height, boardRect, panelRect, isVertical } = layout;
  const isTrapLine = beat.line.id === '05-leo';
  const t = beat.lineProgress;

  drawSplitDualityBackground(ctx, width, height, 0.22, timeSec, 0.72);

  const shake = isTrapLine ? computeScreenShake((1 - seg(t, 0, 0.5)) * 16, timeSec) : { dx: 0, dy: 0 };
  ctx.save();
  ctx.translate(shake.dx, shake.dy);

  if (isTrapLine) {
    drawAnimeSpeedLines(
      ctx,
      width,
      height,
      boardRect.x + boardRect.size / 2,
      boardRect.y + boardRect.size / 2,
      0.65,
      'rgba(168, 85, 247, 0.32)',
      timeSec,
    );
  }

  // Knight leaps from (3,6) toward E5 (4,4)
  const leapT = isTrapLine ? 1 : easeInOutQuart(seg(t, 0.15, 0.65));
  const knightCol = lerp(3, 4, leapT);
  const knightRow = lerp(6, 4.55, leapT) - Math.sin(leapT * Math.PI) * 0.6;
  const maskLift = isTrapLine ? easeOutCubic(seg(t, 0.05, 0.3)) : 0;

  const highlights: TileHighlight[] = [
    {
      col: 4,
      row: 4,
      color: isTrapLine ? BLIND_WAR_THEME.royalCrimson : BLIND_WAR_THEME.goldBright,
      alpha: isTrapLine ? 0.5 : 0.3,
    },
  ];
  drawBoard9x9(ctx, boardRect, { highlights });

  // Supporting pieces
  const kL = boardSquareCenter(boardRect, 4, 8);
  drawChessPiece(ctx, kL.cx, kL.cy, kL.cellSize, 'king', 'light', { timeSec });
  const kD = boardSquareCenter(boardRect, 4, 0);
  drawChessPiece(ctx, kD.cx, kD.cy, kD.cellSize, 'king', 'dark', { masked: true, timeSec });

  // Disguised Queen on E5 (4,4)
  const e5 = boardSquareCenter(boardRect, 4, 4);
  drawChessPiece(ctx, e5.cx, e5.cy, e5.cellSize, 'queen', 'dark', {
    masked: true,
    maskLift,
    scale: isTrapLine ? 1 + 0.35 * maskLift : 1,
    glowColor: isTrapLine ? BLIND_WAR_THEME.royalCrimson : BLIND_WAR_THEME.violetGlow,
    timeSec,
  });

  // Sam's Knight
  const kn = boardSquareCenter(boardRect, knightCol, knightRow);
  drawChessPiece(ctx, kn.cx, kn.cy, kn.cellSize, 'knight', 'light', {
    glowColor: BLIND_WAR_THEME.cyanRune,
    timeSec,
  });

  if (isTrapLine) {
    drawComicCallout(
      ctx,
      e5.cx,
      e5.cy - 92,
      'TRAQUENARD !',
      seg(t, 0.08, 0.28),
      BLIND_WAR_THEME.royalCrimson,
      -0.1,
    );
  }

  ctx.restore();

  // Tactical Gag Panel
  drawPanelFrame(ctx, panelRect, isTrapLine ? BLIND_WAR_THEME.royalCrimson : BLIND_WAR_THEME.cyanRune);
  const cx = panelRect.x + panelRect.w / 2;
  const py = panelRect.y;

  drawTextWithShadow(
    ctx,
    isTrapLine ? 'ANIME FREEZE-FRAME !' : 'L’INSTINCT DE SAM',
    cx,
    py + 56,
    {
      font: `800 26px ${FONT_MONO}`,
      color: isTrapLine ? BLIND_WAR_THEME.royalCrimson : BLIND_WAR_THEME.cyanRune,
    },
  );

  drawChessPiece(ctx, cx, py + panelRect.h * 0.44, isVertical ? 145 : 160, 'queen', 'dark', {
    masked: true,
    maskLift,
    glowColor: isTrapLine ? BLIND_WAR_THEME.royalCrimson : BLIND_WAR_THEME.violetGlow,
    timeSec,
  });

  drawTextWithShadow(
    ctx,
    isTrapLine ? 'C’ÉTAIT UNE REINE EN E5 !' : '« Un petit pion gratuit en E5 ! »',
    cx,
    py + panelRect.h * 0.78,
    {
      font: `800 ${isVertical ? 26 : 28}px ${FONT_DISPLAY}`,
      color: BLIND_WAR_THEME.textLight,
      maxWidth: panelRect.w - 60,
    },
  );
}

function renderStalkerPawnScene(
  ctx: RenderContext2D,
  layout: LayoutZones,
  beat: ActiveBeatState,
  timeSec: number,
): void {
  const { width, height, boardRect, panelRect, isVertical } = layout;
  const isRevealLine = beat.line.id === '07-leo';
  const t = beat.lineProgress;

  drawSplitDualityBackground(ctx, width, height, 0.24, timeSec, 0.76);

  // Pawn slides from (3,5) -> (3,4) adjacent to disguised Queen on D6 (3,3)
  const moveT = isRevealLine ? easeInOutQuart(seg(t, 0.05, 0.32)) : 0;
  const tetherT = isRevealLine ? seg(t, 0.32, 0.35) : 0;
  const maskLift = isRevealLine ? easeOutCubic(seg(t, 0.42, 0.28)) : 0;

  const highlights: TileHighlight[] = [];
  if (moveT > 0.85) {
    highlights.push({ col: 3, row: 3, color: BLIND_WAR_THEME.emeraldReveal, alpha: 0.45 });
    highlights.push({ col: 3, row: 4, color: BLIND_WAR_THEME.goldBright, alpha: 0.3 });
  }
  drawBoard9x9(ctx, boardRect, { highlights });

  const staticPieces: ReadonlyArray<{ type: PieceType; faction: PieceFaction; col: number; row: number; masked?: boolean }> = [
    { type: 'king', faction: 'light', col: 4, row: 8 },
    { type: 'king', faction: 'dark', col: 4, row: 0, masked: true },
    { type: 'rook', faction: 'dark', col: 7, row: 2, masked: true },
  ];
  for (const sp of staticPieces) {
    const p = boardSquareCenter(boardRect, sp.col, sp.row);
    drawChessPiece(ctx, p.cx, p.cy, p.cellSize, sp.type, sp.faction, { masked: sp.masked, timeSec });
  }

  // Target disguised Queen at (3,3)
  const d6 = boardSquareCenter(boardRect, 3, 3);
  drawChessPiece(ctx, d6.cx, d6.cy, d6.cellSize, 'queen', 'dark', {
    masked: true,
    maskLift,
    glowColor: maskLift > 0.3 ? BLIND_WAR_THEME.emeraldReveal : BLIND_WAR_THEME.violetGlow,
    timeSec,
  });

  // Stalker Pawn moving to (3,4)
  const pPos = boardSquareCenter(boardRect, 3, lerp(5, 4, moveT));
  drawChessPiece(ctx, pPos.cx, pPos.cy, pPos.cellSize, 'pawn', 'light', {
    glowColor: BLIND_WAR_THEME.goldBright,
    scale: 1.08,
    timeSec,
  });

  if (tetherT > 0.01) {
    drawStalkerPawnTether(ctx, boardRect, 3, 4, 3, 3, tetherT, timeSec);
  }
  if (maskLift > 0.5) {
    drawComicCallout(
      ctx,
      d6.cx + 12,
      d6.cy - 86,
      'DÉMASQUÉE !',
      seg(t, 0.52, 0.22),
      BLIND_WAR_THEME.emeraldReveal,
      0.06,
    );
  }

  // Panel explaining the Stalker Pawn ("pion pot-de-colle")
  drawPanelFrame(ctx, panelRect, BLIND_WAR_THEME.cyanRune);
  const px = panelRect.x;
  const py = panelRect.y;
  const pw = panelRect.w;
  const ph = panelRect.h;

  drawTextWithShadow(ctx, 'TECHNIQUE DU PION POT-DE-COLLE', px + pw / 2, py + 52, {
    font: `800 ${isVertical ? 24 : 26}px ${FONT_DISPLAY}`,
    color: BLIND_WAR_THEME.goldBright,
    maxWidth: pw - 56,
  });

  const diagY = py + ph * 0.45;
  drawChessPiece(ctx, px + pw * 0.25, diagY, 96, 'pawn', 'light', { timeSec });
  drawTextWithShadow(ctx, 'COLLÉ  →', px + pw * 0.5, diagY, {
    font: `800 22px ${FONT_MONO}`,
    color: BLIND_WAR_THEME.cyanRune,
  });
  drawChessPiece(ctx, px + pw * 0.75, diagY, 96, 'queen', 'dark', {
    masked: true,
    maskLift,
    timeSec,
  });

  drawTextWithShadow(
    ctx,
    'Révèle la vraie pièce TANT QUE le pion reste adjacent !',
    px + pw / 2,
    py + ph - 66,
    {
      font: `700 ${isVertical ? 21 : 22}px ${FONT_SANS}`,
      color: BLIND_WAR_THEME.emeraldReveal,
      maxWidth: pw - 64,
    },
  );
}

function renderCardAndBossScene(
  ctx: RenderContext2D,
  layout: LayoutZones,
  beat: ActiveBeatState,
  timeSec: number,
): void {
  const { width, height, boardRect, panelRect, isVertical } = layout;
  const lineId = beat.line.id;
  const t = beat.lineProgress;

  drawSplitDualityBackground(ctx, width, height, 0.2, timeSec, 0.68);

  const isCardLine = lineId === '08-leo';
  const isBonkLine = lineId === '09-sam';
  const isRoyalLine = lineId === '10-leo';

  const shakeAmt =
    isCardLine && t > 0.2 && t < 0.55
      ? 10
      : isBonkLine && t > 0.52 && t < 0.85
        ? 14
        : 0;
  const shake = computeScreenShake(shakeAmt, timeSec);

  ctx.save();
  ctx.translate(shake.dx, shake.dy);

  const swapT = isCardLine ? easeInOutQuart(seg(t, 0.22, 0.42)) : 1;
  const flipT = isCardLine ? easeOutCubic(seg(t, 0.05, 0.28)) : 1;
  const cooldownProgress = isCardLine ? 1 - seg(t, 0.35, 0.65) * 0.45 : 0.55;

  // Rook charges from (4,7) -> (4,3.5) and BOUNCES back to (4,5.8)
  let rookRow = 7;
  let impactT = 0;
  if (isBonkLine) {
    if (t < 0.55) {
      rookRow = lerp(7, 3.65, easeInOutQuart(seg(t, 0.1, 0.45)));
    } else {
      impactT = seg(t, 0.55, 0.42);
      rookRow = lerp(3.65, 5.8, easeOutBack(impactT));
    }
  } else if (isRoyalLine) {
    rookRow = 5.8;
  }

  drawBoard9x9(ctx, boardRect, {
    highlights: [{ col: 4, row: 3, color: BLIND_WAR_THEME.royalGold, alpha: 0.38 }],
  });

  // Power card swap allies
  const swapA = boardSquareCenter(boardRect, lerp(2, 6, swapT), 6);
  const swapB = boardSquareCenter(boardRect, lerp(6, 2, swapT), 6);
  drawChessPiece(ctx, swapA.cx, swapA.cy, swapA.cellSize, 'knight', 'light', { timeSec });
  drawChessPiece(ctx, swapB.cx, swapB.cy, swapB.cellSize, 'queen', 'light', {
    glowColor: BLIND_WAR_THEME.goldBright,
    timeSec,
  });

  // Charging / Bouncing Rook
  const rookPos = boardSquareCenter(boardRect, 4, rookRow);
  drawChessPiece(ctx, rookPos.cx, rookPos.cy, rookPos.cellSize, 'rook', 'light', {
    glowColor: isBonkLine ? BLIND_WAR_THEME.royalCrimson : undefined,
    timeSec,
  });

  // Crowned Royal-Only Elite at (4,3)
  const elitePos = boardSquareCenter(boardRect, 4, 3);
  drawChessPiece(ctx, elitePos.cx, elitePos.cy, elitePos.cellSize, 'elite', 'dark', {
    royalShield: true,
    glowColor: BLIND_WAR_THEME.royalGold,
    scale: 1.08,
    timeSec,
  });

  if (impactT > 0.01) {
    drawShieldBounceImpact(ctx, elitePos.cx, elitePos.cy + 14, impactT);
  }
  if (isCardLine && t > 0.2) {
    drawComicCallout(ctx, boardRect.x + boardRect.size / 2, boardRect.y + 115, 'NOPE !', seg(t, 0.2, 0.22), BLIND_WAR_THEME.cyanRune, -0.08);
  }
  if ((isBonkLine && t > 0.55) || isRoyalLine) {
    drawComicCallout(
      ctx,
      elitePos.cx,
      elitePos.cy - 88,
      'BONK !',
      isRoyalLine ? 1 : seg(t, 0.55, 0.2),
      BLIND_WAR_THEME.royalGold,
      0.08,
    );
  }

  ctx.restore();

  // Panel: Power Card + Royal Elite Shield
  drawPanelFrame(ctx, panelRect, BLIND_WAR_THEME.royalGold);
  const px = panelRect.x;
  const py = panelRect.y;
  const pw = panelRect.w;
  const ph = panelRect.h;

  drawPowerCard(ctx, {
    cx: px + pw * 0.28,
    cy: py + ph * 0.5,
    width: isVertical ? 245 : 235,
    height: isVertical ? 320 : 340,
    flipT,
    cooldownProgress,
    cooldownTurns: 3,
    title: 'ÉCHANGE MIRAGE',
    subtitle: 'Carte Uno Reverse !',
  });

  const rightCx = px + pw * 0.72;
  drawChessPiece(ctx, rightCx, py + ph * 0.3, 120, 'elite', 'dark', {
    royalShield: true,
    glowColor: BLIND_WAR_THEME.royalGold,
    timeSec,
  });
  drawTextWithShadow(ctx, 'MUR ROYAL', rightCx, py + ph * 0.52, {
    font: `800 24px ${FONT_DISPLAY}`,
    color: BLIND_WAR_THEME.royalGold,
  });

  traceRoundedRect(ctx, rightCx - 165, py + ph * 0.61, 330, 56, 14);
  ctx.fillStyle = 'rgba(52, 211, 153, 0.16)';
  ctx.fill();
  ctx.strokeStyle = BLIND_WAR_THEME.emeraldReveal;
  ctx.lineWidth = 2;
  ctx.stroke();
  drawTextWithShadow(ctx, '✓  ROI OU REINE SEULS', rightCx, py + ph * 0.61 + 29, {
    font: `800 16px ${FONT_MONO}`,
    color: BLIND_WAR_THEME.emeraldReveal,
  });

  traceRoundedRect(ctx, rightCx - 165, py + ph * 0.76, 330, 52, 14);
  ctx.fillStyle = 'rgba(244, 63, 94, 0.14)';
  ctx.fill();
  ctx.strokeStyle = BLIND_WAR_THEME.royalCrimson;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  drawTextWithShadow(ctx, '✕  TOUR / PION = BONK !', rightCx, py + ph * 0.76 + 27, {
    font: `800 15px ${FONT_MONO}`,
    color: BLIND_WAR_THEME.royalCrimson,
  });
}

function renderOutroScene(
  ctx: RenderContext2D,
  layout: LayoutZones,
  beat: ActiveBeatState,
  timeSec: number,
): void {
  const { width, height, isVertical } = layout;
  const t = beat.sceneProgress;

  drawSplitDualityBackground(ctx, width, height, 0.5, timeSec, 0.96);

  const emblemScale = (isVertical ? 1.1 : 1.35) * easeOutBack(seg(t, 0, 0.25));
  drawWingedMasqueradeEmblem(
    ctx,
    isVertical ? width / 2 : width * 0.3,
    isVertical ? height * 0.22 : height * 0.44,
    Math.max(0.01, emblemScale),
    0.1,
    timeSec,
  );

  const cx = isVertical ? width / 2 : width * 0.68;
  const topY = isVertical ? height * 0.38 : 185;
  const cardW = isVertical ? 820 : 740;

  traceRoundedRect(ctx, cx - cardW / 2, topY - 46, cardW, 114, 22);
  ctx.fillStyle = 'rgba(10, 8, 22, 0.88)';
  ctx.fill();
  ctx.strokeStyle = BLIND_WAR_THEME.goldBright;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  drawTextWithShadow(ctx, 'MHLGAMES PRÉSENTE', cx, topY - 16, {
    font: `700 16px ${FONT_MONO}`,
    color: BLIND_WAR_THEME.goldBright,
  });
  drawTextWithShadow(ctx, 'BLIND WAR', cx, topY + 30, {
    font: `900 ${isVertical ? 60 : 58}px ${FONT_DISPLAY}`,
    color: BLIND_WAR_THEME.textLight,
    shadowColor: 'rgba(124, 58, 237, 0.85)',
    shadowBlur: 22,
  });

  // 5-rule punchy recap pill grid
  const recap = [
    '9×9  ·  PIÈCES MASQUÉES  ·  PION POT-DE-COLLE',
    'CARTES POUVOIRS & RECHARGE  ·  ÉLITE (ROI / REINE)',
  ] as const;

  for (let i = 0; i < recap.length; i++) {
    const ry = topY + 92 + i * 64;
    traceRoundedRect(ctx, cx - cardW / 2, ry, cardW, 50, 14);
    ctx.fillStyle = 'rgba(10, 8, 22, 0.86)';
    ctx.fill();
    ctx.strokeStyle = i === 0 ? BLIND_WAR_THEME.cyanRune : BLIND_WAR_THEME.violetGlow;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    drawTextWithShadow(ctx, recap[i]!, cx, ry + 26, {
      font: `700 ${isVertical ? 18 : 17}px ${FONT_MONO}`,
      color: BLIND_WAR_THEME.textLight,
      maxWidth: cardW - 36,
    });
  }

  // Viral Like/Share CTA banner
  const ctaY = topY + 245;
  const pulse = 1 + 0.03 * Math.sin(timeSec * 6);
  ctx.save();
  ctx.translate(cx, ctaY + 34);
  ctx.scale(pulse, pulse);
  traceRoundedRect(ctx, -cardW / 2, -34, cardW, 68, 34);
  const grad = ctx.createLinearGradient(-cardW / 2, 0, cardW / 2, 0);
  grad.addColorStop(0, BLIND_WAR_THEME.goldRich);
  grad.addColorStop(0.5, BLIND_WAR_THEME.nebulaViolet);
  grad.addColorStop(1, BLIND_WAR_THEME.cyanRune);
  ctx.fillStyle = grad;
  ctx.fill();
  drawTextWithShadow(ctx, '♥ LIKE & TAG TON POTE QUI RAGE AUX ÉCHECS !', 0, 2, {
    font: `800 ${isVertical ? 20 : 19}px ${FONT_MONO}`,
    color: '#FFFFFF',
    maxWidth: cardW - 36,
  });
  ctx.restore();
}

/**
 * Pure deterministic frame renderer for the BLIND WAR viral comedy explainer.
 * Supports 16:9 (1920x1080) and 9:16 (1080x1920) cleanly.
 */
export function renderFrame(
  ctx: RenderContext2D,
  frameIndex: number,
  timeline: ResolvedTimeline,
  aspectRatio: AspectMode,
  options: RenderOptions = {},
): void {
  const layout = computeLayout(aspectRatio);
  const clampedFrame = clamp(frameIndex, 0, Math.max(0.0001, timeline.totalFrames - 1e-6));
  const beat = getBeatAtFrame(clampedFrame, timeline);
  const timeSec = clampedFrame / timeline.fps;

  ctx.save();
  ctx.clearRect(0, 0, layout.width, layout.height);

  switch (beat.scene.id) {
    case 'cold-open':
      renderColdOpenScene(ctx, layout, beat, timeSec);
      break;
    case 'fake-pawn-trap':
      renderFakePawnTrapScene(ctx, layout, beat, timeSec);
      break;
    case 'stalker-pawn':
      renderStalkerPawnScene(ctx, layout, beat, timeSec);
      break;
    case 'card-and-boss':
      renderCardAndBossScene(ctx, layout, beat, timeSec);
      break;
    case 'outro':
      renderOutroScene(ctx, layout, beat, timeSec);
      break;
  }

  // Top scene headline banner (except during full-screen outro)
  if (beat.scene.id !== 'outro') {
    drawTopBanner(ctx, layout, beat.scene.label, beat.scene.headline);
  }

  // Reactive Léo & Sam character avatars driven by live RMS speech envelope
  const leoSpeaking = beat.line.speaker === 'leo';
  const samSpeaking = beat.line.speaker === 'sam';
  drawCharacterAvatar(ctx, {
    cx: layout.leoAvatar.cx,
    cy: layout.leoAvatar.cy,
    radius: layout.leoAvatar.r,
    speaker: 'leo',
    emotion: beat.leoEmotion,
    mouthOpen: leoSpeaking ? beat.amplitude : 0,
    isSpeaking: leoSpeaking,
    timeSec,
  });
  drawCharacterAvatar(ctx, {
    cx: layout.samAvatar.cx,
    cy: layout.samAvatar.cy,
    radius: layout.samAvatar.r,
    speaker: 'sam',
    emotion: beat.samEmotion,
    mouthOpen: samSpeaking ? beat.amplitude : 0,
    isSpeaking: samSpeaking,
    timeSec,
  });

  // Dynamic speaker-color-coded pop-in subtitles
  const activeCue = getActiveSubtitleCue(timeline, timeSec);
  drawSubtitleOverlay(
    ctx,
    layout.width,
    layout.height,
    activeCue,
    timeSec,
    layout.isVertical,
    options.showSubtitles ?? true,
  );

  // Bottom deterministic scene progress HUD
  drawChapterProgressBar(
    ctx,
    layout.width,
    layout.height,
    timeline.scenes,
    clampedFrame,
    timeline.totalFrames,
    layout.isVertical,
  );

  ctx.restore();
}
