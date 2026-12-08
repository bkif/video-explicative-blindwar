import {
  BoardRect,
  clamp,
  easeInOutCubic,
  easeOutCubic,
  lerp,
} from './primitives';
import { PresenterExpression } from './presenters';
import {
  FONT_DISPLAY,
  FONT_MONO,
  RenderContext2D,
  TABLETOP_THEME,
  drawTextWithShadow,
  traceRoundedRect,
} from './theme';

const INK = '#16110E';

export interface RoomLayout {
  readonly width: number;
  readonly height: number;
  readonly tableTopY: number;
  readonly tableBottomY: number;
  readonly alexShoulder: { x: number; y: number };
  readonly maximeShoulder: { x: number; y: number };
  readonly boardRect: BoardRect;
}

/**
 * Analytical 2-bone Inverse Kinematics solver so cartoon/illustrated arms
 * bend naturally at the elbow from shoulder -> elbow -> wrist.
 */
function solveTwoBoneIK(
  sx: number,
  sy: number,
  tx: number,
  ty: number,
  len1: number,
  len2: number,
  bendSign: 1 | -1,
): { ex: number; ey: number; wx: number; wy: number } {
  const dx = tx - sx;
  const dy = ty - sy;
  const rawDist = Math.hypot(dx, dy);
  const maxReach = Math.max(1, len1 + len2 - 4);
  const minReach = Math.abs(len1 - len2) + 4;
  const d = clamp(rawDist, minReach, maxReach);

  const ux = rawDist > 0.001 ? dx / rawDist : 1;
  const uy = rawDist > 0.001 ? dy / rawDist : 0;
  const wx = sx + ux * d;
  const wy = sy + uy * d;

  const cosA = clamp((len1 * len1 + d * d - len2 * len2) / (2 * len1 * d), -1, 1);
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
  const px = -uy * bendSign;
  const py = ux * bendSign;

  const ex = sx + (ux * cosA + px * sinA) * len1;
  const ey = sy + (uy * cosA + py * sinA) * len1;
  return { ex, ey, wx, wy };
}

/**
 * Draws a rich, atmospheric 2D illustrated indoor board-game room:
 * warm plaster walls, wood wainscoting, window with soft evening light,
 * bookshelf with detailed spines, framed artwork, swaying brass pendant lamp,
 * volumetric light cone, and gently drifting dust motes.
 */
