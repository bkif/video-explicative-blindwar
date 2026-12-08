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

const INK = '#1A1310';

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
 * Draws a warm, cozy 2D cartoon living-room / board-game café backdrop
 * with wall paneling, framed art, bookshelf, and hanging pendant lamp.
 */
export function drawCartoonRoomBackground(
  ctx: RenderContext2D,
  width: number,
  height: number,
  timeSec: number,
): void {
  ctx.save();

  // Warm cream/amber wall gradient
  const wallGrad = ctx.createLinearGradient(0, 0, 0, height * 0.72);
  wallGrad.addColorStop(0, '#2B211E');
  wallGrad.addColorStop(0.55, '#3E2E27');
  wallGrad.addColorStop(1, '#261C18');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle vertical wallpaper stripes
  ctx.fillStyle = 'rgba(255, 224, 178, 0.03)';
  for (let x = 0; x < width; x += 64) {
    ctx.fillRect(x, 0, 28, height * 0.72);
  }

  // Wainscoting / dado rail along back wall
  const railY = height * 0.56;
  ctx.fillStyle = '#241915';
  ctx.fillRect(0, railY, width, height - railY);
  ctx.fillStyle = '#4B362C';
  ctx.fillRect(0, railY - 8, width, 12);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, railY - 8);
  ctx.lineTo(width, railY - 8);
  ctx.moveTo(0, railY + 4);
  ctx.lineTo(width, railY + 4);
  ctx.stroke();

  // Framed cartoon picture on left wall
  const frameW = Math.min(200, width * 0.12);
  const frameH = frameW * 0.72;
  const fx = width * 0.14;
  const fy = height * 0.16;
  ctx.fillStyle = '#5C4030';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  traceRoundedRect(ctx, fx, fy, frameW, frameH, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#E8CFA6';
  ctx.fillRect(fx + 12, fy + 12, frameW - 24, frameH - 24);
  // Minimal mountain/sun doodle inside frame
  ctx.fillStyle = '#D66B42';
  ctx.beginPath();
  ctx.arc(fx + frameW * 0.68, fy + frameH * 0.36, frameW * 0.11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4A6274';
  ctx.beginPath();
  ctx.moveTo(fx + 12, fy + frameH - 12);
  ctx.lineTo(fx + frameW * 0.42, fy + frameH * 0.42);
  ctx.lineTo(fx + frameW * 0.72, fy + frameH - 12);
  ctx.closePath();
  ctx.fill();

  // Bookshelf silhouette on right wall
  const sx = width * 0.78;
  const sy = height * 0.14;
  const sw = Math.min(210, width * 0.13);
  const sh = height * 0.42;
  ctx.fillStyle = '#33221B';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  traceRoundedRect(ctx, sx, sy, sw, sh, 6);
  ctx.fill();
  ctx.stroke();
  const bookColors = ['#C85A32', '#2D5E82', '#D8B36A', '#6B8E55', '#8C4A6E'];
  for (let shelf = 0; shelf < 3; shelf++) {
    const by = sy + 28 + shelf * (sh * 0.28);
    ctx.fillStyle = '#4E3529';
    ctx.fillRect(sx + 6, by + 42, sw - 12, 8);
    for (let b = 0; b < 5; b++) {
      ctx.fillStyle = bookColors[(shelf * 3 + b) % bookColors.length]!;
      ctx.fillRect(sx + 14 + b * ((sw - 28) / 5), by + 6 + (b % 2) * 6, (sw - 40) / 5, 36 - (b % 2) * 6);
    }
  }

  // Hanging warm pendant lamp centered over the table
  const lampX = width / 2;
  const lampSway = Math.sin(timeSec * 0.9) * 3;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(lampX, 0);
  ctx.lineTo(lampX + lampSway, height * 0.1);
  ctx.stroke();

  // Soft warm light cone over the game table
  const coneGrad = ctx.createRadialGradient(
    lampX + lampSway,
    height * 0.12,
    20,
    lampX,
    height * 0.55,
    width * 0.48,
  );
  coneGrad.addColorStop(0, 'rgba(255, 226, 160, 0.24)');
  coneGrad.addColorStop(0.55, 'rgba(255, 210, 130, 0.08)');
  coneGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = coneGrad;
  ctx.beginPath();
  ctx.moveTo(lampX + lampSway - 65, height * 0.12);
  ctx.lineTo(lampX + lampSway + 65, height * 0.12);
  ctx.lineTo(width * 0.92, height);
  ctx.lineTo(width * 0.08, height);
  ctx.closePath();
  ctx.fill();

  // Lamp shade
  ctx.fillStyle = '#D8A24A';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(lampX + lampSway - 24, height * 0.08);
  ctx.lineTo(lampX + lampSway + 24, height * 0.08);
  ctx.lineTo(lampX + lampSway + 68, height * 0.125);
  ctx.lineTo(lampX + lampSway - 68, height * 0.125);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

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
 * Draws Alex (left) or Maxime (right) physically seated in a chair BEHIND the wooden table,
 * facing each other across the game board with full 2D cartoon animation.
 */
export function drawSeatedCartoonPlayer(
  ctx: RenderContext2D,
  opts: SeatedPlayerOptions,
): void {
  const { x, y, scale, side, expression, isSpeaking, timeSec, reactionIcon } = opts;
  const mouth = clamp(opts.mouthOpen, 0, 1);
  const isAlex = side === 'left';
  const facing = isAlex ? 1 : -1;

  const breatheY = Math.sin(timeSec * 2.2 + (isAlex ? 0 : 1.7)) * 2.5;
  const talkBobY = isSpeaking ? Math.sin(timeSec * 11) * 3.5 * (0.4 + mouth) : 0;
  const leanAngle =
    expression === 'focused'
      ? facing * 0.07
      : expression === 'surprised'
        ? -facing * 0.06
        : facing * 0.02 + Math.sin(timeSec * 1.6) * 0.015;

  const outfitMain = isAlex ? '#C85A32' : '#2D5E82';
  const outfitShade = isAlex ? '#963D1E' : '#1E425E';
  const skinBase = isAlex ? '#F7C9A6' : '#EAB48E';
  const skinShade = isAlex ? '#DFAA84' : '#CF946E';
  const hairColor = isAlex ? '#3B251B' : '#1F242D';

  ctx.save();
  ctx.translate(x, y + breatheY + talkBobY);
  ctx.scale(scale, scale);

  // Wooden chair backrest behind player
  ctx.fillStyle = '#5A3A28';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  traceRoundedRect(ctx, -facing * 125 - 26, -60, 52, 230, 14);
  ctx.fill();
  ctx.stroke();

  // Torso (hoodie / jacket) leaning naturally toward the table
  ctx.save();
  ctx.rotate(leanAngle * 0.5);
  ctx.fillStyle = outfitMain;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-92, 210);
  ctx.quadraticCurveTo(-96, 60, -40, 40);
  ctx.lineTo(40, 40);
  ctx.quadraticCurveTo(96, 60, 92, 210);
  ctx.closePath();
  ctx.fill();

  // Cel shadow on back of torso
  ctx.fillStyle = outfitShade;
  ctx.beginPath();
  ctx.moveTo(-facing * 24, 42);
  ctx.lineTo(-facing * 40, 40);
  ctx.quadraticCurveTo(-facing * 96, 60, -facing * 92, 210);
  ctx.lineTo(-facing * 42, 210);
  ctx.closePath();
  ctx.fill();

  // Re-stroke torso
  ctx.beginPath();
  ctx.moveTo(-92, 210);
  ctx.quadraticCurveTo(-96, 60, -40, 40);
  ctx.lineTo(40, 40);
  ctx.quadraticCurveTo(96, 60, 92, 210);
  ctx.stroke();

  // Collar / hoodie strings
  ctx.strokeStyle = '#FFF3DF';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(facing * 10, 52);
  ctx.lineTo(facing * 14, 96);
  ctx.moveTo(facing * 26, 50);
  ctx.lineTo(facing * 30, 90);
  ctx.stroke();

  // Neck
  ctx.fillStyle = skinShade;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  traceRoundedRect(ctx, -18, 12, 36, 38, 10);
  ctx.fill();
  ctx.stroke();

  // Head group (3/4 view facing across the table!)
  ctx.save();
  ctx.translate(facing * 6, -42);
  ctx.rotate(leanAngle);

  // Back ear
  ctx.fillStyle = skinBase;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(-facing * 44, 6, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Head oval
  ctx.fillStyle = skinBase;
  ctx.beginPath();
  ctx.ellipse(0, 0, 50, 56, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Hair
  ctx.fillStyle = hairColor;
  ctx.beginPath();
  if (isAlex) {
    ctx.moveTo(-52, 4);
    ctx.quadraticCurveTo(-56, -64, -8, -68);
    ctx.quadraticCurveTo(26, -78, 42, -52);
    ctx.quadraticCurveTo(58, -46, 50, -4);
    ctx.quadraticCurveTo(32, -32, 8, -36);
    ctx.quadraticCurveTo(-22, -40, -52, 4);
    ctx.closePath();
  } else {
    ctx.moveTo(-52, 6);
    ctx.quadraticCurveTo(-54, -66, 6, -66);
    ctx.quadraticCurveTo(56, -64, 52, 6);
    ctx.quadraticCurveTo(34, -32, 4, -36);
    ctx.quadraticCurveTo(-28, -36, -52, 6);
    ctx.closePath();
  }
  ctx.fill();
  ctx.stroke();

  // 3/4 view eyes looking across the table toward the board
  const blink = timeSec % 4.0 > 3.88;
  const eyeOffsets = [facing * 6, facing * 30];
  for (const ex of eyeOffsets) {
    if (blink) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(ex - 8, 2);
      ctx.quadraticCurveTo(ex, 8, ex + 8, 2);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.ellipse(ex, 0, 9.5, expression === 'surprised' ? 13 : 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(ex + facing * 3.5, 2, expression === 'surprised' ? 4 : 5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex + facing * 1.5, -1, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Eyebrows
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.8;
  ctx.lineCap = 'round';
  const browY = expression === 'surprised' ? -20 : expression === 'focused' ? -13 : -15;
  ctx.beginPath();
  if (expression === 'focused') {
    ctx.moveTo(facing * -4, browY - 3);
    ctx.lineTo(facing * 16, browY + 3);
    ctx.moveTo(facing * 22, browY + 3);
    ctx.lineTo(facing * 38, browY - 3);
  } else {
    ctx.moveTo(facing * -4, browY);
    ctx.quadraticCurveTo(facing * 6, browY - 5, facing * 16, browY);
    ctx.moveTo(facing * 22, browY);
    ctx.quadraticCurveTo(facing * 30, browY - 5, facing * 38, browY);
  }
  ctx.stroke();

  // Cartoon nose
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(facing * 20, 8);
  ctx.quadraticCurveTo(facing * 28, 14, facing * 19, 18);
  ctx.stroke();

  // Animated cartoon mouth
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  if (mouth > 0.14) {
    const openH = 7 + mouth * 14;
    ctx.fillStyle = '#6E1E22';
    ctx.beginPath();
    ctx.ellipse(facing * 16, 30, 12, openH * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#E06666';
    ctx.beginPath();
    ctx.ellipse(facing * 16, 30 + openH * 0.22, 6, openH * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (expression === 'surprised') {
    ctx.fillStyle = '#6E1E22';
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
 * Draws the wooden game table in perspective right in front of Alex and Maxime,
 * complete with beveled front edge, wood grain, and casual tabletop props (mugs).
 */
export function drawCartoonWoodenTable(
  ctx: RenderContext2D,
  width: number,
  height: number,
  tableTopY: number,
): void {
  ctx.save();

  // Table legs under the table
  ctx.fillStyle = '#382217';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.fillRect(width * 0.1, height * 0.85, 36, height * 0.16);
  ctx.strokeRect(width * 0.1, height * 0.85, 36, height * 0.16);
  ctx.fillRect(width * 0.9 - 36, height * 0.85, 36, height * 0.16);
  ctx.strokeRect(width * 0.9 - 36, height * 0.85, 36, height * 0.16);

  // Tabletop perspective trapezoid
  const topLeftX = width * 0.11;
  const topRightX = width * 0.89;
  const botLeftX = width * 0.01;
  const botRightX = width * 0.99;
  const edgeY = height * 0.93;

  const woodGrad = ctx.createLinearGradient(0, tableTopY, 0, edgeY);
  woodGrad.addColorStop(0, '#7A4E32');
  woodGrad.addColorStop(0.5, '#663E26');
  woodGrad.addColorStop(1, '#4E2E1C');

  ctx.fillStyle = woodGrad;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(topLeftX, tableTopY);
  ctx.lineTo(topRightX, tableTopY);
  ctx.lineTo(botRightX, edgeY);
  ctx.lineTo(botLeftX, edgeY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Front wooden thickness edge
  ctx.fillStyle = '#3D2315';
  ctx.beginPath();
  ctx.moveTo(botLeftX, edgeY);
  ctx.lineTo(botRightX, edgeY);
  ctx.lineTo(botRightX, edgeY + 34);
  ctx.lineTo(botLeftX, edgeY + 34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Subtle cartoon wood plank lines
  ctx.strokeStyle = 'rgba(26, 19, 16, 0.25)';
  ctx.lineWidth = 2;
  for (let i = 1; i <= 4; i++) {
    const t = i / 5;
    const ly = lerp(tableTopY, edgeY, t);
    const lx1 = lerp(topLeftX, botLeftX, t);
    const lx2 = lerp(topRightX, botRightX, t);
    ctx.beginPath();
    ctx.moveTo(lx1 + 12, ly);
    ctx.lineTo(lx2 - 12, ly);
    ctx.stroke();
  }

  // Cute coffee mug on Alex's side of the table
  const mugX = width * 0.15;
  const mugY = tableTopY + (edgeY - tableTopY) * 0.58;
  ctx.fillStyle = '#E8DFD3';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  traceRoundedRect(ctx, mugX - 20, mugY - 24, 40, 44, 8);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(mugX - 20, mugY - 2, 10, Math.PI * 0.5, Math.PI * 1.5);
  ctx.stroke();
  ctx.fillStyle = '#5E3822';
  ctx.beginPath();
  ctx.ellipse(mugX, mugY - 22, 17, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Draws a REAL connected 2-segment 2D cartoon arm from the player's shoulder
 * smoothly reaching to (targetX, targetY) on the board! Never floating or broken.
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
  const cuffColor = isAlex ? '#963D1E' : '#1E425E';
  const skinColor = isAlex ? '#F7C9A6' : '#EAB48E';

  // Smooth elbow bend slightly outward & downward
  const midX = lerp(shoulderX, targetX, 0.48);
  const midY = lerp(shoulderY, targetY, 0.48) + 42;

  ctx.save();
  ctx.globalAlpha *= clamp(reachAlpha, 0, 1);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Soft shadow on tabletop
  ctx.strokeStyle = 'rgba(12, 6, 3, 0.25)';
  ctx.lineWidth = 42;
  ctx.beginPath();
  ctx.moveTo(shoulderX, shoulderY + 14);
  ctx.quadraticCurveTo(midX, midY + 18, targetX, targetY + 12);
  ctx.stroke();

  // Outer ink outline of the cartoon sleeve
  ctx.strokeStyle = INK;
  ctx.lineWidth = 44;
  ctx.beginPath();
  ctx.moveTo(shoulderX, shoulderY);
  ctx.quadraticCurveTo(midX, midY, targetX, targetY);
  ctx.stroke();

  // Inner filled cartoon sleeve
  ctx.strokeStyle = sleeveColor;
  ctx.lineWidth = 36;
  ctx.beginPath();
  ctx.moveTo(shoulderX, shoulderY);
  ctx.quadraticCurveTo(midX, midY, targetX, targetY);
  ctx.stroke();

  // Cuff near wrist
  const cuffX = lerp(midX, targetX, 0.82);
  const cuffY = lerp(midY, targetY, 0.82);
  ctx.fillStyle = cuffColor;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(cuffX, cuffY, 21, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Clean rounded cartoon hand gripping the piece at (targetX, targetY)
  ctx.fillStyle = skinColor;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(targetX, targetY, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Thumb
  ctx.beginPath();
  ctx.arc(targetX + (isAlex ? -12 : 12), targetY + 10, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

/**
 * Draws a clean cartoon speaker nameplate badge at the bottom corners.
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

  // Speech tail pointing toward speaker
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
 * Draws a player's expressive gesturing arm above the table while they speak
 * (when they aren't actively reaching onto a board square).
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
  const gestureX = shoulderX + dir * (115 + (isSpeaking ? Math.sin(timeSec * 6.5) * 18 : 0));
  const gestureY = shoulderY + 38 + (isSpeaking ? Math.cos(timeSec * 8.2) * 16 : Math.sin(timeSec * 1.8) * 4);
  drawConnectedCartoonArm(ctx, shoulderX, shoulderY, gestureX, gestureY, side, 1);
}
