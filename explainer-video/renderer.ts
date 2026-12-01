import {
  BoardRect,
  TabletopPiece,
  TileHighlight,
  boardSquareCenter,
  clamp,
  drawAnnouncementBadge,
  drawBombardierXBlast,
  drawPhysicalPiece,
  drawPhysicalWallToken,
  drawPlayerHand,
  drawProvocateurTether,
  drawRevealScan3x3,
  drawSequenceProgressBar,
  drawTabletopBoard9x9,
  drawThrowArc,
  drawTitleStamp,
  easeInOutCubic,
  easeOutCubic,
  lerp,
} from './primitives';
import {
  ActiveSequenceState,
  ResolvedTimeline,
  getSequenceAtFrame,
} from './storyboard';
import { drawSubtitleOverlay, getActiveSubtitleCue } from './subtitles';
import {
  AspectMode,
  FONT_DISPLAY,
  FONT_MONO,
  RenderContext2D,
  TABLETOP_THEME,
  drawTabletopEnvironment,
  drawTextWithShadow,
  getDimensions,
  traceRoundedRect,
} from './theme';

export interface RenderOptions {
  readonly showSubtitles?: boolean;
}

interface LayoutZones {
  readonly width: number;
  readonly height: number;
  readonly isVertical: boolean;
  readonly boardRect: BoardRect;
  readonly headerY: number;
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
      boardRect: { x: 600, y: 150, size: 720 },
    };
  }

  return {
    width,
    height,
    isVertical: true,
    headerY: 84,
    boardRect: { x: 115, y: 310, size: 850 },
  };
}

function seg(t: number, start: number, span: number): number {
  return clamp((t - start) / Math.max(0.0001, span), 0, 1);
}

function drawTopHeader(
  ctx: RenderContext2D,
  layout: LayoutZones,
  label: string,
  headline: string,
): void {
  const { width, isVertical, headerY } = layout;
  const barW = isVertical ? width - 72 : 760;
  const barH = isVertical ? 104 : 88;

  ctx.save();
  traceRoundedRect(ctx, width / 2 - barW / 2, headerY - 36, barW, barH, 18);
  ctx.fillStyle = TABLETOP_THEME.obsidianPill;
  ctx.fill();
  ctx.strokeStyle = 'rgba(207, 160, 73, 0.5)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  drawTextWithShadow(ctx, `${label}  ·  BLIND WAR BY MHLGAMES`, width / 2, headerY - 12, {
    font: `700 12px ${FONT_MONO}`,
    color: TABLETOP_THEME.goldBright,
    maxWidth: barW - 36,
  });
  drawTextWithShadow(ctx, headline, width / 2, headerY + 24, {
    font: `700 ${isVertical ? 31 : 32}px ${FONT_DISPLAY}`,
    color: TABLETOP_THEME.textLight,
    maxWidth: barW - 44,
  });
  ctx.restore();
}