export function drawCartoonRoomBackground(
  ctx: RenderContext2D,
  width: number,
  height: number,
  timeSec: number,
): void {
  ctx.save();

  // Warm ambient wall gradient with realistic falloff
  const wallGrad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.14,
    width * 0.06,
    width * 0.5,
    height * 0.45,
    width * 0.72,
  );
  wallGrad.addColorStop(0, '#4E3B30');
  wallGrad.addColorStop(0.45, '#33251F');
  wallGrad.addColorStop(1, '#1A120F');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle vertical textured wall panels
  ctx.fillStyle = 'rgba(255, 224, 180, 0.025)';
  for (let x = 0; x < width; x += 56) {
    ctx.fillRect(x, 0, 22, height * 0.58);
  }

  // Soft evening window on far-left wall
  const winX = width * 0.04;
  const winY = height * 0.09;
  const winW = width * 0.12;
  const winH = height * 0.34;
  const skyGrad = ctx.createLinearGradient(winX, winY, winX, winY + winH);
  skyGrad.addColorStop(0, '#1B2A44');
  skyGrad.addColorStop(0.65, '#3A4E6E');
  skyGrad.addColorStop(1, '#7D5C62');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(winX, winY, winW, winH);
  // Window mullions & hardwood frame
  ctx.strokeStyle = '#38251C';
  ctx.lineWidth = 8;
  ctx.strokeRect(winX, winY, winW, winH);
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(winX + winW / 2, winY);
  ctx.lineTo(winX + winW / 2, winY + winH);
  ctx.moveTo(winX, winY + winH * 0.5);
  ctx.lineTo(winX + winW, winY + winH * 0.5);
  ctx.stroke();

  // Lower wood wainscoting + chair rail
  const railY = height * 0.54;
  const wainscotGrad = ctx.createLinearGradient(0, railY, 0, height);
  wainscotGrad.addColorStop(0, '#2B1D17');
  wainscotGrad.addColorStop(1, '#140D0A');
  ctx.fillStyle = wainscotGrad;
  ctx.fillRect(0, railY, width, height - railY);
  ctx.fillStyle = '#533A2C';
  ctx.fillRect(0, railY - 8, width, 12);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, railY - 8);
  ctx.lineTo(width, railY - 8);
  ctx.moveTo(0, railY + 4);
  ctx.lineTo(width, railY + 4);
  ctx.stroke();

  // Framed landscape painting on left-center wall
  const frameW = Math.min(210, width * 0.12);
  const frameH = frameW * 0.7;
  const fx = width * 0.22;
  const fy = height * 0.14;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  traceRoundedRect(ctx, fx + 8, fy + 10, frameW, frameH, 6);
  ctx.fill();
  ctx.fillStyle = '#5E4230';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  traceRoundedRect(ctx, fx, fy, frameW, frameH, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#E6CEAA';
  ctx.fillRect(fx + 12, fy + 12, frameW - 24, frameH - 24);
  ctx.fillStyle = '#D97548';
  ctx.beginPath();
  ctx.arc(fx + frameW * 0.68, fy + frameH * 0.36, frameW * 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3B546B';
  ctx.beginPath();
  ctx.moveTo(fx + 12, fy + frameH - 12);
  ctx.lineTo(fx + frameW * 0.42, fy + frameH * 0.42);
  ctx.lineTo(fx + frameW * 0.72, fy + frameH - 12);
  ctx.closePath();
  ctx.fill();

  // Detailed hardwood bookshelf on right wall
  const sx = width * 0.79;
  const sy = height * 0.11;
  const sw = Math.min(230, width * 0.14);
  const sh = height * 0.43;
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.fillRect(sx + 10, sy + 10, sw, sh);
  ctx.fillStyle = '#2B1B15';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  traceRoundedRect(ctx, sx, sy, sw, sh, 6);
  ctx.fill();
  ctx.stroke();

  const bookColors = ['#B84E2B', '#285578', '#C9A255', '#557A46', '#7A3D5E', '#8E5A38'];
  for (let shelf = 0; shelf < 3; shelf++) {
    const by = sy + 24 + shelf * (sh * 0.3);
    ctx.fillStyle = '#4B3226';
    ctx.fillRect(sx + 6, by + 48, sw - 12, 9);
    for (let b = 0; b < 6; b++) {
      const bw = (sw - 32) / 6;
      const bh = 38 + ((shelf + b) % 3) * 4;
      const bx = sx + 14 + b * (bw + 1);
      ctx.fillStyle = bookColors[(shelf * 4 + b) % bookColors.length]!;
      ctx.fillRect(bx, by + 48 - bh, bw - 2, bh);
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(bx, by + 48 - bh, bw - 2, bh);
    }
  }

  // Brass pendant lamp suspended over the game table
  const lampX = width / 2;
  const lampSway = Math.sin(timeSec * 0.85) * 2.5;
  ctx.strokeStyle = '#1B1411';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(lampX, 0);
  ctx.lineTo(lampX + lampSway, height * 0.095);
  ctx.stroke();

  // Warm volumetric light cone illuminating players and board
  const coneGrad = ctx.createRadialGradient(
    lampX + lampSway,
    height * 0.12,
    18,
    lampX,
    height * 0.56,
    width * 0.52,
  );
  coneGrad.addColorStop(0, 'rgba(255, 230, 170, 0.28)');
  coneGrad.addColorStop(0.5, 'rgba(255, 206, 128, 0.1)');
  coneGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = coneGrad;
  ctx.beginPath();
  ctx.moveTo(lampX + lampSway - 68, height * 0.115);
  ctx.lineTo(lampX + lampSway + 68, height * 0.115);
  ctx.lineTo(width * 0.94, height);
  ctx.lineTo(width * 0.06, height);
  ctx.closePath();
  ctx.fill();

  // Brass lamp shade + warm bulb glow
  ctx.fillStyle = '#FFF1C2';
  ctx.beginPath();
  ctx.ellipse(lampX + lampSway, height * 0.12, 34, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  const shadeGrad = ctx.createLinearGradient(lampX - 70, height * 0.08, lampX + 70, height * 0.12);
  shadeGrad.addColorStop(0, '#8E6428');
  shadeGrad.addColorStop(0.5, '#E4B55D');
  shadeGrad.addColorStop(1, '#75501E');
  ctx.fillStyle = shadeGrad;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(lampX + lampSway - 24, height * 0.075);
  ctx.lineTo(lampX + lampSway + 24, height * 0.075);
  ctx.lineTo(lampX + lampSway + 72, height * 0.122);
  ctx.lineTo(lampX + lampSway - 72, height * 0.122);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Gently drifting warm dust motes in the lamp beam
  ctx.fillStyle = 'rgba(255, 236, 190, 0.26)';
  for (let i = 0; i < 16; i++) {
    const mx = width * 0.26 + ((i * 97 + timeSec * (8 + (i % 4) * 3)) % (width * 0.48));
    const my = height * 0.16 + ((i * 53 + Math.sin(timeSec * 0.7 + i) * 18) % (height * 0.42));
    const mr = 1.6 + (i % 3) * 0.9;
    ctx.beginPath();
    ctx.arc(mx, my, mr, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export interface SeatedPlayerOptions {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
  readonly side: 'left' | 'right';
  readonly expression: PresenterExpression;
  readonly mouthOpen: number;
  readonly isSpeaking: boolean;
  readonly timeSec: number;
  readonly reactionIcon?: '!' | '?' | null;
}

/**
 * Draws Alex (left) or Maxime (right) as a richly shaded, well-proportioned
 * 2D illustrated character seated in a wooden chair behind the game table,
 * with layered hair highlights, realistic collar/hoodie folds, breathing,
 * head nods, blinking, eye-tracking, and smooth lip-sync.
 */
export function drawSeatedCartoonPlayer(
  ctx: RenderContext2D,
  opts: SeatedPlayerOptions,
): void {
  const { x, y, scale, side, expression, isSpeaking, timeSec, reactionIcon } = opts;
  const mouth = clamp(opts.mouthOpen, 0, 1);
  const isAlex = side === 'left';
  const facing = isAlex ? 1 : -1;

  const breatheY = Math.sin(timeSec * 2.1 + (isAlex ? 0 : 1.5)) * 2.4;
  const talkBobY = isSpeaking ? Math.sin(timeSec * 10.5) * 3.0 * (0.35 + mouth) : 0;
  const leanAngle =
    expression === 'focused'
      ? facing * 0.065
      : expression === 'surprised'
        ? -facing * 0.055
        : facing * 0.02 + Math.sin(timeSec * 1.5) * 0.015;

  const outfitLight = isAlex ? '#D4683E' : '#3A729C';
  const outfitMid = isAlex ? '#B84D28' : '#265375';
  const outfitDark = isAlex ? '#823117' : '#18374F';
  const skinLight = isAlex ? '#F8CEAE' : '#EDB994';
  const skinMid = isAlex ? '#E5B28D' : '#D69D77';
  const skinShadow = isAlex ? '#C9916B' : '#B87E5A';
  const hairBase = isAlex ? '#3D261C' : '#1D232E';
  const hairHighlight = isAlex ? '#634131' : '#39465C';

  ctx.save();
  ctx.translate(x, y + breatheY + talkBobY);
  ctx.scale(scale, scale);

  // Wooden chair backrest with slatted detail
  ctx.fillStyle = '#533524';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  traceRoundedRect(ctx, -facing * 124 - 24, -56, 48, 224, 12);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#3C2518';
  traceRoundedRect(ctx, -facing * 124 - 12, -36, 24, 180, 6);
  ctx.fill();

  // Torso (layered hoodie / jacket with soft key-light gradient)
  ctx.save();
  ctx.rotate(leanAngle * 0.45);
  const torsoGrad = ctx.createLinearGradient(-facing * 90, 40, facing * 90, 210);
  torsoGrad.addColorStop(0, outfitDark);
  torsoGrad.addColorStop(0.55, outfitMid);
  torsoGrad.addColorStop(1, outfitLight);
  ctx.fillStyle = torsoGrad;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(-94, 212);
  ctx.quadraticCurveTo(-96, 62, -38, 40);
  ctx.lineTo(38, 40);
  ctx.quadraticCurveTo(96, 62, 94, 212);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Fabric crease lines & collar detail
  ctx.strokeStyle = 'rgba(22, 17, 14, 0.32)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(facing * 18, 68);
  ctx.quadraticCurveTo(facing * 24, 118, facing * 12, 168);
  ctx.stroke();

  // White inner tee + hoodie strings / jacket lapel
  ctx.fillStyle = '#F2ECE1';
  ctx.beginPath();
  ctx.moveTo(-18, 42);
  ctx.lineTo(18, 42);
  ctx.lineTo(facing * 6, 70);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#FFF3DF';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(facing * 10, 52);
  ctx.lineTo(facing * 14, 96);
  ctx.moveTo(facing * 26, 50);
  ctx.lineTo(facing * 30, 90);
  ctx.stroke();

  // Anatomical neck with chin shadow
  ctx.fillStyle = skinMid;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  traceRoundedRect(ctx, -17, 10, 34, 38, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = skinShadow;
  ctx.beginPath();
  ctx.ellipse(facing * 2, 18, 15, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Head group (3/4 illustrated view facing the board & opponent)
  ctx.save();
  ctx.translate(facing * 6, -42);
  ctx.rotate(leanAngle);

  // Back ear with inner conch shading
  ctx.fillStyle = skinMid;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(-facing * 44, 6, 10, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = skinShadow;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(-facing * 43, 6, 5, 0, Math.PI * 1.4);
  ctx.stroke();

  // Head with warm directional shading
  const faceGrad = ctx.createLinearGradient(-facing * 48, -54, facing * 48, 52);
  faceGrad.addColorStop(0, skinMid);
  faceGrad.addColorStop(0.6, skinLight);
  faceGrad.addColorStop(1, skinLight);
  ctx.fillStyle = faceGrad;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 48, 55, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Subtle warm cheek blush
  ctx.fillStyle = 'rgba(225, 105, 85, 0.16)';
  ctx.beginPath();
  ctx.ellipse(facing * 26, 16, 10, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Layered hair silhouette + highlight lock
  ctx.fillStyle = hairBase;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  if (isAlex) {
    ctx.moveTo(-50, 6);
    ctx.quadraticCurveTo(-56, -64, -8, -68);
    ctx.quadraticCurveTo(26, -78, 42, -52);
    ctx.quadraticCurveTo(58, -46, 48, -4);
    ctx.quadraticCurveTo(32, -32, 8, -36);
    ctx.quadraticCurveTo(-22, -40, -50, 6);
    ctx.closePath();
  } else {
    ctx.moveTo(-50, 8);
    ctx.quadraticCurveTo(-54, -66, 6, -66);
    ctx.quadraticCurveTo(56, -64, 50, 8);
    ctx.quadraticCurveTo(34, -32, 4, -36);
    ctx.quadraticCurveTo(-28, -36, -50, 8);
    ctx.closePath();
  }
  ctx.fill();
  ctx.stroke();

  // Hair rim highlight from overhead lamp
  ctx.strokeStyle = hairHighlight;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-16, -54);
  ctx.quadraticCurveTo(10, -62, 28, -48);
  ctx.stroke();

  // Expressive eyes with iris, pupil, and catchlight
  const blink = timeSec % 4.1 > 3.98;
  const eyeOffsets = [facing * 6, facing * 29];
  for (const ex of eyeOffsets) {
    if (blink) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ex - 8, 2);
      ctx.quadraticCurveTo(ex, 8, ex + 8, 2);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(ex, 0, 9.5, expression === 'surprised' ? 12.5 : 10.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Colored iris
      ctx.fillStyle = isAlex ? '#5C3A24' : '#2C5978';
      ctx.beginPath();
      ctx.arc(ex + facing * 3.5, 2, 5.4, 0, Math.PI * 2);
      ctx.fill();

      // Pupil
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(ex + facing * 4, 2, 2.8, 0, Math.PI * 2);
      ctx.fill();

      // Dual specular catchlights
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex + facing * 1.8, -1.2, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Expressive eyebrows
  ctx.strokeStyle = hairBase;
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'round';
  const browY = expression === 'surprised' ? -19 : expression === 'focused' ? -13 : -15;
  ctx.beginPath();
  if (expression === 'focused') {
    ctx.moveTo(facing * -4, browY - 3);
    ctx.lineTo(facing * 16, browY + 3);
    ctx.moveTo(facing * 21, browY + 3);
    ctx.lineTo(facing * 38, browY - 3);
  } else {
    ctx.moveTo(facing * -4, browY);
    ctx.quadraticCurveTo(facing * 6, browY - 5, facing * 16, browY);
    ctx.moveTo(facing * 21, browY);
    ctx.quadraticCurveTo(facing * 30, browY - 5, facing * 38, browY);
  }
  ctx.stroke();

  // Illustrated nose with subtle underside shadow
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(facing * 20, 6);
  ctx.quadraticCurveTo(facing * 28, 13, facing * 19, 18);
  ctx.stroke();

  // Smoothly animated mouth with upper teeth & tongue
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  if (mouth > 0.14) {
    const openH = 7 + mouth * 14;
    ctx.fillStyle = '#681C20';
    ctx.beginPath();
    ctx.ellipse(facing * 16, 30, 12, openH * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Subtle upper teeth bar
    ctx.fillStyle = '#FFFDF8';
    ctx.fillRect(facing * 16 - 7, 30 - openH * 0.42, 14, 3.5);

    ctx.fillStyle = '#DF6464';
    ctx.beginPath();
    ctx.ellipse(facing * 16, 30 + openH * 0.24, 6.5, openH * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (expression === 'surprised') {
    ctx.fillStyle = '#681C20';
    ctx.beginPath();
    ctx.ellipse(facing * 16, 31, 7, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(facing * 4, 28);
    ctx.quadraticCurveTo(facing * 16, expression === 'confident' ? 37 : 31, facing * 28, 27);
    ctx.stroke();
  }

  // Optional comic reaction icon (! or ?)
  if (reactionIcon) {
    const popY = -92 + Math.sin(timeSec * 8) * 4;
    drawTextWithShadow(ctx, reactionIcon, facing * 20, popY, {
      font: `900 44px ${FONT_DISPLAY}`,
      color: reactionIcon === '!' ? '#FF6B5B' : '#F3CF7A',
      shadowColor: INK,
      shadowBlur: 0,
    });
  }

  ctx.restore(); // end head
  ctx.restore(); // end torso
  ctx.restore();
}

/**
 * Draws the polished hardwood game table in perspective right in front of Alex and Maxime,
 * complete with warm overhead lamp specular sheen, beveled front edge, wood planks, and mug.
 */
export function drawCartoonWoodenTable(
  ctx: RenderContext2D,
  width: number,
  height: number,
  tableTopY: number,
): void {
  ctx.save();

  // Table legs under the table
  ctx.fillStyle = '#331E14';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.fillRect(width * 0.1, height * 0.85, 36, height * 0.16);
  ctx.strokeRect(width * 0.1, height * 0.85, 36, height * 0.16);
  ctx.fillRect(width * 0.9 - 36, height * 0.85, 36, height * 0.16);
  ctx.strokeRect(width * 0.9 - 36, height * 0.85, 36, height * 0.16);

  // Tabletop perspective trapezoid
  const topLeftX = width * 0.1;
  const topRightX = width * 0.9;
  const botLeftX = width * 0.0;
  const botRightX = width * 1.0;
  const edgeY = height * 0.93;

  const woodGrad = ctx.createLinearGradient(0, tableTopY, 0, edgeY);
  woodGrad.addColorStop(0, '#855638');
  woodGrad.addColorStop(0.45, '#6B4128');
  woodGrad.addColorStop(1, '#4C2C1A');

  ctx.fillStyle = woodGrad;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(topLeftX, tableTopY);
  ctx.lineTo(topRightX, tableTopY);
  ctx.lineTo(botRightX, edgeY);
  ctx.lineTo(botLeftX, edgeY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Warm overhead lamp specular sheen on the polished wood surface
  const sheenGrad = ctx.createRadialGradient(
    width * 0.5,
    tableTopY + (edgeY - tableTopY) * 0.35,
    30,
    width * 0.5,
    tableTopY + (edgeY - tableTopY) * 0.45,
    width * 0.42,
  );
  sheenGrad.addColorStop(0, 'rgba(255, 224, 166, 0.16)');
  sheenGrad.addColorStop(1, 'rgba(255, 224, 166, 0)');
  ctx.fillStyle = sheenGrad;
  ctx.fill();

  // Front wooden thickness edge
  ctx.fillStyle = '#382013';
  ctx.beginPath();
  ctx.moveTo(botLeftX, edgeY);
  ctx.lineTo(botRightX, edgeY);
  ctx.lineTo(botRightX, edgeY + 34);
  ctx.lineTo(botLeftX, edgeY + 34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Wood plank seams
  ctx.strokeStyle = 'rgba(22, 17, 14, 0.24)';
  ctx.lineWidth = 2;
  for (let i = 1; i <= 5; i++) {
    const t = i / 6;
    const ly = lerp(tableTopY, edgeY, t);
    const lx1 = lerp(topLeftX, botLeftX, t);
    const lx2 = lerp(topRightX, botRightX, t);
    ctx.beginPath();
    ctx.moveTo(lx1 + 10, ly);
    ctx.lineTo(lx2 - 10, ly);
    ctx.stroke();
  }

  // Ceramic coffee mug on Alex's side of the table with cast shadow
  const mugX = width * 0.14;
  const mugY = tableTopY + (edgeY - tableTopY) * 0.58;
  ctx.fillStyle = 'rgba(10, 5, 2, 0.32)';
  ctx.beginPath();
  ctx.ellipse(mugX + 6, mugY + 20, 24, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#EAE2D6';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  traceRoundedRect(ctx, mugX - 20, mugY - 24, 40, 44, 8);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(mugX - 20, mugY - 2, 10, Math.PI * 0.5, Math.PI * 1.5);
  ctx.stroke();
  ctx.fillStyle = '#5B3520';
  ctx.beginPath();
  ctx.ellipse(mugX, mugY - 22, 17, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Draws a REAL 2-bone IK illustrated arm (upper arm -> elbow -> forearm -> cuff -> hand)
 * connected from the player's shoulder to (targetX, targetY) on the board.
 */
export function drawConnectedCartoonArm(
  ctx: RenderContext2D,
  shoulderX: number,
  shoulderY: number,
  targetX: number,
  targetY: number,
  side: 'left' | 'right',
  reachAlpha = 1,
): void {
  if (reachAlpha <= 0.02) return;
  const isAlex = side === 'left';
  const sleeveColor = isAlex ? '#C85A32' : '#2D5E82';
  const sleeveShade = isAlex ? '#943B1C' : '#1D405C';
  const skinColor = isAlex ? '#F7C9A6' : '#EAB48E';

  // Solve natural elbow bend using 2-bone IK
  const { ex, ey, wx, wy } = solveTwoBoneIK(
    shoulderX,
    shoulderY,
    targetX,
    targetY,
    210,
    220,
    isAlex ? 1 : -1,
  );

  ctx.save();
  ctx.globalAlpha *= clamp(reachAlpha, 0, 1);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Soft cast shadow on table
  ctx.strokeStyle = 'rgba(10, 5, 2, 0.25)';
  ctx.lineWidth = 38;
  ctx.beginPath();
  ctx.moveTo(shoulderX, shoulderY + 16);
  ctx.lineTo(ex, ey + 18);
  ctx.lineTo(wx, wy + 12);
  ctx.stroke();

  // Outer ink outline of 2-bone arm
  ctx.strokeStyle = INK;
  ctx.lineWidth = 42;
  ctx.beginPath();
  ctx.moveTo(shoulderX, shoulderY);
  ctx.lineTo(ex, ey);
  ctx.lineTo(wx, wy);
  ctx.stroke();

  // Inner filled sleeve
  ctx.strokeStyle = sleeveColor;
  ctx.lineWidth = 34;
  ctx.beginPath();
  ctx.moveTo(shoulderX, shoulderY);
  ctx.lineTo(ex, ey);
  ctx.lineTo(wx, wy);
  ctx.stroke();

  // Ribbed cuff at wrist
  const cuffX = lerp(ex, wx, 0.88);
  const cuffY = lerp(ey, wy, 0.88);
  ctx.fillStyle = sleeveShade;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cuffX, cuffY, 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Anatomically rounded hand + thumb gripping the piece at (wx, wy)
  ctx.fillStyle = skinColor;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(wx, wy, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(wx + (isAlex ? -11 : 11), wy + 9, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

/**
 * Draws a clean speaker nameplate badge at the bottom corners.
 */
export function drawCartoonPlayerBadge(
  ctx: RenderContext2D,
  x: number,
  y: number,
  name: string,
  accent: string,
  isSpeaking: boolean,
): void {
  ctx.save();
  const w = 148;
  const h = 36;
  traceRoundedRect(ctx, x - w / 2, y - h / 2, w, h, 18);
  ctx.fillStyle = isSpeaking ? accent : 'rgba(20, 14, 12, 0.88)';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = isSpeaking ? INK : TABLETOP_THEME.textLight;
  ctx.font = `800 15px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name, x, y + 1);
  ctx.restore();
}

export function smoothReach(t: number, start: number, span: number): number {
  const p = clamp((t - start) / Math.max(0.001, span), 0, 1);
  if (p < 0.25) return easeOutCubic(p / 0.25);
  if (p > 0.75) return 1 - easeInOutCubic((p - 0.75) / 0.25);
  return 1;
}

/**
 * Draws a jagged comic-book action burst ("BOOM!", "ZAP!", "BLOQUÉ!", "VICTOIRE!")
 * with bold ink outline and bouncy pop-in scale.
 */
export function drawComicBurst(
  ctx: RenderContext2D,
  cx: number,
  cy: number,
  text: string,
  fillColor: string,
  progress: number,
): void {
  const p = clamp(progress, 0, 1);
  if (p <= 0.01 || p >= 0.99) return;
  const pop = p < 0.2 ? easeOutCubic(p / 0.2) * 1.12 : p > 0.8 ? 1 - (p - 0.8) / 0.2 : 1;
  const spikes = 12;
  const outerR = 64 * pop;
  const innerR = 40 * pop;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.sin(p * Math.PI * 2) * 0.08);
  ctx.fillStyle = fillColor;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;

  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / spikes;
    const px = Math.cos(angle) * r;
    const py = Math.sin(angle) * r * 0.72;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = INK;
  ctx.font = `900 ${Math.round(22 * pop)}px ${FONT_DISPLAY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, 2);
  ctx.restore();
}

/**
 * Draws a crisp 2D cartoon speech bubble next to Alex (left) or Maxime (right).
 */
export function drawCartoonSpeechBubble(
  ctx: RenderContext2D,
  x: number,
  y: number,
  text: string,
  tailSide: 'left' | 'right',
  progress: number,
): void {
  const p = clamp(progress, 0, 1);
  if (p <= 0.02 || p >= 0.98) return;
  const scale = p < 0.18 ? easeOutCubic(p / 0.18) : p > 0.85 ? 1 - (p - 0.85) / 0.15 : 1;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  const w = Math.max(190, text.length * 10.5 + 36);
  const h = 50;
  ctx.fillStyle = '#FFF9EE';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  traceRoundedRect(ctx, -w / 2, -h / 2, w, h, 22);
  ctx.fill();
  ctx.stroke();

  const dir = tailSide === 'left' ? -1 : 1;
  ctx.beginPath();
  ctx.moveTo(dir * (w * 0.25), h / 2 - 2);
  ctx.lineTo(dir * (w * 0.36), h / 2 + 18);
  ctx.lineTo(dir * (w * 0.12), h / 2 - 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = INK;
  ctx.font = `800 16px ${FONT_DISPLAY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, 1, w - 24);
  ctx.restore();
}

/**
 * Draws a player's expressive 2-bone IK gesturing arm above the table while speaking.
 */
export function drawGesturingArm(
  ctx: RenderContext2D,
  shoulderX: number,
  shoulderY: number,
  side: 'left' | 'right',
  isSpeaking: boolean,
  timeSec: number,
): void {
  const dir = side === 'left' ? 1 : -1;
  const gestureX = shoulderX + dir * (135 + (isSpeaking ? Math.sin(timeSec * 6.2) * 22 : 0));
  const gestureY =
    shoulderY + 52 + (isSpeaking ? Math.cos(timeSec * 7.8) * 18 : Math.sin(timeSec * 1.6) * 4);
  drawConnectedCartoonArm(ctx, shoulderX, shoulderY, gestureX, gestureY, side, 1);
}
