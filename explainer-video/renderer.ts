import { computeCameraTransform } from './camera';
import {
  drawCartoonPlayerBadge,
  drawCartoonRoomBackground,
  drawCartoonSpeechBubble,
  drawCartoonWoodenTable,
  drawComicBurst,
  drawConnectedCartoonArm,
  drawGesturingArm,
  drawSeatedCartoonPlayer,
} from './cartoon-scene';
import {
  BoardRect,
  TabletopPiece,
  boardSquareCenter,
  clamp,
  drawAnnouncementBadge,
  drawBombardierXBlast,
  drawPhysicalPiece,
  drawPhysicalTrapToken,
  drawPhysicalWallToken,
  drawPieceStatusTokens,
  drawProvocateurTether,
  drawRevealScan3x3,
  drawShurikenThrow,
  drawSniperSightline,
  drawTabletopBoard9x9,
  drawThrowArc,
  drawTitleStamp,
  drawUltimateCaptureTrack,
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
  FONT_MONO,
  RenderContext2D,
  TABLETOP_THEME,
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
  readonly tableTopY: number;
  readonly boardRect: BoardRect;
  readonly alexSeat: { x: number; y: number; scale: number; shoulderX: number; shoulderY: number };
  readonly maximeSeat: { x: number; y: number; scale: number; shoulderX: number; shoulderY: number };
}

function computeLayout(aspectRatio: AspectMode): LayoutZones {
  const { width, height } = getDimensions(aspectRatio);
  const isVertical = aspectRatio === '9:16';

  if (!isVertical) {
    return {
      width,
      height,
      isVertical: false,
      tableTopY: 430,
      boardRect: { x: 640, y: 260, size: 640 },
      alexSeat: { x: 290, y: 420, scale: 1.38, shoulderX: 350, shoulderY: 500 },
      maximeSeat: { x: 1630, y: 420, scale: 1.38, shoulderX: 1570, shoulderY: 500 },
    };
  }

  return {
    width,
    height,
    isVertical: true,
    tableTopY: 640,
    boardRect: { x: 140, y: 660, size: 800 },
    alexSeat: { x: 250, y: 470, scale: 1.15, shoulderX: 300, shoulderY: 540 },
    maximeSeat: { x: 830, y: 470, scale: 1.15, shoulderX: 780, shoulderY: 540 },
  };
}

function seg(t: number, start: number, span: number): number {
  return clamp((t - start) / Math.max(0.0001, span), 0, 1);
}

function drawPieces(
  ctx: RenderContext2D,
  boardRect: BoardRect,
  pieces: readonly TabletopPiece[],
): void {
  for (const p of pieces) {
    const pos = boardSquareCenter(boardRect, p.col, p.row);
    drawPhysicalPiece(ctx, pos.cx, pos.cy, pos.cellSize, p);
    if (p.isStunned || p.isSabotaged) {
      drawPieceStatusTokens(ctx, pos.cx, pos.cy, pos.cellSize, {
        isStunned: p.isStunned,
        isSabotaged: p.isSabotaged,
      });
    }
  }
}