function renderSetupSequence(
  ctx: RenderContext2D,
  layout: LayoutZones,
  t: number,
): void {
  const { boardRect } = layout;
  const highlights: TileHighlight[] = [];
  // Highlight first two rows for both players
  for (let c = 0; c < 9; c++) {
    highlights.push({ col: c, row: 7, color: TABLETOP_THEME.goldBright, alpha: 0.16 });
    highlights.push({ col: c, row: 8, color: TABLETOP_THEME.goldBright, alpha: 0.16 });
    highlights.push({ col: c, row: 0, color: TABLETOP_THEME.boardBrass, alpha: 0.16 });
    highlights.push({ col: c, row: 1, color: TABLETOP_THEME.boardBrass, alpha: 0.16 });
  }
  drawTabletopBoard9x9(ctx, boardRect, highlights);

  const nearArmy: readonly TabletopPiece[] = [
    { id: 'n1', col: 1, row: 8, owner: 'near', role: 'Builder', isMasked: false },
    { id: 'n2', col: 3, row: 8, owner: 'near', role: 'Gardien', isMasked: false },
    { id: 'n3', col: 5, row: 8, owner: 'near', role: 'Bombardier', isMasked: false },
    { id: 'n4', col: 7, row: 8, owner: 'near', role: 'Bodybuilder', isMasked: false },
    { id: 'n5', col: 2, row: 7, owner: 'near', role: 'Révélateur', isMasked: false },
    { id: 'n6', col: 4, row: 7, owner: 'near', role: 'Phantom', isMasked: false },
    { id: 'n7', col: 6, row: 7, owner: 'near', role: 'Provocateur', isMasked: false },
    { id: 'n8', col: 8, row: 7, owner: 'near', role: 'Dummy', isMasked: false },
  ];

  const farArmy: readonly TabletopPiece[] = [
    { id: 'f1', col: 1, row: 0, owner: 'far', role: 'Builder', isMasked: true },
    { id: 'f2', col: 3, row: 0, owner: 'far', role: 'Bombardier', isMasked: true },
    { id: 'f3', col: 5, row: 0, owner: 'far', role: 'Gardien', isMasked: true },
    { id: 'f4', col: 7, row: 0, owner: 'far', role: 'Dummy', isMasked: true },
    { id: 'f5', col: 2, row: 1, owner: 'far', role: 'Phantom', isMasked: true },
    { id: 'f6', col: 4, row: 1, owner: 'far', role: 'Révélateur', isMasked: true },
    { id: 'f7', col: 6, row: 1, owner: 'far', role: 'Provocateur', isMasked: true },
    { id: 'f8', col: 8, row: 1, owner: 'far', role: 'Dummy', isMasked: true },
  ];

  nearArmy.forEach((piece, idx) => {
    const appear = easeOutCubic(seg(t, idx * 0.05, 0.16));
    if (appear <= 0.01) return;
    const pos = boardSquareCenter(boardRect, piece.col, piece.row);
    drawPhysicalPiece(ctx, pos.cx, pos.cy, pos.cellSize, piece, {
      lift: (1 - appear) * 0.85,
      alpha: appear,
    });
  });

  farArmy.forEach((piece, idx) => {
    const appear = easeOutCubic(seg(t, 0.28 + idx * 0.05, 0.16));
    if (appear <= 0.01) return;
    const pos = boardSquareCenter(boardRect, piece.col, piece.row);
    drawPhysicalPiece(ctx, pos.cx, pos.cy, pos.cellSize, piece, {
      lift: (1 - appear) * 0.85,
      alpha: appear,
    });
  });

  // Near player hand placing Révélateur on C2 (col 2, row 7)
  const nearHandT = seg(t, 0.12, 0.34);
  if (nearHandT > 0.01 && nearHandT < 0.99) {
    const p = boardSquareCenter(boardRect, 2, 7);
    const enter = Math.sin(nearHandT * Math.PI);
    drawPlayerHand(ctx, p.cx, lerp(boardRect.y + boardRect.size + 140, p.cy + 16, enter), 'near', enter, enter);
  }

  // Far player hand placing masked piece on G8 (col 6, row 1)
  const farHandT = seg(t, 0.48, 0.34);
  if (farHandT > 0.01 && farHandT < 0.99) {
    const p = boardSquareCenter(boardRect, 6, 1);
    const enter = Math.sin(farHandT * Math.PI);
    drawPlayerHand(ctx, p.cx, lerp(boardRect.y - 140, p.cy - 16, enter), 'far', enter, enter);
  }
}

