import { computeCameraTransform } from './camera';
import { drawFoldingPrivacyScreen, drawHumanPresenter } from './presenters';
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
  ActiveTurnState,
  ResolvedTimeline,
  getTurnAtFrame,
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
  readonly alexPos: { cx: number; cy: number; scale: number };
  readonly maximePos: { cx: number; cy: number; scale: number };
}

function computeLayout(aspectRatio: AspectMode): LayoutZones {
  const { width, height } = getDimensions(aspectRatio);
  const isVertical = aspectRatio === '9:16';

  if (!isVertical) {
    return {
      width,
      height,
      isVertical: false,
      headerY: 54,
      boardRect: { x: 615, y: 158, size: 690 },
      alexPos: { cx: 345, cy: 495, scale: 1.35 },
      maximePos: { cx: 1575, cy: 495, scale: 1.35 },
    };
  }

  return {
    width,
    height,
    isVertical: true,
    headerY: 80,
    boardRect: { x: 145, y: 455, size: 790 },
    alexPos: { cx: 240, cy: 295, scale: 1.05 },
    maximePos: { cx: 840, cy: 295, scale: 1.05 },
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
  cameraLabel: string,
): void {
  const { width, isVertical, headerY } = layout;
  const barW = isVertical ? width - 72 : 820;
  const barH = isVertical ? 100 : 84;

  ctx.save();
  traceRoundedRect(ctx, width / 2 - barW / 2, headerY - 34, barW, barH, 16);
  ctx.fillStyle = TABLETOP_THEME.obsidianPill;
  ctx.fill();
  ctx.strokeStyle = 'rgba(207, 160, 73, 0.5)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  drawTextWithShadow(ctx, `${label}  ·  CAM: ${cameraLabel}`, width / 2, headerY - 11, {
    font: `700 12px ${FONT_MONO}`,
    color: TABLETOP_THEME.goldBright,
    maxWidth: barW - 36,
  });
  drawTextWithShadow(ctx, headline, width / 2, headerY + 23, {
    font: `700 ${isVertical ? 28 : 30}px ${FONT_DISPLAY}`,
    color: TABLETOP_THEME.textLight,
    maxWidth: barW - 44,
  });
  ctx.restore();
}