function renderActionBoard(
  ctx: RenderContext2D,
  layout: LayoutZones,
  active: ActiveBeatState,
): void {
  const { boardRect } = layout;
  const t = active.localProgress;
  const kind = active.beat.boardActions[0]?.kind ?? 'setup-9x9';

  // 01 · PRÉPARATION & ARMÉE SECRÈTE (9x9, 2 premières lignes, jusqu'à 16 pions)
  if (kind === 'setup-9x9') {
    const zoneHighlights = [
      ...Array.from({ length: 9 }, (_, c) => ({ col: c, row: 7, color: '#D8B36A', alpha: 0.14 })),
      ...Array.from({ length: 9 }, (_, c) => ({ col: c, row: 8, color: '#D8B36A', alpha: 0.14 })),
      ...Array.from({ length: 9 }, (_, c) => ({ col: c, row: 0, color: '#78A6D6', alpha: 0.14 })),
      ...Array.from({ length: 9 }, (_, c) => ({ col: c, row: 1, color: '#78A6D6', alpha: 0.14 })),
    ];
    drawTabletopBoard9x9(ctx, boardRect, zoneHighlights);

    const nearArmy: readonly TabletopPiece[] = [
      { id: 'n1', col: 0, row: 8, owner: 'near', role: 'Builder', isMasked: false },
      { id: 'n2', col: 1, row: 8, owner: 'near', role: 'Gardien', isMasked: false },
      { id: 'n3', col: 2, row: 8, owner: 'near', role: 'Sniper', isMasked: false },
      { id: 'n4', col: 3, row: 8, owner: 'near', role: 'Résurrecteur', isMasked: false },
      { id: 'n5', col: 5, row: 8, owner: 'near', role: 'Bombardier', isMasked: false },
      { id: 'n6', col: 6, row: 8, owner: 'near', role: 'Bodybuilder', isMasked: false },
      { id: 'n7', col: 7, row: 8, owner: 'near', role: 'Provocateur', isMasked: false },
      { id: 'n8', col: 8, row: 8, owner: 'near', role: 'Flash', isMasked: false },
      { id: 'n9', col: 1, row: 7, owner: 'near', role: 'Dummy', isMasked: false },
      { id: 'n10', col: 3, row: 7, owner: 'near', role: 'Révélateur', isMasked: false },
      { id: 'n11', col: 5, row: 7, owner: 'near', role: 'Dummy', isMasked: false },
      { id: 'n12', col: 7, row: 7, owner: 'near', role: 'Escanor', isMasked: false },
    ];
    const farArmy: readonly TabletopPiece[] = [
      { id: 'f1', col: 0, row: 0, owner: 'far', role: 'Builder', isMasked: true },
      { id: 'f2', col: 2, row: 0, owner: 'far', role: 'Bombardier', isMasked: true },
      { id: 'f3', col: 4, row: 0, owner: 'far', role: 'Assassin', isMasked: true },
      { id: 'f4', col: 6, row: 0, owner: 'far', role: 'Saboteur', isMasked: true },
      { id: 'f5', col: 8, row: 0, owner: 'far', role: 'Illusionniste', isMasked: true },
      { id: 'f6', col: 1, row: 1, owner: 'far', role: 'Dummy', isMasked: true },
      { id: 'f7', col: 3, row: 1, owner: 'far', role: 'Phantom', isMasked: true },
      { id: 'f8', col: 5, row: 1, owner: 'far', role: 'Révélateur', isMasked: true },
      { id: 'f9', col: 7, row: 1, owner: 'far', role: 'Piégeur', isMasked: true },
    ];

    const visibleNearCount = Math.floor(lerp(4, nearArmy.length + 1, seg(t, 0.05, 0.55)));
    drawPieces(ctx, boardRect, nearArmy.slice(0, visibleNearCount));
    drawPieces(ctx, boardRect, farArmy);

    // Alex physically places his last piece on row 7
    const placeT = easeInOutCubic(seg(t, 0.52, 0.32));
    const placePos = boardSquareCenter(boardRect, 4, lerp(8.8, 7, placeT));
    drawPhysicalPiece(
      ctx,
      placePos.cx,
      placePos.cy,
      placePos.cellSize,
      { id: 'n13', col: 4, row: 7, owner: 'near', role: 'Dummy', isMasked: false },
      { lift: Math.sin(placeT * Math.PI) },
    );
    if (placeT > 0.02 && placeT < 0.96) {
      drawConnectedCartoonArm(
        ctx,
        layout.alexSeat.shoulderX,
        layout.alexSeat.shoulderY,
        placePos.cx,
        placePos.cy,
        'left',
        Math.sin(placeT * Math.PI),
      );
    }
    return;
  }

  // 02 · INFORMATION CACHÉE (Perspective flip: your icons vs opponent's closed masks)
  if (kind === 'hidden-masks') {
    const flipView = t > 0.5;
    drawTabletopBoard9x9(ctx, boardRect);

    const nearPieces: readonly TabletopPiece[] = [
      { id: 'n1', col: 2, row: 7, owner: 'near', role: 'Révélateur', isMasked: flipView },
      { id: 'n2', col: 4, row: 7, owner: 'near', role: 'Builder', isMasked: flipView },
      { id: 'n3', col: 6, row: 7, owner: 'near', role: 'Gardien', isMasked: flipView },
      { id: 'n4', col: 3, row: 8, owner: 'near', role: 'Sniper', isMasked: flipView },
      { id: 'n5', col: 5, row: 8, owner: 'near', role: 'Bombardier', isMasked: flipView },
    ];
    const farPieces: readonly TabletopPiece[] = [
      { id: 'f1', col: 2, row: 1, owner: 'far', role: 'Phantom', isMasked: !flipView },
      { id: 'f2', col: 4, row: 1, owner: 'far', role: 'Révélateur', isMasked: !flipView },
      { id: 'f3', col: 6, row: 1, owner: 'far', role: 'Bombardier', isMasked: !flipView },
      { id: 'f4', col: 3, row: 0, owner: 'far', role: 'Assassin', isMasked: !flipView },
      { id: 'f5', col: 5, row: 0, owner: 'far', role: 'Saboteur', isMasked: !flipView },
    ];
    drawPieces(ctx, boardRect, [...nearPieces, ...farPieces]);

    const label = flipView
      ? 'Vue de Maxime : tes pions sont masqués !'
      : 'Vue d’Alex : tu vois tes icônes, pas celles de Maxime';
    drawAnnouncementBadge(
      ctx,
      boardRect.x + boardRect.size / 2,
      boardRect.y + boardRect.size / 2,
      label,
      TABLETOP_THEME.goldBright,
      seg(t, 0.1, 0.2),
    );
    return;
  }

  // 03 · TOURS & ANNONCES (1 action/tour, Flash exception, annonce voix haute mais cache fermé)
  if (kind === 'turn-and-announce') {
    drawTabletopBoard9x9(ctx, boardRect, [
      { col: 4, row: 5, color: TABLETOP_THEME.goldBright, alpha: 0.28 },
      { col: 5, row: 2, color: '#78A6D6', alpha: 0.28 },
    ]);

    // First half: Flash double-action demonstration; Second half: Maxime announces ability with mask closed
    const flashT = easeInOutCubic(seg(t, 0.08, 0.36));
    const flashCol = flashT < 0.5 ? lerp(7, 5, flashT * 2) : lerp(5, 4, (flashT - 0.5) * 2);
    const flashRow = flashT < 0.5 ? lerp(7, 6, flashT * 2) : lerp(6, 5, (flashT - 0.5) * 2);

    const flashPos = boardSquareCenter(boardRect, flashCol, flashRow);
    drawPhysicalPiece(
      ctx,
      flashPos.cx,
      flashPos.cy,
      flashPos.cellSize,
      { id: 'fl', col: 4, row: 5, owner: 'near', role: 'Flash', isMasked: false },
      { lift: Math.sin(flashT * Math.PI) * 0.7 },
    );
    if (flashT > 0.02 && flashT < 0.96) {
      drawConnectedCartoonArm(
        ctx,
        layout.alexSeat.shoulderX,
        layout.alexSeat.shoulderY,
        flashPos.cx,
        flashPos.cy,
        'left',
        Math.sin(flashT * Math.PI),
      );
    }

    const farPos = boardSquareCenter(boardRect, 5, 2);
    drawPhysicalPiece(ctx, farPos.cx, farPos.cy, farPos.cellSize, {
      id: 'f-ann',
      col: 5,
      row: 2,
      owner: 'far',
      role: 'Bombardier',
      isMasked: true,
    });

    if (t > 0.48) {
      const reach = Math.sin(seg(t, 0.48, 0.48) * Math.PI);
      drawConnectedCartoonArm(
        ctx,
        layout.maximeSeat.shoulderX,
        layout.maximeSeat.shoulderY,
        farPos.cx,
        farPos.cy,
        'right',
        reach,
      );
      drawAnnouncementBadge(
        ctx,
        farPos.cx,
        farPos.cy - 68,
        '« Capacité annoncée — Cache fermé ! »',
        TABLETOP_THEME.goldBright,
        seg(t, 0.54, 0.2),
      );
    }
    return;
  }

  // 04 · RÉVÉLATION PHYSIQUE & ÉLIMINATION (Révélateur 3x3 + Sniper / Assassin)
  if (kind === 'reveal-and-sniper') {
    drawTabletopBoard9x9(ctx, boardRect);
    drawRevealScan3x3(ctx, boardRect, 4, 4, easeOutCubic(seg(t, 0.05, 0.35)));

    const revPos = boardSquareCenter(boardRect, 4, 4);
    drawPhysicalPiece(ctx, revPos.cx, revPos.cy, revPos.cellSize, {
      id: 'rev',
      col: 4,
      row: 4,
      owner: 'far',
      role: 'Révélateur',
      isMasked: false,
    });

    const revealLift = easeInOutCubic(seg(t, 0.22, 0.28));
    const tgtPos = boardSquareCenter(boardRect, 4, 3);
    drawPhysicalPiece(
      ctx,
      tgtPos.cx,
      tgtPos.cy,
      tgtPos.cellSize,
      { id: 'tgt', col: 4, row: 3, owner: 'near', role: 'Bombardier', isMasked: true },
      { revealT: revealLift },
    );

    // Sniper on row 0 locks onto revealed target on (4,3)
    const sniperPos = boardSquareCenter(boardRect, 2, 0);
    drawPhysicalPiece(ctx, sniperPos.cx, sniperPos.cy, sniperPos.cellSize, {
      id: 'snp',
      col: 2,
      row: 0,
      owner: 'far',
      role: 'Sniper',
      isMasked: false,
    });

    if (t > 0.5) {
      drawSniperSightline(ctx, boardRect, 2, 0, 4, 3, seg(t, 0.5, 0.4));
      drawAnnouncementBadge(
        ctx,
        tgtPos.cx,
        tgtPos.cy - 68,
        'Cache retiré → Cible valide !',
        '#FF6B5B',
        seg(t, 0.58, 0.2),
      );
    }
    return;
  }

  // 05 · MURS & INFILTRATION (Builder wall 5 actions + Phantom passive phase & 2-turn stun)
  if (kind === 'builder-and-phantom') {
    drawTabletopBoard9x9(ctx, boardRect);

    const builderPos = boardSquareCenter(boardRect, 3, 5);
    drawPhysicalPiece(ctx, builderPos.cx, builderPos.cy, builderPos.cellSize, {
      id: 'bld',
      col: 3,
      row: 5,
      owner: 'near',
      role: 'Builder',
      isMasked: false,
      isStunned: t > 0.72,
    });
    if (t > 0.72) {
      drawPieceStatusTokens(ctx, builderPos.cx, builderPos.cy, builderPos.cellSize, {
        isStunned: true,
      });
    }

    // Wall placed on (3,4)
    const wallT = seg(t, 0.08, 0.25);
    const wPos = boardSquareCenter(boardRect, 3, 4);
    drawPhysicalWallToken(ctx, wPos.cx, wPos.cy, wPos.cellSize, wallT);

    // Phantom phases through the wall from (3,2) to (3,4.3 -> 4,5)
    const phT = easeInOutCubic(seg(t, 0.4, 0.35));
    const phPos = boardSquareCenter(boardRect, lerp(3, 4, seg(phT, 0.7, 0.3)), lerp(2, 5, phT));
    drawPhysicalPiece(
      ctx,
      phPos.cx,
      phPos.cy,
      phPos.cellSize,
      { id: 'pht', col: 4, row: 5, owner: 'far', role: 'Phantom', isMasked: false },
      { lift: Math.sin(phT * Math.PI) * 0.65, alpha: phT > 0.2 && phT < 0.7 ? 0.65 : 1 },
    );

    if (t > 0.74) {
      drawAnnouncementBadge(
        ctx,
        builderPos.cx,
        builderPos.cy + 68,
        'Étourdi (2 tours) !',
        '#F5B841',
        seg(t, 0.74, 0.18),
      );
    }
    return;
  }

  // 06 · EXPLOSIFS & PIÈGES (Bombardier X-blast over wall + Piégeur round trap + Escanor)
  if (kind === 'bombardier-and-traps') {
    drawTabletopBoard9x9(ctx, boardRect);

    const wPos = boardSquareCenter(boardRect, 6, 4);
    drawPhysicalWallToken(ctx, wPos.cx, wPos.cy, wPos.cellSize, 1);

    const bmbPos = boardSquareCenter(boardRect, 6, 6);
    drawPhysicalPiece(ctx, bmbPos.cx, bmbPos.cy, bmbPos.cellSize, {
      id: 'bmb',
      col: 6,
      row: 6,
      owner: 'far',
      role: 'Bombardier',
      isMasked: false,
    });

    if (t < 0.62) {
      drawBombardierXBlast(ctx, boardRect, 6, 3, seg(t, 0.12, 0.48));
    }

    // Piégeur places visible illustrated round trap on (2,4)
    const piegPos = boardSquareCenter(boardRect, 2, 3);
    drawPhysicalPiece(ctx, piegPos.cx, piegPos.cy, piegPos.cellSize, {
      id: 'pieg',
      col: 2,
      row: 3,
      owner: 'far',
      role: 'Piégeur',
      isMasked: false,
    });

    const trapPos = boardSquareCenter(boardRect, 2, 4);
    drawPhysicalTrapToken(ctx, trapPos.cx, trapPos.cy, trapPos.cellSize, seg(t, 0.55, 0.25));

    const escPos = boardSquareCenter(boardRect, 2, 6);
    drawPhysicalPiece(ctx, escPos.cx, escPos.cy, escPos.cellSize, {
      id: 'esc',
      col: 2,
      row: 6,
      owner: 'near',
      role: 'Escanor',
      isMasked: false,
    });
    return;
  }

  // 07 · PROTECTION & SABOTAGE (Gardien shield absorbs attack + Saboteur 3 actions)
  if (kind === 'gardien-and-saboteur') {
    drawTabletopBoard9x9(ctx, boardRect);

    const allyPos = boardSquareCenter(boardRect, 3, 5);
    drawPhysicalPiece(
      ctx,
      allyPos.cx,
      allyPos.cy,
      allyPos.cellSize,
      { id: 'grd', col: 3, row: 5, owner: 'near', role: 'Gardien', isMasked: false, hasShield: true },
      { shieldShatterT: seg(t, 0.28, 0.35) },
    );

    const sabPos = boardSquareCenter(boardRect, 6, 3);
    drawPhysicalPiece(ctx, sabPos.cx, sabPos.cy, sabPos.cellSize, {
      id: 'sab',
      col: 6,
      row: 3,
      owner: 'far',
      role: 'Saboteur',
      isMasked: false,
    });

    const victimPos = boardSquareCenter(boardRect, 5, 4);
    drawPhysicalPiece(ctx, victimPos.cx, victimPos.cy, victimPos.cellSize, {
      id: 'vic',
      col: 5,
      row: 4,
      owner: 'near',
      role: 'Sniper',
      isMasked: false,
    });
    if (t > 0.55) {
      drawPieceStatusTokens(ctx, victimPos.cx, victimPos.cy, victimPos.cellSize, {
        isStunned: true,
        isSabotaged: true,
      });
      drawAnnouncementBadge(
        ctx,
        victimPos.cx,
        victimPos.cy + 68,
        'Saboté + Étourdi !',
        '#B794F4',
        seg(t, 0.58, 0.2),
      );
    }
    return;
  }

  // 08 · PROJECTION & BLUFF (Bodybuilder throw over wall + Illusionniste Imitation)
  if (kind === 'bodybuilder-and-illusion') {
    drawTabletopBoard9x9(ctx, boardRect);

    const wPos = boardSquareCenter(boardRect, 4, 4);
    drawPhysicalWallToken(ctx, wPos.cx, wPos.cy, wPos.cellSize, 1);

    const bbPos = boardSquareCenter(boardRect, 3, 6);
    drawPhysicalPiece(ctx, bbPos.cx, bbPos.cy, bbPos.cellSize, {
      id: 'bb',
      col: 3,
      row: 6,
      owner: 'far',
      role: 'Bodybuilder',
      isMasked: false,
    });

    const throwT = seg(t, 0.08, 0.42);
    drawThrowArc(ctx, boardRect, 4, 6, 4, 2, throwT);
    const thrown = boardSquareCenter(boardRect, 4, lerp(6, 2, easeInOutCubic(throwT)));
    drawPhysicalPiece(
      ctx,
      thrown.cx,
      thrown.cy,
      thrown.cellSize,
      { id: 'th', col: 4, row: 2, owner: 'far', role: 'Assassin', isMasked: true },
      { lift: Math.sin(throwT * Math.PI) * 1.1 },
    );

    if (t > 0.54) {
      const illPos = boardSquareCenter(boardRect, 6, 2);
      drawPhysicalPiece(ctx, illPos.cx, illPos.cy, illPos.cellSize, {
        id: 'ill',
        col: 6,
        row: 2,
        owner: 'far',
        role: 'Illusionniste',
        isMasked: true,
      });
      drawAnnouncementBadge(
        ctx,
        illPos.cx,
        illPos.cy - 68,
        '« Imitation ! » (Identité secrète)',
        TABLETOP_THEME.goldBright,
        seg(t, 0.56, 0.2),
      );
    }
    return;
  }

  // 09 · PROVOCATION & RÉSURRECTION (Provocateur redirect + Résurrecteur → Dummy after 9 actions)
  if (kind === 'provocateur-and-resurrect') {
    drawTabletopBoard9x9(ctx, boardRect);

    drawProvocateurTether(ctx, boardRect, 6, 1, 6, 4, seg(t, 0.08, 0.4));
    const prvPos = boardSquareCenter(boardRect, 6, 4);
    drawPhysicalPiece(
      ctx,
      prvPos.cx,
      prvPos.cy,
      prvPos.cellSize,
      { id: 'prv', col: 6, row: 4, owner: 'near', role: 'Provocateur', isMasked: true },
      { revealT: easeOutCubic(seg(t, 0.1, 0.3)) },
    );

    const resPos = boardSquareCenter(boardRect, 2, 6);
    drawPhysicalPiece(ctx, resPos.cx, resPos.cy, resPos.cellSize, {
      id: 'res',
      col: 2,
      row: 6,
      owner: 'near',
      role: 'Résurrecteur',
      isMasked: false,
    });

    if (t > 0.45) {
      const revPos = boardSquareCenter(boardRect, 3, 6);
      const isDummyNow = t > 0.78;
      drawPhysicalPiece(
        ctx,
        revPos.cx,
        revPos.cy,
        revPos.cellSize,
        { id: 'revived', col: 3, row: 6, owner: 'near', role: isDummyNow ? 'Dummy' : 'Sniper', isMasked: false },
        { alpha: seg(t, 0.45, 0.2) },
      );
      drawAnnouncementBadge(
        ctx,
        revPos.cx,
        revPos.cy + 68,
        isDummyNow ? '9 actions → Devient Dummy' : 'Allié ressuscité !',
        isDummyNow ? '#F5B841' : '#68D391',
        seg(t, 0.5, 0.15),
      );
    }
    return;
  }

  // 10 · JAUGE D'ULTIMES COLLECTIVE (5 captures -> Builder Maison 4 walls + Assassin Shuriken)
  if (kind === 'ultimates-track') {
    drawTabletopBoard9x9(ctx, boardRect);

    // Builder's Maison: 4 walls surrounding ally at (2,5)
    const allyPos = boardSquareCenter(boardRect, 2, 5);
    drawPhysicalPiece(ctx, allyPos.cx, allyPos.cy, allyPos.cellSize, {
      id: 'm-ally',
      col: 2,
      row: 5,
      owner: 'near',
      role: 'Sniper',
      isMasked: false,
    });
    const wallBuildT = seg(t, 0.18, 0.28);
    for (const [wc, wr] of [
      [2, 4],
      [2, 6],
      [1, 5],
      [3, 5],
    ] as const) {
      const wp = boardSquareCenter(boardRect, wc, wr);
      drawPhysicalWallToken(ctx, wp.cx, wp.cy, wp.cellSize, wallBuildT);
    }

    // Assassin Shuriken Ultimate hitting masked target at (6,6)
    const assPos = boardSquareCenter(boardRect, 6, 1);
    drawPhysicalPiece(ctx, assPos.cx, assPos.cy, assPos.cellSize, {
      id: 'ass',
      col: 6,
      row: 1,
      owner: 'far',
      role: 'Assassin',
      isMasked: false,
    });
    const maskedTgt = boardSquareCenter(boardRect, 6, 6);
    drawPhysicalPiece(ctx, maskedTgt.cx, maskedTgt.cy, maskedTgt.cellSize, {
      id: 'mtgt',
      col: 6,
      row: 6,
      owner: 'near',
      role: 'Gardien',
      isMasked: true,
    });
    if (t > 0.52) {
      drawShurikenThrow(ctx, boardRect, 6, 1, 6, 6, seg(t, 0.52, 0.36));
    }

    // Physical collective capture gauge sitting at the top edge of the board
    const captures = Math.min(5, Math.floor(lerp(3, 5.9, seg(t, 0.05, 0.35))));
    drawUltimateCaptureTrack(
      ctx,
      boardRect.x + boardRect.size / 2 - 170,
      boardRect.y - 78,
      340,
      captures,
      5,
      captures >= 5 ? 'ULTIME PRÊT ! (5/5 CAPTURES)' : `JAUGE COLLECTIVE (${captures}/5)`,
    );
    return;
  }

  // 11 · CONDITION DE VICTOIRE (Capture all enemy pieces)
  if (kind === 'final-capture') {
    drawTabletopBoard9x9(ctx, boardRect);
    const capT = easeInOutCubic(seg(t, 0.15, 0.45));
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
      drawConnectedCartoonArm(
        ctx,
        layout.alexSeat.shoulderX,
        layout.alexSeat.shoulderY,
        winPos.cx,
        winPos.cy,
        'left',
        Math.sin(capT * Math.PI),
      );
    }
    if (t > 0.65) {
      drawAnnouncementBadge(
        ctx,
        targetPos.cx,
        targetPos.cy - 68,
        'ARMÉE ADVERSE ÉLIMINÉE — VICTOIRE !',
        TABLETOP_THEME.goldBright,
        seg(t, 0.65, 0.2),
      );
    }
    return;
  }

  // 12 · OUTRO TABLETOP SIGN-OFF
  drawTabletopBoard9x9(ctx, boardRect);
  const titleT = easeOutCubic(seg(t, 0.12, 0.28));
  if (titleT > 0.01) {
    ctx.save();
    ctx.globalAlpha = titleT;
    const cardW = layout.isVertical ? 820 : 780;
    const cardH = 200;
    const cx = layout.width / 2;
    const cy = layout.height * 0.48;
    traceRoundedRect(ctx, cx - cardW / 2, cy - cardH / 2, cardW, cardH, 20);
    ctx.fillStyle = 'rgba(12, 9, 8, 0.94)';
    ctx.fill();
    ctx.strokeStyle = TABLETOP_THEME.boardBrass;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    drawTitleStamp(ctx, cx, cy - 14, 'BLIND WAR', 'PAR MHLGAMES  ·  PLATEAU 9×9  ·  16 RÔLES');
    drawTextWithShadow(ctx, '« On voit les pièces adverses, jamais ce qu’elles sont. »', cx, cy + 58, {
      font: `600 19px ${FONT_DISPLAY}`,
      color: TABLETOP_THEME.textLight,
      maxWidth: cardW - 48,
    });
    ctx.restore();
  }
}