function renderHiddenSequence(
  ctx: RenderContext2D,
  layout: LayoutZones,
  t: number,
): void {
  const { boardRect } = layout;
  const moveT = easeInOutCubic(seg(t, 0.1, 0.28));
  const announceT = seg(t, 0.45, 0.38);

  const highlights: TileHighlight[] = [];
  if (announceT > 0.05) {
    highlights.push({ col: 5, row: 2, color: TABLETOP_THEME.goldBright, alpha: 0.32 });
  }
  drawTabletopBoard9x9(ctx, boardRect, highlights);

  const staticPieces: readonly TabletopPiece[] = [
    { id: 'n1', col: 2, row: 6, owner: 'near', role: 'Révélateur', isMasked: false },
    { id: 'n2', col: 6, row: 6, owner: 'near', role: 'Gardien', isMasked: false },
    { id: 'f1', col: 3, row: 2, owner: 'far', role: 'Phantom', isMasked: true },
    { id: 'f2', col: 5, row: 2, owner: 'far', role: 'Bombardier', isMasked: true },
    { id: 'f3', col: 7, row: 2, owner: 'far', role: 'Dummy', isMasked: true },
  ];

  for (const p of staticPieces) {
    const pos = boardSquareCenter(boardRect, p.col, p.row);
    drawPhysicalPiece(ctx, pos.cx, pos.cy, pos.cellSize, p);
  }

  // Moving near piece from (4,7) -> (4,5) with lift shadow
  const curRow = lerp(7, 5, moveT);
  const lift = Math.sin(moveT * Math.PI);
  const mvPos = boardSquareCenter(boardRect, 4, curRow);
  drawPhysicalPiece(
    ctx,
    mvPos.cx,
    mvPos.cy,
    mvPos.cellSize,
    { id: 'mv', col: 4, row: 5, owner: 'near', role: 'Builder', isMasked: false },
    { lift },
  );

  if (moveT > 0.01 && moveT < 0.99) {
    drawPlayerHand(ctx, mvPos.cx, mvPos.cy + 12, 'near', 0.9, Math.sin(moveT * Math.PI));
  }

  // Opponent announces ability aloud while physical mask stays CLOSED
  if (announceT > 0.02) {
    const farPos = boardSquareCenter(boardRect, 5, 2);
    const reach = Math.sin(clamp(announceT, 0, 1) * Math.PI);
    drawPlayerHand(ctx, farPos.cx, lerp(boardRect.y - 120, farPos.cy - 22, reach), 'far', 0.2, reach);
    drawAnnouncementBadge(
      ctx,
      farPos.cx,
      farPos.cy - 68,
      '« Capacité annoncée — Masque fermé ! »',
      TABLETOP_THEME.goldBright,
      seg(t, 0.5, 0.2),
    );
  }
}

function renderRevelateurSequence(
  ctx: RenderContext2D,
  layout: LayoutZones,
  t: number,
): void {
  const { boardRect } = layout;
  drawTabletopBoard9x9(ctx, boardRect);

  const scanT = easeOutCubic(seg(t, 0.1, 0.28));
  const revealT = easeInOutCubic(seg(t, 0.42, 0.3));

  // Révélateur at (4,4) scanning 3x3 around itself
  drawRevealScan3x3(ctx, boardRect, 4, 4, scanT);

  const pieces: readonly TabletopPiece[] = [
    { id: 'rev', col: 4, row: 4, owner: 'near', role: 'Révélateur', isMasked: false },
    { id: 'n2', col: 2, row: 6, owner: 'near', role: 'Gardien', isMasked: false },
    { id: 'f1', col: 3, row: 3, owner: 'far', role: 'Dummy', isMasked: true },
    { id: 'f2', col: 5, row: 3, owner: 'far', role: 'Builder', isMasked: true },
  ];
  for (const p of pieces) {
    const pos = boardSquareCenter(boardRect, p.col, p.row);
    drawPhysicalPiece(ctx, pos.cx, pos.cy, pos.cellSize, p);
  }

  // One single enemy piece inside 3x3 (col 4, row 3) has its physical mask lifted for 2 turns
  const targetPos = boardSquareCenter(boardRect, 4, 3);
  drawPhysicalPiece(
    ctx,
    targetPos.cx,
    targetPos.cy,
    targetPos.cellSize,
    { id: 'target', col: 4, row: 3, owner: 'far', role: 'Bombardier', isMasked: true },
    { revealT },
  );

  // Near player hand reaches in to lift the mask
  const handT = seg(t, 0.34, 0.42);
  if (handT > 0.01 && handT < 0.99) {
    const reach = Math.sin(handT * Math.PI);
    drawPlayerHand(
      ctx,
      targetPos.cx,
      lerp(boardRect.y + boardRect.size + 140, targetPos.cy + 14, reach),
      'near',
      0.85,
      reach,
    );
  }

  if (revealT > 0.5) {
    drawAnnouncementBadge(
      ctx,
      targetPos.cx,
      targetPos.cy - 68,
      'Bombardier révélé (2 tours)',
      TABLETOP_THEME.scanCyan,
      seg(t, 0.55, 0.2),
    );
  }
}