function renderBoardAction(
  ctx: RenderContext2D,
  layout: LayoutZones,
  active: ActiveTurnState,
): void {
  const { boardRect } = layout;
  const t = active.localProgress;
  const actionKind = active.turn.boardActions[0]?.kind ?? 'setup';

  if (actionKind === 'setup') {
    const highlights: TileHighlight[] = [];
    for (let c = 0; c < 9; c++) {
      highlights.push({ col: c, row: 7, color: TABLETOP_THEME.goldBright, alpha: 0.16 });
      highlights.push({ col: c, row: 8, color: TABLETOP_THEME.goldBright, alpha: 0.16 });
      highlights.push({ col: c, row: 0, color: TABLETOP_THEME.scanCyan, alpha: 0.16 });
      highlights.push({ col: c, row: 1, color: TABLETOP_THEME.scanCyan, alpha: 0.16 });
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

    nearArmy.forEach((p, i) => {
      const a = easeOutCubic(seg(t, i * 0.05, 0.18));
      const pos = boardSquareCenter(boardRect, p.col, p.row);
      drawPhysicalPiece(ctx, pos.cx, pos.cy, pos.cellSize, p, { lift: (1 - a) * 0.7, alpha: a });
    });
    farArmy.forEach((p, i) => {
      const a = easeOutCubic(seg(t, 0.25 + i * 0.05, 0.18));
      const pos = boardSquareCenter(boardRect, p.col, p.row);
      drawPhysicalPiece(ctx, pos.cx, pos.cy, pos.cellSize, p, { lift: (1 - a) * 0.7, alpha: a });
    });

    // Folding privacy screens lifted as setup completes
    const screenOpen = 1 - seg(t, 0.72, 0.24);
    drawFoldingPrivacyScreen(ctx, boardRect.x + boardRect.size / 2, boardRect.y + boardRect.size * 0.68, boardRect.size * 0.78, screenOpen);
    drawFoldingPrivacyScreen(ctx, boardRect.x + boardRect.size / 2, boardRect.y + boardRect.size * 0.32, boardRect.size * 0.78, screenOpen);
    return;
  }

  if (actionKind === 'ots-flip') {
    const flipToFar = t > 0.55;
    drawTabletopBoard9x9(ctx, boardRect);

    const nearPieces: readonly TabletopPiece[] = [
      { id: 'n1', col: 2, row: 7, owner: 'near', role: 'Révélateur', isMasked: flipToFar },
      { id: 'n2', col: 4, row: 7, owner: 'near', role: 'Builder', isMasked: flipToFar },
      { id: 'n3', col: 6, row: 7, owner: 'near', role: 'Gardien', isMasked: flipToFar },
    ];
    const farPieces: readonly TabletopPiece[] = [
      { id: 'f1', col: 2, row: 1, owner: 'far', role: 'Phantom', isMasked: !flipToFar },
      { id: 'f2', col: 4, row: 1, owner: 'far', role: 'Bombardier', isMasked: !flipToFar },
      { id: 'f3', col: 6, row: 1, owner: 'far', role: 'Provocateur', isMasked: !flipToFar },
    ];

    for (const p of [...nearPieces, ...farPieces]) {
      const pos = boardSquareCenter(boardRect, p.col, p.row);
      drawPhysicalPiece(ctx, pos.cx, pos.cy, pos.cellSize, p);
    }

    drawAnnouncementBadge(
      ctx,
      boardRect.x + boardRect.size / 2,
      boardRect.y + boardRect.size / 2,
      flipToFar ? 'VUE D’ALEX : PIÈCES DE MAXIME MASQUÉES' : 'VUE DE MAXIME : PIÈCES D’ALEX MASQUÉES',
      flipToFar ? TABLETOP_THEME.goldBright : TABLETOP_THEME.scanCyan,
      seg(t, 0.1, 0.2),
    );
    return;
  }

  if (actionKind === 'announce') {
    const moveT = easeInOutCubic(seg(t, 0.1, 0.3));
    drawTabletopBoard9x9(ctx, boardRect, [{ col: 5, row: 2, color: TABLETOP_THEME.goldBright, alpha: 0.3 }]);

    const pos = boardSquareCenter(boardRect, 4, lerp(7, 5, moveT));
    drawPhysicalPiece(
      ctx,
      pos.cx,
      pos.cy,
      pos.cellSize,
      { id: 'mv', col: 4, row: 5, owner: 'near', role: 'Builder', isMasked: false },
      { lift: Math.sin(moveT * Math.PI) },
    );

    const farPos = boardSquareCenter(boardRect, 5, 2);
    drawPhysicalPiece(ctx, farPos.cx, farPos.cy, farPos.cellSize, {
      id: 'f1',
      col: 5,
      row: 2,
      owner: 'far',
      role: 'Bombardier',
      isMasked: true,
    });

    if (moveT > 0.02 && moveT < 0.98) {
      drawPlayerHand(ctx, pos.cx, pos.cy + 14, 'near', 0.9, Math.sin(moveT * Math.PI));
    }
    drawAnnouncementBadge(
      ctx,
      farPos.cx,
      farPos.cy - 64,
      '« Capacité annoncée — Masque fermé ! »',
      TABLETOP_THEME.goldBright,
      seg(t, 0.42, 0.22),
    );
    return;
  }

  if (actionKind === 'revelateur') {
    drawTabletopBoard9x9(ctx, boardRect);
    drawRevealScan3x3(ctx, boardRect, 4, 4, easeOutCubic(seg(t, 0.08, 0.28)));

    const revPos = boardSquareCenter(boardRect, 4, 4);
    drawPhysicalPiece(ctx, revPos.cx, revPos.cy, revPos.cellSize, {
      id: 'rev',
      col: 4,
      row: 4,
      owner: 'near',
      role: 'Révélateur',
      isMasked: false,
    });

    const revealT = easeInOutCubic(seg(t, 0.38, 0.32));
    const targetPos = boardSquareCenter(boardRect, 4, 3);
    drawPhysicalPiece(
      ctx,
      targetPos.cx,
      targetPos.cy,
      targetPos.cellSize,
      { id: 'tgt', col: 4, row: 3, owner: 'far', role: 'Bombardier', isMasked: true },
      { revealT },
    );

    const hT = seg(t, 0.32, 0.44);
    if (hT > 0.02 && hT < 0.98) {
      const r = Math.sin(hT * Math.PI);
      drawPlayerHand(ctx, targetPos.cx, lerp(boardRect.y + boardRect.size + 120, targetPos.cy + 14, r), 'near', 0.85, r);
    }
    return;
  }

  if (actionKind === 'builder-phantom') {
    drawTabletopBoard9x9(ctx, boardRect);
    const wallT = seg(t, 0.08, 0.2);
    const phaseT = easeInOutCubic(seg(t, 0.44, 0.36));

    const wPos = boardSquareCenter(boardRect, 3, 4);
    drawPhysicalWallToken(ctx, wPos.cx, wPos.cy, wPos.cellSize, wallT);

    const bPos = boardSquareCenter(boardRect, 2, 5);
    drawPhysicalPiece(ctx, bPos.cx, bPos.cy, bPos.cellSize, {
      id: 'bld',
      col: 2,
      row: 5,
      owner: 'near',
      role: 'Builder',
      isMasked: false,
    });

    const phPos = boardSquareCenter(boardRect, 3, lerp(2, 5, phaseT));
    drawPhysicalPiece(
      ctx,
      phPos.cx,
      phPos.cy,
      phPos.cellSize,
      { id: 'pht', col: 3, row: 5, owner: 'far', role: 'Phantom', isMasked: false },
      { lift: Math.sin(phaseT * Math.PI) * 0.6, alpha: phaseT > 0.3 && phaseT < 0.7 ? 0.55 : 1 },
    );
    if (phaseT > 0.02 && phaseT < 0.98) {
      drawPlayerHand(ctx, phPos.cx, phPos.cy - 14, 'far', 0.85, Math.sin(phaseT * Math.PI));
    }
    return;
  }

  if (actionKind === 'bombardier') {
    drawTabletopBoard9x9(ctx, boardRect);
    const bPos = boardSquareCenter(boardRect, 6, 6);
    drawPhysicalPiece(ctx, bPos.cx, bPos.cy, bPos.cellSize, {
      id: 'bmb',
      col: 6,
      row: 6,
      owner: 'near',
      role: 'Bombardier',
      isMasked: false,
    });
    drawBombardierXBlast(ctx, boardRect, 6, 3, seg(t, 0.25, 0.55));
    return;
  }

  if (actionKind === 'gardien-bodybuilder') {
    drawTabletopBoard9x9(ctx, boardRect);
    const shieldT = seg(t, 0.08, 0.25);
    const throwT = easeInOutCubic(seg(t, 0.42, 0.42));

    const wPos = boardSquareCenter(boardRect, 4, 4);
    drawPhysicalWallToken(ctx, wPos.cx, wPos.cy, wPos.cellSize, 1);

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

    if (throwT > 0.02) {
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
    return;
  }

  if (actionKind === 'provocateur') {
    drawTabletopBoard9x9(ctx, boardRect);
    const revT = easeOutCubic(seg(t, 0.18, 0.35));
    drawProvocateurTether(ctx, boardRect, 6, 1, 6, 4, seg(t, 0.3, 0.45));

    const atkPos = boardSquareCenter(boardRect, 6, 1);
    drawPhysicalPiece(ctx, atkPos.cx, atkPos.cy, atkPos.cellSize, {
      id: 'atk',
      col: 6,
      row: 1,
      owner: 'far',
      role: 'Bombardier',
      isMasked: true,
    });
    const prvPos = boardSquareCenter(boardRect, 6, 4);
    drawPhysicalPiece(
      ctx,
      prvPos.cx,
      prvPos.cy,
      prvPos.cellSize,
      { id: 'prv', col: 6, row: 4, owner: 'far', role: 'Provocateur', isMasked: true },
      { revealT: revT },
    );
    return;
  }

  // Victory sequence
  drawTabletopBoard9x9(ctx, boardRect);
  const shatterT = seg(t, 0.08, 0.25);
  const capT = easeInOutCubic(seg(t, 0.28, 0.28));
  const targetPos = boardSquareCenter(boardRect, 4, 2);
  if (capT < 0.92) {
    drawPhysicalPiece(
      ctx,
      targetPos.cx,
      targetPos.cy,
      targetPos.cellSize,
      { id: 'last', col: 4, row: 2, owner: 'far', role: 'Bombardier', isMasked: false, hasShield: true },
      { shieldShatterT: shatterT, alpha: 1 - seg(capT, 0.65, 0.3) },
    );
  }
  const capPos = boardSquareCenter(boardRect, 4, lerp(5, 2, capT));
  drawPhysicalPiece(
    ctx,
    capPos.cx,
    capPos.cy,
    capPos.cellSize,
    { id: 'win', col: 4, row: 2, owner: 'near', role: 'Phantom', isMasked: false },
    { lift: Math.sin(capT * Math.PI) },
  );

  const outroFade = easeOutCubic(seg(t, 0.56, 0.25));
  if (outroFade > 0.01) {
    ctx.save();
    ctx.globalAlpha = outroFade;
    const cardW = layout.isVertical ? 820 : 740;
    const cardH = 186;
    const cx = layout.width / 2;
    const cy = layout.height * 0.5;
    traceRoundedRect(ctx, cx - cardW / 2, cy - cardH / 2, cardW, cardH, 20);
    ctx.fillStyle = 'rgba(14, 11, 10, 0.93)';
    ctx.fill();
    ctx.strokeStyle = TABLETOP_THEME.boardBrass;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    drawTitleStamp(ctx, cx, cy - 12, 'BLIND WAR', 'PAR MHLGAMES  ·  PLATEAU 9×9');
    drawTextWithShadow(ctx, '« Connais-tu vraiment l’armée qui te fait face ? »', cx, cy + 56, {
      font: `600 19px ${FONT_DISPLAY}`,
      color: TABLETOP_THEME.textLight,
      maxWidth: cardW - 48,
    });
    ctx.restore();
  }
}

/**
 * Pure deterministic frame renderer for the BLIND WAR two-player live tabletop promo.
 * Combines multi-camera cinematography, Alex & Maxime lip-synced presenters, 9x9 board,
 * and speaker-tagged subtitles cleanly in both 16:9 and 9:16.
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
  const active = getTurnAtFrame(clampedFrame, timeline);
  const timeSec = clampedFrame / timeline.fps;

  const isBlastImpact =
    active.turn.sfxCue === 'x-blast' &&
    active.localProgress > 0.34 &&
    active.localProgress < 0.54;
  const cam = computeCameraTransform(
    layout.width,
    layout.height,
    layout.boardRect,
    active.turn.camera,
    active.localFrame,
    timeSec,
    isBlastImpact ? 8 : 0,
  );

  ctx.save();
  ctx.clearRect(0, 0, layout.width, layout.height);

  // Camera-transformed tabletop + 9x9 board world
  ctx.save();
  ctx.translate(cam.offsetX, cam.offsetY);
  ctx.scale(cam.scale, cam.scale);
  drawTabletopEnvironment(ctx, layout.width, layout.height, layout.isVertical, timeSec);
  renderBoardAction(ctx, layout, active);
  ctx.restore();

  // Two on-screen presenters (Alex & Maxime) speaking & reacting face-to-face
  const alexSpeaking = active.turn.speaker === 'alex';
  const maximeSpeaking = active.turn.speaker === 'maxime';
  const isMacro = active.turn.camera.mode === 'macro-board';
  const presenterScaleMod = isMacro ? 0.85 : 1.0;

  drawHumanPresenter(ctx, {
    cx: layout.alexPos.cx,
    cy: layout.alexPos.cy,
    scale: layout.alexPos.scale * presenterScaleMod,
    presenter: 'alex',
    expression: active.alexExpression,
    mouthOpen: active.alexMouth,
    isSpeaking: alexSpeaking,
    lookAt: active.turn.camera.mode === 'two-shot' ? 'camera' : 'board',
    timeSec,
  });

  drawHumanPresenter(ctx, {
    cx: layout.maximePos.cx,
    cy: layout.maximePos.cy,
    scale: layout.maximePos.scale * presenterScaleMod,
    presenter: 'maxime',
    expression: active.maximeExpression,
    mouthOpen: active.maximeMouth,
    isSpeaking: maximeSpeaking,
    lookAt: active.turn.camera.mode === 'two-shot' ? 'camera' : 'board',
    timeSec,
  });

  // Top scene & camera HUD banner
  drawTopBanner(
    ctx,
    layout,
    active.turn.label,
    active.turn.headline,
    active.turn.camera.mode.toUpperCase(),
  );

  // Speaker-tagged French subtitles
  const activeCue = getActiveSubtitleCue(timeline, timeSec);
  drawSubtitleOverlay(
    ctx,
    layout.width,
    layout.height,
    activeCue,
    layout.isVertical,
    options.showSubtitles ?? true,
  );

  // Bottom turn progress HUD
  drawSequenceProgressBar(
    ctx,
    layout.width,
    layout.height,
    timeline.turns,
    clampedFrame,
    timeline.totalFrames,
    layout.isVertical,
  );

  ctx.restore();
}