function drawChapterBadge(
  ctx: RenderContext2D,
  width: number,
  chapter: string,
): void {
  ctx.save();
  const pillW = Math.min(width - 80, 440);
  const pillH = 38;
  const x = width / 2 - pillW / 2;
  const y = 24;
  traceRoundedRect(ctx, x, y, pillW, pillH, 19);
  ctx.fillStyle = 'rgba(14, 10, 8, 0.78)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(216, 179, 106, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  drawTextWithShadow(ctx, chapter, width / 2, y + 20, {
    font: `700 13px ${FONT_MONO}`,
    color: TABLETOP_THEME.goldBright,
    shadowBlur: 4,
    maxWidth: pillW - 28,
  });
  ctx.restore();
}

/**
 * Pure deterministic full-bleed tabletop frame renderer for the BLIND WAR explainer video.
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
    active.beat.sfxCue === 'bomb-blast' && active.localProgress > 0.25 && active.localProgress < 0.42
      ? 7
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

  // Full-bleed camera-transformed 2D cartoon room world
  const alexSpeaking = active.beat.speaker === 'alex';
  const maximeSpeaking = active.beat.speaker === 'maxime';
  const alexReaction = active.alexExpression === 'surprised' ? '!' : null;
  const maximeReaction = active.maximeExpression === 'surprised' ? '!' : null;

  ctx.save();
  ctx.translate(cam.offsetX, cam.offsetY);
  ctx.scale(cam.scale, cam.scale);

  // 1. Cozy 2D cartoon room background (walls, art, bookshelf, pendant lamp)
  drawCartoonRoomBackground(ctx, layout.width, layout.height, timeSec);

  // 2. Alex (left) and Maxime (right) physically seated behind the wooden table
  drawSeatedCartoonPlayer(ctx, {
    x: layout.alexSeat.x,
    y: layout.alexSeat.y,
    scale: layout.alexSeat.scale,
    side: 'left',
    expression: active.alexExpression,
    mouthOpen: active.alexMouth,
    isSpeaking: alexSpeaking,
    timeSec,
    reactionIcon: alexReaction,
  });

  drawSeatedCartoonPlayer(ctx, {
    x: layout.maximeSeat.x,
    y: layout.maximeSeat.y,
    scale: layout.maximeSeat.scale,
    side: 'right',
    expression: active.maximeExpression,
    mouthOpen: active.maximeMouth,
    isSpeaking: maximeSpeaking,
    timeSec,
    reactionIcon: maximeReaction,
  });

  // 3. Wooden game table in perspective in front of both players
  drawCartoonWoodenTable(ctx, layout.width, layout.height, layout.tableTopY);

  // 4. Lively gesturing arms resting/moving above the table
  drawGesturingArm(
    ctx,
    layout.alexSeat.shoulderX,
    layout.alexSeat.shoulderY,
    'left',
    alexSpeaking,
    timeSec,
  );
  drawGesturingArm(
    ctx,
    layout.maximeSeat.shoulderX,
    layout.maximeSeat.shoulderY,
    'right',
    maximeSpeaking,
    timeSec,
  );

  // 5. 9x9 Blind War board resting ON the table + animated pieces + connected cartoon arms
  renderActionBoard(ctx, layout, active);

  // 6. Chapter-synced comic-book action bursts & speech bubbles
  const t = active.localProgress;
  const kind = active.beat.boardActions[0]?.kind ?? 'setup-9x9';
  const boardCenterX = layout.boardRect.x + layout.boardRect.size / 2;
  const boardCenterY = layout.boardRect.y + layout.boardRect.size / 2;

  if (kind === 'reveal-and-sniper') {
    drawCartoonSpeechBubble(ctx, layout.maximeSeat.x - 120, layout.maximeSeat.y - 165, 'Révélation en E4 !', 'right', seg(t, 0.05, 0.45));
    drawComicBurst(ctx, boardCenterX, boardCenterY - 40, 'CLIC !', '#F3CF7A', seg(t, 0.28, 0.35));
  } else if (kind === 'builder-and-phantom') {
    drawCartoonSpeechBubble(ctx, layout.alexSeat.x + 120, layout.alexSeat.y - 165, 'Je pose un mur !', 'left', seg(t, 0.05, 0.4));
    drawComicBurst(ctx, boardCenterX - 60, boardCenterY - 10, 'BAM !', '#E8A85A', seg(t, 0.14, 0.3));
    drawComicBurst(ctx, boardCenterX - 50, boardCenterY + 55, 'ZAP !', '#F5B841', seg(t, 0.72, 0.25));
  } else if (kind === 'bombardier-and-traps') {
    drawComicBurst(ctx, boardCenterX + 100, boardCenterY - 60, 'BOOM !', '#FF6B5B', seg(t, 0.24, 0.38));
  } else if (kind === 'gardien-and-saboteur') {
    drawComicBurst(ctx, boardCenterX - 70, boardCenterY + 35, 'BLOQUÉ !', '#52C4F7', seg(t, 0.3, 0.34));
    drawComicBurst(ctx, boardCenterX + 60, boardCenterY, 'SABOTÉ !', '#B794F4', seg(t, 0.58, 0.32));
  } else if (kind === 'bodybuilder-and-illusion') {
    drawComicBurst(ctx, boardCenterX, boardCenterY - 70, 'WHOOSH !', '#F3CF7A', seg(t, 0.18, 0.32));
    drawCartoonSpeechBubble(ctx, layout.maximeSeat.x - 120, layout.maximeSeat.y - 165, 'Imitation !', 'right', seg(t, 0.54, 0.42));
  } else if (kind === 'provocateur-and-resurrect') {
    drawComicBurst(ctx, boardCenterX - 80, boardCenterY + 75, 'POOF !', '#68D391', seg(t, 0.74, 0.24));
  } else if (kind === 'ultimates-track') {
    drawComicBurst(ctx, boardCenterX - 130, boardCenterY + 30, 'MAISON !', '#F3CF7A', seg(t, 0.26, 0.32));
    drawComicBurst(ctx, boardCenterX + 110, boardCenterY + 60, 'SCHWING !', '#A6D8FF', seg(t, 0.62, 0.32));
  } else if (kind === 'final-capture') {
    drawCartoonSpeechBubble(ctx, layout.alexSeat.x + 120, layout.alexSeat.y - 165, 'Échec total !', 'left', seg(t, 0.52, 0.44));
    drawComicBurst(ctx, boardCenterX, boardCenterY - 80, 'VICTOIRE !', '#F3CF7A', seg(t, 0.58, 0.38));
  }

  ctx.restore();

  // Clean speaker badges at bottom corners
  drawCartoonPlayerBadge(
    ctx,
    layout.isVertical ? 120 : 140,
    layout.height - (layout.isVertical ? 260 : 54),
    'ALEX',
    '#F3CF7A',
    alexSpeaking,
  );
  drawCartoonPlayerBadge(
    ctx,
    layout.width - (layout.isVertical ? 120 : 140),
    layout.height - (layout.isVertical ? 260 : 54),
    'MAXIME',
    '#52C4F7',
    maximeSpeaking,
  );

  // Discreet chapter indicator at top
  drawChapterBadge(ctx, layout.width, active.beat.chapter);

  // Clean high-contrast French subtitles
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