function renderBuilderBombardierSequence(
  ctx: RenderContext2D,
  layout: LayoutZones,
  t: number,
): void {
  const { boardRect } = layout;
  drawTabletopBoard9x9(ctx, boardRect);

  const wallDropT = seg(t, 0.06, 0.16);
  const phantomMoveT = easeInOutCubic(seg(t, 0.28, 0.24));
  const blastT = seg(t, 0.6, 0.34);

  // Builder places physical wall token at (3,4)
  const wallPos = boardSquareCenter(boardRect, 3, 4);
  if (wallDropT > 0.01) {
    drawPhysicalWallToken(ctx, wallPos.cx, wallPos.cy, wallPos.cellSize, wallDropT);
  }

  // Static Builder & Bombardier
  const bldPos = boardSquareCenter(boardRect, 2, 5);
  drawPhysicalPiece(ctx, bldPos.cx, bldPos.cy, bldPos.cellSize, {
    id: 'bld',
    col: 2,
    row: 5,
    owner: 'near',
    role: 'Builder',
    isMasked: false,
  });

  const bmbPos = boardSquareCenter(boardRect, 6, 6);
  drawPhysicalPiece(ctx, bmbPos.cx, bmbPos.cy, bmbPos.cellSize, {
    id: 'bmb',
    col: 6,
    row: 6,
    owner: 'near',
    role: 'Bombardier',
    isMasked: false,
  });

  // Phantom phases straight through the wall from (3,2) -> (3,5)
  const phRow = lerp(2, 5, phantomMoveT);
  const phPos = boardSquareCenter(boardRect, 3, phRow);
  const phasingAlpha = phantomMoveT > 0.3 && phantomMoveT < 0.7 ? 0.55 : 1;
  drawPhysicalPiece(
    ctx,
    phPos.cx,
    phPos.cy,
    phPos.cellSize,
    { id: 'pht', col: 3, row: 5, owner: 'far', role: 'Phantom', isMasked: false },
    { lift: Math.sin(phantomMoveT * Math.PI) * 0.65, alpha: phasingAlpha },
  );

  // Bombardier X-shape blast centered on (6,3) — center + 4 diagonals, orthogonal untouched
  if (blastT > 0.01) {
    drawBombardierXBlast(ctx, boardRect, 6, 3, blastT);
    drawAnnouncementBadge(
      ctx,
      boardSquareCenter(boardRect, 6, 3).cx,
      boardSquareCenter(boardRect, 6, 3).cy - 92,
      'Bombardier : impact en croix (X)',
      TABLETOP_THEME.blastAmber,
      seg(t, 0.64, 0.16),
    );
  }

  // Hands for wall placement & Phantom phasing
  const wallHandT = seg(t, 0.04, 0.22);
  if (wallHandT > 0.01 && wallHandT < 0.99) {
    const r = Math.sin(wallHandT * Math.PI);
    drawPlayerHand(ctx, wallPos.cx, lerp(boardRect.y + boardRect.size + 130, wallPos.cy + 14, r), 'near', 0.9, r);
  }
  if (phantomMoveT > 0.02 && phantomMoveT < 0.98) {
    drawPlayerHand(ctx, phPos.cx, phPos.cy - 14, 'far', 0.85, Math.sin(phantomMoveT * Math.PI));
  }
}

