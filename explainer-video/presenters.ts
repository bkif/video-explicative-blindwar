import { clamp } from './primitives';
import {
  FONT_MONO,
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

/**
 * Renders a realistically proportioned human presenter seated at the wooden table
 * with voice-driven jaw/lip-sync, subtle head nods, eye tracking, and expressions.
 */
export function drawHumanPresenter(
  ctx: RenderContext2D,
  opts: PresenterRenderOptions,
): void {
  const { cx, cy, scale, presenter, expression, isSpeaking, lookAt, timeSec } = opts;
  const mouth = clamp(opts.mouthOpen, 0, 1);
  const isAlex = presenter === 'alex';

  const nodY = isSpeaking ? Math.sin(timeSec * 9.5) * 3.5 * (0.4 + mouth) : Math.sin(timeSec * 1.4) * 1.2;
  const leanTilt = expression === 'focused' ? (isAlex ? 0.04 : -0.04) : Math.sin(timeSec * 1.8) * 0.015;
  const accent = isAlex ? TABLETOP_THEME.goldBright : TABLETOP_THEME.scanCyan;

  ctx.save();
  ctx.translate(cx, cy + nodY);
  ctx.scale(scale, scale);

  // Soft studio rim halo behind active speaker
  if (isSpeaking) {
    const glow = ctx.createRadialGradient(0, -10, 12, 0, -10, 125);
    glow.addColorStop(0, isAlex ? 'rgba(243, 207, 122, 0.22)' : 'rgba(56, 189, 248, 0.22)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, -10, 125, 0, Math.PI * 2);
    ctx.fill();
  }

  // Torso / casual knit sweater & shirt collar
  ctx.save();
  const shirtGrad = ctx.createLinearGradient(-85, 30, 85, 130);
  if (isAlex) {
    shirtGrad.addColorStop(0, '#364958');
    shirtGrad.addColorStop(1, '#1E293B');
  } else {
    shirtGrad.addColorStop(0, '#4A3138');
    shirtGrad.addColorStop(1, '#26171B');
  }
  ctx.fillStyle = shirtGrad;
  ctx.beginPath();
  ctx.moveTo(-88, 128);
  ctx.quadraticCurveTo(-82, 54, -36, 44);
  ctx.lineTo(36, 44);
  ctx.quadraticCurveTo(82, 54, 88, 128);
  ctx.closePath();
  ctx.fill();

  // Neck
  ctx.fillStyle = isAlex ? '#D6A484' : '#C99677';
  traceRoundedRect(ctx, -18, 22, 36, 32, 10);
  ctx.fill();
  ctx.restore();

  // Head group with subtle tilt
  ctx.save();
  ctx.rotate(leanTilt);

  // Ears
  const skinLight = isAlex ? '#ECC2A4' : '#E0B294';
  const skinShadow = isAlex ? '#CFA07E' : '#C28F6E';
  ctx.fillStyle = skinShadow;
  ctx.beginPath();
  ctx.ellipse(-44, -14, 8, 14, 0, 0, Math.PI * 2);
  ctx.ellipse(44, -14, 8, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  // Natural oval face with warm key-light shading
  const faceGrad = ctx.createLinearGradient(-44, -68, 44, 38);
  faceGrad.addColorStop(0, skinLight);
  faceGrad.addColorStop(1, skinShadow);
  ctx.fillStyle = faceGrad;
  ctx.strokeStyle = 'rgba(55, 32, 18, 0.35)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(0, -16, 44, 54, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Hair (Alex: textured dark brown swept hair; Maxime: short dark wavy hair + light beard)
  ctx.fillStyle = isAlex ? '#2A1D16' : '#1E1B1A';
  ctx.beginPath();
  ctx.arc(0, -34, 46, Math.PI * 0.96, Math.PI * 2.04);
  ctx.quadraticCurveTo(38, -52, 14, -56);
  ctx.quadraticCurveTo(-18, -62, -44, -34);
  ctx.closePath();
  ctx.fill();

  if (!isAlex) {
    // Subtle groomed stubble on Maxime's jawline
    ctx.fillStyle = 'rgba(30, 24, 22, 0.14)';
    ctx.beginPath();
    ctx.arc(0, 6, 34, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.fill();
  }

  // Eyes tracking board or camera
  const gazeY = lookAt === 'board' ? 3 : 0;
  const eyeOpen = expression === 'surprised' ? 8.5 : 6.2;

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.ellipse(-16, -20, 9, eyeOpen, 0, 0, Math.PI * 2);
  ctx.ellipse(16, -20, 9, eyeOpen, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#1E1A18';
  ctx.beginPath();
  ctx.arc(-16, -20 + gazeY, 3.6, 0, Math.PI * 2);
  ctx.arc(16, -20 + gazeY, 3.6, 0, Math.PI * 2);
  ctx.fill();

  // Eyebrows by expression
  ctx.strokeStyle = '#241914';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (expression === 'surprised') {
    ctx.moveTo(-26, -34);
    ctx.quadraticCurveTo(-16, -40, -6, -34);
    ctx.moveTo(6, -34);
    ctx.quadraticCurveTo(16, -40, 26, -34);
  } else if (expression === 'focused') {
    ctx.moveTo(-26, -33);
    ctx.lineTo(-6, -29);
    ctx.moveTo(26, -33);
    ctx.lineTo(6, -29);
  } else if (expression === 'confident') {
    ctx.moveTo(-26, -32);
    ctx.lineTo(-6, -33);
    ctx.moveTo(6, -31);
    ctx.lineTo(26, -36);
  } else {
    ctx.moveTo(-25, -32);
    ctx.lineTo(-7, -32);
    ctx.moveTo(7, -32);
    ctx.lineTo(25, -32);
  }
  ctx.stroke();

  // Nose bridge
  ctx.strokeStyle = 'rgba(120, 74, 48, 0.45)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(-3, -2);
  ctx.lineTo(3, -1);
  ctx.stroke();

  // Audio-driven lip/jaw animation
  if (mouth > 0.08 || expression === 'surprised') {
    const openH = Math.max(expression === 'surprised' ? 8 : 3, mouth * 13);
    ctx.fillStyle = '#6B2424';
    ctx.strokeStyle = '#4A1F1F';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 14, 12, openH, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Upper teeth hint
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(-7, 14 - openH * 0.72, 14, Math.min(4, openH * 0.45));
  } else {
    ctx.strokeStyle = '#5C2C26';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-12, 14);
    ctx.quadraticCurveTo(0, expression === 'confident' ? 21 : 17, 12, 13);
    ctx.stroke();
  }

  ctx.restore();

  // Minimalist speaker nameplate badge
  const pillW = 104;
  const pillH = 24;
  traceRoundedRect(ctx, -pillW / 2, 92, pillW, pillH, 12);
  ctx.fillStyle = isSpeaking ? accent : 'rgba(14, 11, 10, 0.88)';
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.fillStyle = isSpeaking ? '#120E0C' : accent;
  ctx.font = `700 12px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(isAlex ? 'ALEX' : 'MAXIME', 0, 92 + pillH / 2 + 0.5);

  ctx.restore();
}

/**
 * Draws a physical folding privacy screen on the wooden table during secret army setup.
 */
export function drawFoldingPrivacyScreen(
  ctx: RenderContext2D,
  cx: number,
  cy: number,
  width: number,
  openT: number,
): void {
  const t = clamp(openT, 0, 1);
  if (t <= 0.02) return;
  const h = 38 * t;

  ctx.save();
  ctx.globalAlpha = t;
  traceRoundedRect(ctx, cx - width / 2, cy - h / 2, width, h, 8);
  ctx.fillStyle = '#1B1615';
  ctx.fill();
  ctx.strokeStyle = TABLETOP_THEME.boardBrass;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = TABLETOP_THEME.goldBright;
  ctx.font = `700 12px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PARAVENT SECRET · 16 PIÈCES MAX', cx, cy + 0.5);
  ctx.restore();
}
