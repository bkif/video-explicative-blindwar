import { computeCameraTransform } from './camera';
import { drawHumanPresenter } from './presenters';
import {
  BoardRect,
  TabletopPiece,
  boardSquareCenter,
  clamp,
  drawAnnouncementBadge,
  drawBombardierXBlast,
  drawPhysicalPiece,
  drawPhysicalWallToken,
  drawPlayerHand,
  drawProvocateurTether,
  drawRevealScan3x3,
  drawTabletopBoard9x9,
  drawThrowArc,
  drawTitleStamp,
  easeInOutCubic,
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
  FONT_DISPLAY,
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
      boardRect: { x: 580, y: 115, size: 760 },
      alexPos: { cx: 315, cy: 500, scale: 1.42 },
      maximePos: { cx: 1605, cy: 500, scale: 1.42 },
    };
  }

  return {
    width,
    height,
    isVertical: true,
    boardRect: { x: 115, y: 440, size: 850 },
    alexPos: { cx: 245, cy: 255, scale: 1.12 },
    maximePos: { cx: 835, cy: 255, scale: 1.12 },
  };
}

function seg(t: number, start: number, span: number): number {
  return clamp((t - start) / Math.max(0.0001, span), 0, 1);
}

function renderActionBoard(
  ctx: RenderContext2D,
  layout: LayoutZones,
  active: ActiveBeatState,
): void {
  const { boardRect } = layout;
  const t = active.localProgress;
  const kind = active.beat.boardActions[0]?.kind ?? 'cold-hook';

  if (kind === 'cold-hook') {
    const slamT = easeInOutCubic(seg(t, 0.05, 0.35));
    const flipView = t > 0.55;
    drawTabletopBoard9x9(ctx, boardRect);

    const nearArmy: readonly TabletopPiece[] = [
      { id: 'n1', col: 1, row: 8, owner: 'near', role: 'Builder', isMasked: flipView },
      { id: 'n2', col: 3, row: 8, owner: 'near', role: 'Gardien', isMasked: flipView },
      { id: 'n3', col: 5, row: 8, owner: 'near', role: 'Bombardier', isMasked: flipView },
      { id: 'n4', col: 7, row: 8, owner: 'near', role: 'Bodybuilder', isMasked: flipView },
      { id: 'n5', col: 2, row: 7, owner: 'near', role: 'Révélateur', isMasked: flipView },
      { id: 'n6', col: 6, row: 7, owner: 'near', role: 'Provocateur', isMasked: flipView },
    ];
    const farArmy: readonly TabletopPiece[] = [
      { id: 'f1', col: 1, row: 0, owner: 'far', role: 'Builder', isMasked: !flipView },
      { id: 'f2', col: 3, row: 0, owner: 'far', role: 'Bombardier', isMasked: !flipView },
      { id: 'f3', col: 5, row: 0, owner: 'far', role: 'Gardien', isMasked: !flipView },
      { id: 'f4', col: 7, row: 0, owner: 'far', role: 'Dummy', isMasked: !flipView },
      { id: 'f5', col: 2, row: 1, owner: 'far', role: 'Phantom', isMasked: !flipView },
      { id: 'f6', col: 4, row: 1, owner: 'far', role: 'Révélateur', isMasked: !flipView },
      { id: 'f7', col: 6, row: 1, owner: 'far', role: 'Provocateur', isMasked: !flipView },
    ];

    for (const p of [...nearArmy, ...farArmy]) {
      const pos = boardSquareCenter(boardRect, p.col, p.row);
      drawPhysicalPiece(ctx, pos.cx, pos.cy, pos.cellSize, p);
    }

    // Alex slams a piece forward onto (4,5)
    const mvPos = boardSquareCenter(boardRect, 4, lerp(7, 5, slamT));
    drawPhysicalPiece(
      ctx,
      mvPos.cx,
      mvPos.cy,
      mvPos.cellSize,
      { id: 'slam', col: 4, row: 5, owner: 'near', role: 'Phantom', isMasked: flipView },
      { lift: Math.sin(slamT * Math.PI) },
    );
    if (slamT > 0.02 && slamT < 0.96) {
      drawPlayerHand(ctx, mvPos.cx, mvPos.cy + 14, 'near', 0.9, Math.sin(slamT * Math.PI));
    }
    return;
  }

  if (kind === 'bluff-announce') {
    drawTabletopBoard9x9(ctx, boardRect, [{ col: 5, row: 2, color: TABLETOP_THEME.goldBright, alpha: 0.34 }]);
    const farPos = boardSquareCenter(boardRect, 5, 2);
    drawPhysicalPiece(ctx, farPos.cx, farPos.cy, farPos.cellSize, {
      id: 'f1',
      col: 5,
      row: 2,
      owner: 'far',
      role: 'Bombardier',
      isMasked: true,
    });
    const nearPos = boardSquareCenter(boardRect, 4, 5);
    drawPhysicalPiece(ctx, nearPos.cx, nearPos.cy, nearPos.cellSize, {
      id: 'n1',
      col: 4,
      row: 5,
      owner: 'near',
      role: 'Révélateur',
      isMasked: false,
    });

    const reach = Math.sin(clamp(t, 0, 1) * Math.PI);
    drawPlayerHand(ctx, farPos.cx, lerp(boardRect.y - 110, farPos.cy - 20, reach), 'far', 0.2, reach);
    drawAnnouncementBadge(
      ctx,
      farPos.cx,
      farPos.cy - 68,
      '« Capacité annoncée — Masque fermé ! »',
      TABLETOP_THEME.goldBright,
      seg(t, 0.2, 0.25),
    );
    return;
  }

  if (kind === 'combo-1') {
    // Rapid 3-part combo: 0..0.33 Révélateur 3x3 -> 0.33..0.66 Builder wall + Phantom -> 0.66..1.0 Bombardier X-blast
    drawTabletopBoard9x9(ctx, boardRect);

    if (t < 0.34) {
      const subT = seg(t, 0, 0.34);
      drawRevealScan3x3(ctx, boardRect, 4, 4, easeOutCubic(subT));
      const revPos = boardSquareCenter(boardRect, 4, 4);
      drawPhysicalPiece(ctx, revPos.cx, revPos.cy, revPos.cellSize, {
        id: 'rev',
        col: 4,
        row: 4,
        owner: 'near',
        role: 'Révélateur',
        isMasked: false,
      });
      const tgtPos = boardSquareCenter(boardRect, 4, 3);
      drawPhysicalPiece(
        ctx,
        tgtPos.cx,
        tgtPos.cy,
        tgtPos.cellSize,
        { id: 'tgt', col: 4, row: 3, owner: 'far', role: 'Bombardier', isMasked: true },
        { revealT: easeInOutCubic(seg(subT, 0.35, 0.55)) },
      );
    } else if (t < 0.67) {
      const subT = seg(t, 0.34, 0.33);
      const wPos = boardSquareCenter(boardRect, 3, 4);
      drawPhysicalWallToken(ctx, wPos.cx, wPos.cy, wPos.cellSize, seg(subT, 0, 0.3));
      const phPos = boardSquareCenter(boardRect, 3, lerp(2, 5, easeInOutCubic(seg(subT, 0.3, 0.65))));
      drawPhysicalPiece(
        ctx,
        phPos.cx,
        phPos.cy,
        phPos.cellSize,
        { id: 'pht', col: 3, row: 5, owner: 'far', role: 'Phantom', isMasked: false },
        { lift: 0.6, alpha: 0.65 },
      );
    } else {
      const subT = seg(t, 0.67, 0.33);
      const bPos = boardSquareCenter(boardRect, 6, 6);
      drawPhysicalPiece(ctx, bPos.cx, bPos.cy, bPos.cellSize, {
        id: 'bmb',
        col: 6,
        row: 6,
        owner: 'near',
        role: 'Bombardier',
        isMasked: false,
      });
      drawBombardierXBlast(ctx, boardRect, 6, 3, subT);
    }
    return;
  }

  if (kind === 'combo-2') {
    // Rapid 3-part combo: 0..0.34 Bodybuilder throw -> 0.34..0.67 Gardien shield shatter -> 0.67..1.0 Provocateur redirect
    drawTabletopBoard9x9(ctx, boardRect);

    if (t < 0.34) {
      const subT = seg(t, 0, 0.34);
      const wPos = boardSquareCenter(boardRect, 4, 4);
      drawPhysicalWallToken(ctx, wPos.cx, wPos.cy, wPos.cellSize, 1);
      drawThrowArc(ctx, boardRect, 4, 6, 4, 3, subT);
      const thrown = boardSquareCenter(boardRect, 4, lerp(6, 3, easeInOutCubic(subT)));
      drawPhysicalPiece(
        ctx,
        thrown.cx,
        thrown.cy,
        thrown.cellSize,
        { id: 'th', col: 4, row: 3, owner: 'near', role: 'Dummy', isMasked: true },
        { lift: Math.sin(subT * Math.PI) * 1.15 },
      );
    } else if (t < 0.67) {
      const subT = seg(t, 0.34, 0.33);
      const allyPos = boardSquareCenter(boardRect, 3, 5);
      drawPhysicalPiece(
        ctx,
        allyPos.cx,
        allyPos.cy,
        allyPos.cellSize,
        { id: 'ally', col: 3, row: 5, owner: 'near', role: 'Gardien', isMasked: false, hasShield: true },
        { shieldShatterT: seg(subT, 0.25, 0.7) },
      );
    } else {
      const subT = seg(t, 0.67, 0.33);
      drawProvocateurTether(ctx, boardRect, 6, 1, 6, 4, subT);
      const prvPos = boardSquareCenter(boardRect, 6, 4);
      drawPhysicalPiece(
        ctx,
        prvPos.cx,
        prvPos.cy,
        prvPos.cellSize,
        { id: 'prv', col: 6, row: 4, owner: 'far', role: 'Provocateur', isMasked: true },
        { revealT: easeOutCubic(subT) },
      );
    }
    return;
  }

  // Final Capture & Title Slam
  drawTabletopBoard9x9(ctx, boardRect);
  const capT = easeInOutCubic(seg(t, 0.05, 0.38));
  const targetPos = boardSquareCenter(boardRect, 4, 2);
  if (capT < 0.88) {
    drawPhysicalPiece(
      ctx,
      targetPos.cx,
      targetPos.cy,
      targetPos.cellSize,
      { id: 'last', col: 4, row: 2, owner: 'far', role: 'Bombardier', isMasked: false },
      { alpha: 1 - seg(capT, 0.55, 0.33) },
    );
  }
  const winPos = boardSquareCenter(boardRect, 4, lerp(5, 2, capT));
  drawPhysicalPiece(
    ctx,
    winPos.cx,
    winPos.cy,
    winPos.cellSize,
    { id: 'win', col: 4, row: 2, owner: 'near', role: 'Phantom', isMasked: false },
    { lift: Math.sin(capT * Math.PI) },
  );
  if (capT > 0.02 && capT < 0.95) {
    drawPlayerHand(ctx, winPos.cx, winPos.cy + 14, 'near', 0.9, Math.sin(capT * Math.PI));
  }

  const titleT = easeOutCubic(seg(t, 0.45, 0.22));
  if (titleT > 0.01) {
    ctx.save();
    ctx.globalAlpha = titleT;
    const cardW = layout.isVertical ? 820 : 760;
    const cardH = 192;
    const cx = layout.width / 2;
    const cy = layout.height * 0.48;
    traceRoundedRect(ctx, cx - cardW / 2, cy - cardH / 2, cardW, cardH, 20);
    ctx.fillStyle = 'rgba(12, 9, 8, 0.94)';
    ctx.fill();
    ctx.strokeStyle = TABLETOP_THEME.boardBrass;
    ctx.lineWidth = 2.6;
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
 * Pure deterministic full-bleed cinema frame renderer for the <=20s BLIND WAR promo.
 * Strictly ZERO bottom chapter bar or timeline UI clutter.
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
  const active = getBeatAtFrame(clampedFrame, timeline);
  const timeSec = clampedFrame / timeline.fps;

  const extraShake =
    active.beat.sfxCue === 'combo-1' && active.localProgress > 0.67 && active.localProgress < 0.85
      ? 10
      : 0;
  const cam = computeCameraTransform(
    layout.width,
    layout.height,
    layout.boardRect,
    active.beat.camera,
    active.localFrame,
    timeSec,
    extraShake,
  );

  ctx.save();
  ctx.clearRect(0, 0, layout.width, layout.height);

  // Full-bleed camera-transformed tabletop world
  ctx.save();
  ctx.translate(cam.offsetX, cam.offsetY);
  ctx.scale(cam.scale, cam.scale);
  drawTabletopEnvironment(ctx, layout.width, layout.height, layout.isVertical, timeSec);
  renderActionBoard(ctx, layout, active);
  ctx.restore();

  // Two realistic face-to-face presenters (Alex & Maxime) with lip-sync
  const alexSpeaking = active.beat.speaker === 'alex';
  const maximeSpeaking = active.beat.speaker === 'maxime';
  const scaleMod = active.beat.camera.mode === 'macro-board' ? 0.84 : 1.0;

  drawHumanPresenter(ctx, {
    cx: layout.alexPos.cx,
    cy: layout.alexPos.cy,
    scale: layout.alexPos.scale * scaleMod,
    presenter: 'alex',
    expression: active.alexExpression,
    mouthOpen: active.alexMouth,
    isSpeaking: alexSpeaking,
    lookAt: active.beat.camera.mode === 'two-shot' ? 'camera' : 'board',
    timeSec,
  });

  drawHumanPresenter(ctx, {
    cx: layout.maximePos.cx,
    cy: layout.maximePos.cy,
    scale: layout.maximePos.scale * scaleMod,
    presenter: 'maxime',
    expression: active.maximeExpression,
    mouthOpen: active.maximeMouth,
    isSpeaking: maximeSpeaking,
    lookAt: active.beat.camera.mode === 'two-shot' ? 'camera' : 'board',
    timeSec,
  });

  // Clean high-contrast French subtitles ONLY (NO bottom chapter bar, NO top HUD clutter)
  const activeCue = getActiveSubtitleCue(timeline, timeSec);
  drawSubtitleOverlay(
    ctx,
    layout.width,
    layout.height,
    activeCue,
    layout.isVertical,
    options.showSubtitles ?? true,
  );

  ctx.restore();
}