function renderGardienProvocateurSequence(
  ctx: RenderContext2D,
  layout: LayoutZones,
  t: number,
): void {
  const { boardRect } = layout;
  drawTabletopBoard9x9(ctx, boardRect);

  const shieldT = seg(t, 0.08, 0.2);
  const throwT = easeInOutCubic(seg(t, 0.34, 0.26));
  const provokeT = seg(t, 0.66, 0.28);

  // Wall at (4,4) that Bodybuilder throws an allied piece over
  const wPos = boardSquareCenter(boardRect, 4, 4);
  drawPhysicalWallToken(ctx, wPos.cx, wPos.cy, wPos.cellSize, 1);

  // Gardien at (1,6) placing shield ring on ally at (2,6)
  const gPos = boardSquareCenter(boardRect, 1, 6);
  drawPhysicalPiece(ctx, gPos.cx, gPos.cy, gPos.cellSize, {
    id: 'grd',
    col: 1,
    row: 6,
    owner: 'near',
    role: 'Gardien',
    isMasked: false,
  });

  const allyPos = boardSquareCenter(boardRect, 2, 6);
  drawPhysicalPiece(ctx, allyPos.cx, allyPos.cy, allyPos.cellSize, {
    id: 'ally',
    col: 2,
    row: 6,
    owner: 'near',
    role: 'Révélateur',
    isMasked: false,
    hasShield: shieldT > 0.4,
  });

  // Bodybuilder at (4,7) throwing a still-masked ally from (4,6) over wall (4,4) to empty (4,3)
  const bdyPos = boardSquareCenter(boardRect, 4, 7);
  drawPhysicalPiece(ctx, bdyPos.cx, bdyPos.cy, bdyPos.cellSize, {
    id: 'bdy',
    col: 4,
    row: 7,
    owner: 'near',
    role: 'Bodybuilder',
    isMasked: false,
  });

  if (throwT > 0.01) {
    drawThrowArc(ctx, boardRect, 4, 6, 4, 3, throwT);
  }
  const thrownPos = boardSquareCenter(boardRect, 4, lerp(6, 3, throwT));
  drawPhysicalPiece(
    ctx,
    thrownPos.cx,
    thrownPos.cy,
    thrownPos.cellSize,
    { id: 'thrown', col: 4, row: 3, owner: 'near', role: 'Dummy', isMasked: true },
    { lift: Math.sin(throwT * Math.PI) * 1.1 },
  );

  // Provocateur at (6,4) permanently removes its mask to redirect enemy attack from (6,1)
  const prvPos = boardSquareCenter(boardRect, 6, 4);
  if (provokeT > 0.01) {
    drawProvocateurTether(ctx, boardRect, 6, 1, 6, 4, provokeT);
  }
  const enemyPos = boardSquareCenter(boardRect, 6, 1);
  drawPhysicalPiece(ctx, enemyPos.cx, enemyPos.cy, enemyPos.cellSize, {
    id: 'atk',
    col: 6,
    row: 1,
    owner: 'far',
    role: 'Bombardier',
    isMasked: true,
  });
  drawPhysicalPiece(
    ctx,
    prvPos.cx,
    prvPos.cy,
    prvPos.cellSize,
    { id: 'prv', col: 6, row: 4, owner: 'far', role: 'Provocateur', isMasked: true },
    { revealT: easeOutCubic(provokeT) },
  );

  if (provokeT > 0.45) {
    drawAnnouncementBadge(
      ctx,
      prvPos.cx,
      prvPos.cy + 66,
      'Provocateur : masque retiré · attaque détournée',
      TABLETOP_THEME.provokeViolet,
      seg(t, 0.72, 0.16),
    );
  }

  // Hand sliding shield token onto ally
  if (shieldT > 0.02 && shieldT < 0.98) {
    const r = Math.sin(shieldT * Math.PI);
    drawPlayerHand(ctx, allyPos.cx, lerp(boardRect.y + boardRect.size + 130, allyPos.cy + 14, r), 'near', 0.85, r);
  }
}

