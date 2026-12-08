import { clamp } from './primitives';
import {
  FONT_DISPLAY,
  RenderContext2D,
  TABLETOP_THEME,
  traceRoundedRect,
} from './theme';

export type PresenterId = 'alex' | 'maxime';
export type PresenterExpression = 'neutral' | 'confident' | 'surprised' | 'focused';

export interface PresenterRenderOptions {
  readonly cx: number;
  readonly cy: number;
  readonly scale: number;
  readonly presenter: PresenterId;
  readonly expression: PresenterExpression;
  readonly mouthOpen: number; // 0..1 driven by live PCM RMS envelope
  readonly isSpeaking: boolean;
  readonly lookAt: 'camera' | 'board';
  readonly timeSec: number;
}

const INK = '#1A1310';

/**
 * Renders an expressive 2D cartoon player (Alex on the left, Maxime on the right)
 * seated naturally at the game table with bold ink outlines, cel-shading,
 * animated eyebrows, eye-tracking toward the board, and live cartoon lip-sync.
 */
export function drawHumanPresenter(
  ctx: RenderContext2D,
  opts: PresenterRenderOptions,
): void {
  const { cx, cy, scale, presenter, expression, isSpeaking, lookAt, timeSec } = opts;
  const mouth = clamp(opts.mouthOpen, 0, 1);
  const isAlex = presenter === 'alex';
  const facing = isAlex ? 1 : -1; // Alex faces right toward board, Maxime faces left

  const bounceY = isSpeaking
    ? Math.sin(timeSec * 10) * 4 * (0.35 + mouth)
    : Math.sin(timeSec * 1.8) * 1.6;
  const headTilt =
    expression === 'focused'
      ? facing * 0.06
      : expression === 'surprised'
        ? -facing * 0.05
        : Math.sin(timeSec * 2.1) * 0.025;

  const accent = isAlex ? '#F3CF7A' : '#52C4F7';
  const outfitMain = isAlex ? '#C85A32' : '#2D5E82';
  const outfitShadow = isAlex ? '#963D1E' : '#1E425E';
  const skinBase = isAlex ? '#F7C9A6' : '#EAB48E';
  const skinShade = isAlex ? '#DFAA84' : '#CF946E';
  const hairColor = isAlex ? '#3B251B' : '#1F242D';

  ctx.save();
  ctx.translate(cx, cy + bounceY);
  ctx.scale(scale, scale);

  // Clean cartoon circular tabletop portrait/seat backdrop so character is grounded
  ctx.save();
  ctx.fillStyle = isSpeaking ? 'rgba(26, 19, 16, 0.92)' : 'rgba(20, 15, 13, 0.78)';
  ctx.strokeStyle = isSpeaking ? accent : 'rgba(216, 179, 106, 0.45)';
  ctx.lineWidth = isSpeaking ? 4.5 : 2.5;
  ctx.beginPath();
  ctx.arc(0, 10, 118, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Clip character cleanly inside the circular cartoon frame (with head popping slightly out top!)
  ctx.beginPath();
  ctx.arc(0, 10, 114, 0, Math.PI * 2);
  ctx.rect(-140, -160, 280, 170);
  ctx.clip();

  // Warm indoor studio glow behind active speaker
  if (isSpeaking) {
    const glow = ctx.createRadialGradient(0, -10, 10, 0, -10, 110);
    glow.addColorStop(0, isAlex ? 'rgba(243, 207, 122, 0.34)' : 'rgba(82, 196, 247, 0.32)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 10, 112, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cartoon hoodie / jacket torso with cel-shading & bold ink outline
  ctx.fillStyle = outfitMain;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(-88, 132);
  ctx.quadraticCurveTo(-82, 54, -36, 42);
  ctx.lineTo(36, 42);
  ctx.quadraticCurveTo(82, 54, 88, 132);
  ctx.closePath();
  ctx.fill();

  // Cel shadow on far shoulder
  ctx.fillStyle = outfitShadow;
  ctx.beginPath();
  ctx.moveTo(-facing * 20, 44);
  ctx.lineTo(-facing * 36, 42);
  ctx.quadraticCurveTo(-facing * 82, 54, -facing * 88, 132);
  ctx.lineTo(-facing * 35, 132);
  ctx.closePath();
  ctx.fill();

  // Re-stroke torso outline cleanly
  ctx.beginPath();
  ctx.moveTo(-88, 132);
  ctx.quadraticCurveTo(-82, 54, -36, 42);
  ctx.lineTo(36, 42);
  ctx.quadraticCurveTo(82, 54, 88, 132);
  ctx.stroke();

  // Hoodie collar / drawstrings
  ctx.strokeStyle = '#FFF3DF';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-14, 52);
  ctx.lineTo(-16, 86);
  ctx.moveTo(14, 52);
  ctx.lineTo(16, 86);
  ctx.stroke();

  // Neck
  ctx.fillStyle = skinShade;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  traceRoundedRect(ctx, -16, 20, 32, 32, 10);
  ctx.fill();
  ctx.stroke();

  // Head group
  ctx.save();
  ctx.rotate(headTilt);

  // Cartoon ears
  ctx.fillStyle = skinBase;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(-44, -10, 11, 0, Math.PI * 2);
  ctx.arc(44, -10, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Rounded cartoon head
  ctx.fillStyle = skinBase;
  ctx.beginPath();
  ctx.ellipse(0, -16, 46, 52, 0, 0, Math.PI * 2);
  ctx.fill();

  // Soft cartoon cheek blush
  ctx.fillStyle = 'rgba(235, 115, 95, 0.22)';
  ctx.beginPath();
  ctx.ellipse(-24, 0, 9, 5, 0, 0, Math.PI * 2);
  ctx.ellipse(24, 0, 9, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Head outline
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.ellipse(0, -16, 46, 52, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Cartoon hair
  ctx.fillStyle = hairColor;
  ctx.beginPath();
  if (isAlex) {
    // Tousled energetic cartoon quiff
    ctx.moveTo(-48, -18);
    ctx.quadraticCurveTo(-52, -74, -6, -78);
    ctx.quadraticCurveTo(22, -88, 36, -66);
    ctx.quadraticCurveTo(54, -62, 48, -18);
    ctx.quadraticCurveTo(36, -42, 16, -46);
    ctx.quadraticCurveTo(-12, -52, -32, -38);
    ctx.closePath();
  } else {
    // Sleek swooped cartoon hair
    ctx.moveTo(-48, -14);
    ctx.quadraticCurveTo(-50, -76, 4, -76);
    ctx.quadraticCurveTo(52, -74, 48, -14);
    ctx.quadraticCurveTo(34, -44, 6, -48);
    ctx.quadraticCurveTo(-24, -48, -48, -14);
    ctx.closePath();
  }
  ctx.fill();
  ctx.stroke();

  // Expressive cartoon eyes
  const lookShiftX = lookAt === 'board' ? facing * 5 : 0;
  const blinkCycle = timeSec % 4.2;
  const isBlinking = blinkCycle > 4.08;

  for (const ex of [-17, 17]) {
    if (isBlinking) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ex - 9, -16);
      ctx.quadraticCurveTo(ex, -11, ex + 9, -16);
      ctx.stroke();
    } else {
      // White sclera
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(ex, -16, 10, expression === 'surprised' ? 13 : 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Pupil
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(ex + lookShiftX, -15, expression === 'surprised' ? 4 : 5.2, 0, Math.PI * 2);
      ctx.fill();

      // Cartoon eye sparkle
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex + lookShiftX - 2, -18, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Expressive eyebrows
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  const browY = expression === 'surprised' ? -35 : expression === 'focused' ? -29 : -31;
  ctx.beginPath();
  if (expression === 'focused') {
    ctx.moveTo(-28, browY - 2);
    ctx.lineTo(-8, browY + 3);
    ctx.moveTo(28, browY - 2);
    ctx.lineTo(8, browY + 3);
  } else if (expression === 'surprised') {
    ctx.moveTo(-27, browY + 2);
    ctx.quadraticCurveTo(-17, browY - 6, -8, browY + 2);
    ctx.moveTo(8, browY + 2);
    ctx.quadraticCurveTo(17, browY - 6, 27, browY + 2);
  } else {
    ctx.moveTo(-27, browY);
    ctx.quadraticCurveTo(-17, browY - 4, -8, browY);
    ctx.moveTo(8, browY);
    ctx.quadraticCurveTo(17, browY - 4, 27, browY);
  }
  ctx.stroke();

  // Simple cute cartoon nose
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(facing * 2, -6);
  ctx.quadraticCurveTo(facing * 8, 0, facing * 2, 4);
  ctx.stroke();

  // Animated cartoon mouth (live lip-sync!)
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  if (mouth > 0.14) {
    const openH = 6 + mouth * 13;
    ctx.fillStyle = '#6E1E22';
    ctx.beginPath();
    ctx.ellipse(0, 16, 13, openH * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cute cartoon tongue
    ctx.fillStyle = '#E06666';
    ctx.beginPath();
    ctx.ellipse(0, 16 + openH * 0.25, 7, openH * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (expression === 'surprised') {
    ctx.fillStyle = '#6E1E22';
    ctx.beginPath();
    ctx.ellipse(0, 17, 7, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(-13, 14);
    ctx.quadraticCurveTo(0, expression === 'confident' ? 23 : 17, 13, 14);
    ctx.stroke();
  }

  ctx.restore(); // end head
  ctx.restore(); // end circular frame

  // Clean cartoon nameplate pill at bottom of portrait
  const pillW = 136;
  const pillH = 32;
  traceRoundedRect(ctx, -pillW / 2, 108, pillW, pillH, 16);
  ctx.fillStyle = isSpeaking ? accent : '#221A17';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = isSpeaking ? '#1A1310' : TABLETOP_THEME.textLight;
  ctx.font = `800 15px ${FONT_DISPLAY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(isAlex ? 'ALEX' : 'MAXIME', 0, 124);

  ctx.restore();
}