function renderVictorySequence(
  ctx: RenderContext2D,
  layout: LayoutZones,
  t: number,
): void {
  const { width, height, boardRect } = layout;
  drawTabletopBoard9x9(ctx, boardRect);

  const shatterT = seg(t, 0.08, 0.24);
  const captureT = easeInOutCubic(seg(t, 0.26, 0.26));
  const outroFade = easeOutCubic(seg(t, 0.58, 0.24));

  // Final enemy piece at (4,2) — shield shatters, then captured off the 9x9 board
  const targetPos = boardSquareCenter(boardRect, 4, 2);
  if (captureT < 0.92) {
    drawPhysicalPiece(
      ctx,
      targetPos.cx,
      targetPos.cy,
      targetPos.cellSize,
      { id: 'last', col: 4, row: 2, owner: 'far', role: 'Bombardier', isMasked: false, hasShield: true },
      { shieldShatterT: shatterT, alpha: 1 - seg(captureT, 0.65, 0.3) },
    );
  }

  // Near player piece capturing from (4,5) -> (4,2)
  const capPos = boardSquareCenter(boardRect, 4, lerp(5, 2, captureT));
  drawPhysicalPiece(
    ctx,
    capPos.cx,
    capPos.cy,
    capPos.cellSize,
    { id: 'win', col: 4, row: 2, owner: 'near', role: 'Phantom', isMasked: false },
    { lift: Math.sin(captureT * Math.PI) },
  );

  if (captureT > 0.02 && captureT < 0.98) {
    drawPlayerHand(ctx, capPos.cx, capPos.cy + 14, 'near', 0.9, Math.sin(captureT * Math.PI));
  }

  // Closing vignette & BLIND WAR — MHLGames brand card
  if (outroFade > 0.01) {
    ctx.save();
    ctx.globalAlpha = outroFade;
    const cardW = layout.isVertical ? 820 : 760;
    const cardH = 190;
    const cx = width / 2;
    const cy = height * 0.48;
    traceRoundedRect(ctx, cx - cardW / 2, cy - cardH / 2, cardW, cardH, 22);
    ctx.fillStyle = 'rgba(14, 11, 10, 0.93)';
    ctx.fill();
    ctx.strokeStyle = TABLETOP_THEME.boardBrass;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    drawTitleStamp(ctx, cx, cy - 12, 'BLIND WAR', 'PAR MHLGAMES  ·  PLATEAU 9×9');
    drawTextWithShadow(ctx, '« Connais-tu vraiment l’armée qui te fait face ? »', cx, cy + 56, {
      font: `600 20px ${FONT_DISPLAY}`,
      color: TABLETOP_THEME.textLight,
      maxWidth: cardW - 48,
    });
    ctx.restore();
  }
}

/**
 * Pure deterministic frame renderer for the BLIND WAR real-life tabletop promo video.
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
  const active: ActiveSequenceState = getSequenceAtFrame(clampedFrame, timeline);
  const timeSec = clampedFrame / timeline.fps;

  ctx.save();
  ctx.clearRect(0, 0, layout.width, layout.height);

  // Real-life walnut tabletop environment + overhead lamp + props
  drawTabletopEnvironment(ctx, layout.width, layout.height, layout.isVertical, timeSec);

  switch (active.sequence.id) {
    case '01-setup':
      renderSetupSequence(ctx, layout, active.localProgress);
      break;
    case '02-hidden':
      renderHiddenSequence(ctx, layout, active.localProgress);
      break;
    case '03-revelateur':
      renderRevelateurSequence(ctx, layout, active.localProgress);
      break;
    case '04-builder-bombardier':
      renderBuilderBombardierSequence(ctx, layout, active.localProgress);
      break;
    case '05-gardien-provocateur':
      renderGardienProvocateurSequence(ctx, layout, active.localProgress);
      break;
    case '06-victory':
      renderVictorySequence(ctx, layout, active.localProgress);
      break;
  }

  // Clean top sequence header
  drawTopHeader(ctx, layout, active.sequence.label, active.sequence.headline);

  // Synchronized high-contrast French subtitles
  const activeCue = getActiveSubtitleCue(timeline, timeSec);
  drawSubtitleOverlay(
    ctx,
    layout.width,
    layout.height,
    activeCue,
    layout.isVertical,
    options.showSubtitles ?? true,
  );

  // Bottom sequence progress bar
  drawSequenceProgressBar(
    ctx,
    layout.width,
    layout.height,
    timeline.sequences,
    clampedFrame,
    timeline.totalFrames,
    layout.isVertical,
  );

  ctx.restore();
}
