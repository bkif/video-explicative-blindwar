export type AspectMode = '16:9' | '9:16';

export interface CanvasGradientLike {
  addColorStop(offset: number, color: string): void;
}

export interface CanvasTextMetricsLike {
  readonly width: number;
}

/**
 * Minimal structural 2D canvas context interface shared between browser
 * HTML5 CanvasRenderingContext2D and Node @napi-rs/canvas SKRSContext2D.
 */
export interface RenderContext2D {
  fillStyle: string | CanvasGradientLike;
  strokeStyle: string | CanvasGradientLike;
  lineWidth: number;
  lineCap: 'butt' | 'round' | 'square';
  lineJoin: 'bevel' | 'round' | 'miter';
  globalAlpha: number;
  font: string;
  textAlign: 'left' | 'right' | 'center' | 'start' | 'end';
  textBaseline: 'top' | 'hanging' | 'middle' | 'alphabetic' | 'ideographic' | 'bottom';
  shadowColor: string;
  shadowBlur: number;
  shadowOffsetX: number;
  shadowOffsetY: number;
  save(): void;
  restore(): void;
  translate(x: number, y: number): void;
  rotate(angle: number): void;
  scale(x: number, y: number): void;
  beginPath(): void;
  closePath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  quadraticCurveTo(cpx: number, cpy: number, x: number, y: number): void;
  bezierCurveTo(cp1x: number, cp1y: number, cp2x: number, cp2y: number, x: number, y: number): void;
  arc(x: number, y: number, radius: number, startAngle: number, endAngle: number, counterclockwise?: boolean): void;
  ellipse(
    x: number,
    y: number,
    radiusX: number,
    radiusY: number,
    rotation: number,
    startAngle: number,
    endAngle: number,
    counterclockwise?: boolean,
  ): void;
  rect(x: number, y: number, w: number, h: number): void;
  clip(): void;
  fill(): void;
  stroke(): void;
  fillRect(x: number, y: number, w: number, h: number): void;
  strokeRect(x: number, y: number, w: number, h: number): void;
  clearRect(x: number, y: number, w: number, h: number): void;
  fillText(text: string, x: number, y: number, maxWidth?: number): void;
  strokeText(text: string, x: number, y: number, maxWidth?: number): void;
  measureText(text: string): CanvasTextMetricsLike;
  createLinearGradient(x0: number, y0: number, x1: number, y1: number): CanvasGradientLike;
  createRadialGradient(
    x0: number,
    y0: number,
    r0: number,
    x1: number,
    y1: number,
    r1: number,
  ): CanvasGradientLike;
  setLineDash(segments: number[]): void;
}

export const TABLETOP_THEME = {
  // Warm walnut/oak wood table
  woodDeep: '#2C1B11',
  woodMid: '#4A2F1E',
  woodWarm: '#66432B',
  woodGrain: 'rgba(28, 16, 8, 0.24)',
  lampGlow: 'rgba(255, 224, 166, 0.22)',
  vignette: 'rgba(10, 6, 4, 0.64)',

  // Physical 9x9 board (wood & slate)
  boardFrame: '#1D1714',
  boardBrass: '#CFA049',
  tileLight: '#E7DAC2',
  tileDark: '#36323A',
  tileBorder: 'rgba(28, 22, 18, 0.28)',

  // Physical pieces & masks
  nearPieceFill: '#F2E7D3',
  nearPieceRim: '#C59234',
  farPieceFill: '#23202A',
  farPieceMask: '#17151C',
  farPieceRim: '#9E7838',

  // Tactical translucent tabletop projections
  scanCyan: '#38BDF8',
  blastAmber: '#F97316',
  blastCrimson: '#EF4444',
  shieldBlue: '#60A5FA',
  throwEmerald: '#34D399',
  provokeViolet: '#C084FC',

  // UI & typography
  goldBright: '#F3CF7A',
  goldRich: '#C9963B',
  obsidianPill: 'rgba(16, 13, 18, 0.90)',
  textLight: '#F8F5EE',
  textSoft: '#D6CEC2',
  inkDark: '#1C1613',
} as const;

export const FONT_DISPLAY = '"Liberation Serif", "DejaVu Serif", Georgia, serif';
export const FONT_SANS = '"Liberation Sans", "DejaVu Sans", system-ui, sans-serif';
export const FONT_MONO = '"Liberation Mono", "DejaVu Sans Mono", monospace';

export function getDimensions(aspectRatio: AspectMode): { width: number; height: number } {
  return aspectRatio === '16:9'
    ? { width: 1920, height: 1080 }
    : { width: 1080, height: 1920 };
}

export function traceRoundedRect(
  ctx: RenderContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export interface TextDrawOptions {
  font: string;
  color: string;
  align?: 'left' | 'center' | 'right';
  baseline?: 'top' | 'middle' | 'alphabetic';
  shadowColor?: string;
  shadowBlur?: number;
  maxWidth?: number;
}

export function drawTextWithShadow(
  ctx: RenderContext2D,
  text: string,
  x: number,
  y: number,
  options: TextDrawOptions,
): void {
  ctx.save();
  ctx.font = options.font;
  ctx.textAlign = options.align ?? 'center';
  ctx.textBaseline = options.baseline ?? 'middle';
  ctx.fillStyle = options.color;
  if (options.shadowColor) {
    ctx.shadowColor = options.shadowColor;
    ctx.shadowBlur = options.shadowBlur ?? 10;
  }
  if (options.maxWidth !== undefined) {
    ctx.fillText(text, x, y, options.maxWidth);
  } else {
    ctx.fillText(text, x, y);
  }
  ctx.restore();
}

function drawCoffeeMugProp(ctx: RenderContext2D, cx: number, cy: number, timeSec: number): void {
  ctx.save();
  ctx.translate(cx, cy);

  // Soft lamp cast shadow
  ctx.fillStyle = 'rgba(12, 7, 4, 0.42)';
  ctx.beginPath();
  ctx.ellipse(10, 12, 54, 52, 0, 0, Math.PI * 2);
  ctx.fill();

  // Mug handle
  ctx.strokeStyle = '#DDD3C2';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(46, 0, 18, -Math.PI * 0.45, Math.PI * 0.45);
  ctx.stroke();

  // Ceramic body rim
  ctx.fillStyle = '#E6DDD0';
  ctx.beginPath();
  ctx.arc(0, 0, 48, 0, Math.PI * 2);
  ctx.fill();

  // Coffee surface
  const coffeeGrad = ctx.createRadialGradient(-10, -10, 4, 0, 0, 38);
  coffeeGrad.addColorStop(0, '#4B2A14');
  coffeeGrad.addColorStop(1, '#1E1008');
  ctx.fillStyle = coffeeGrad;
  ctx.beginPath();
  ctx.arc(0, 0, 39, 0, Math.PI * 2);
  ctx.fill();

  // Subtle warm steam wisp
  ctx.strokeStyle = 'rgba(255, 248, 236, 0.14)';
  ctx.lineWidth = 3;
  const drift = Math.sin(timeSec * 1.4) * 6;
  ctx.beginPath();
  ctx.moveTo(-10, -4);
  ctx.quadraticCurveTo(-18 + drift, -22, -6 - drift * 0.5, -38);
  ctx.stroke();

  ctx.restore();
}

function drawDeductionNotepadProp(ctx: RenderContext2D, x: number, y: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(0.08);

  // Cast shadow
  ctx.fillStyle = 'rgba(12, 7, 4, 0.4)';
  traceRoundedRect(ctx, 8, 10, 152, 198, 6);
  ctx.fill();

  // Paper pad
  traceRoundedRect(ctx, 0, 0, 152, 198, 6);
  ctx.fillStyle = '#F3EAD8';
  ctx.fill();
  ctx.strokeStyle = '#C9BBA0';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Top binding strip
  ctx.fillStyle = '#2B2420';
  ctx.fillRect(0, 0, 152, 20);

  // Ruled lines & deduction marks
  ctx.strokeStyle = 'rgba(120, 105, 86, 0.25)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 6; i++) {
    const ly = 44 + i * 24;
    ctx.beginPath();
    ctx.moveTo(14, ly);
    ctx.lineTo(138, ly);
    ctx.stroke();
  }

  ctx.fillStyle = '#4A3F35';
  ctx.font = `700 11px ${FONT_MONO}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('NOTES DE DÉDUCTION', 14, 32);
  ctx.fillText('D7 = Révélateur ?', 14, 62);
  ctx.fillText('F6 = Bombardier !', 14, 86);
  ctx.fillText('C5 = Provocateur', 14, 110);

  // Wooden pencil resting beside pad
  ctx.translate(166, 26);
  ctx.rotate(-0.14);
  ctx.fillStyle = '#D99B38';
  ctx.fillRect(0, 0, 10, 132);
  ctx.fillStyle = '#26211E';
  ctx.beginPath();
  ctx.moveTo(0, 132);
  ctx.lineTo(5, 148);
  ctx.lineTo(10, 132);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawGameBoxLidProp(ctx: RenderContext2D, x: number, y: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.07);

  // Box shadow
  ctx.fillStyle = 'rgba(10, 6, 4, 0.5)';
  traceRoundedRect(ctx, 10, 14, 210, 265, 12);
  ctx.fill();

  // Matte-black box lid
  traceRoundedRect(ctx, 0, 0, 210, 265, 12);
  const lidGrad = ctx.createLinearGradient(0, 0, 210, 265);
  lidGrad.addColorStop(0, '#1D1A21');
  lidGrad.addColorStop(1, '#0F0D12');
  ctx.fillStyle = lidGrad;
  ctx.fill();

  // Brushed-gold inner trim
  traceRoundedRect(ctx, 10, 10, 190, 245, 8);
  ctx.strokeStyle = TABLETOP_THEME.boardBrass;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Minimalist mask emblem on box lid
  ctx.strokeStyle = TABLETOP_THEME.goldBright;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(105, 62);
  ctx.quadraticCurveTo(72, 66, 62, 92);
  ctx.quadraticCurveTo(74, 112, 105, 106);
  ctx.quadraticCurveTo(136, 112, 148, 92);
  ctx.quadraticCurveTo(138, 66, 105, 62);
  ctx.stroke();

  drawTextWithShadow(ctx, 'BLIND WAR', 105, 152, {
    font: `700 24px ${FONT_DISPLAY}`,
    color: TABLETOP_THEME.goldBright,
  });
  drawTextWithShadow(ctx, 'MHLGAMES', 105, 184, {
    font: `700 12px ${FONT_MONO}`,
    color: TABLETOP_THEME.textSoft,
  });
  drawTextWithShadow(ctx, '9×9 · DÉDUCTION', 105, 224, {
    font: `600 11px ${FONT_MONO}`,
    color: 'rgba(207, 160, 73, 0.8)',
  });

  ctx.restore();
}

/**
 * Draws the warm walnut/oak real-life tabletop environment with overhead lamp pool,
 * soft vignette, and tactile table props (box lid, coffee mug, deduction notepad).
 */
export function drawTabletopEnvironment(
  ctx: RenderContext2D,
  width: number,
  height: number,
  isVertical: boolean,
  timeSec: number,
): void {
  // Base walnut wood gradient
  const woodGrad = ctx.createLinearGradient(0, 0, width, height);
  woodGrad.addColorStop(0, TABLETOP_THEME.woodDeep);
  woodGrad.addColorStop(0.45, TABLETOP_THEME.woodMid);
  woodGrad.addColorStop(0.75, TABLETOP_THEME.woodWarm);
  woodGrad.addColorStop(1, TABLETOP_THEME.woodDeep);
  ctx.fillStyle = woodGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle horizontal wood planks & organic grain lines
  const plankCount = isVertical ? 14 : 9;
  const plankH = height / plankCount;
  ctx.save();
  for (let p = 0; p < plankCount; p++) {
    const py = p * plankH;
    ctx.strokeStyle = 'rgba(18, 10, 5, 0.32)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, py);
    ctx.lineTo(width, py);
    ctx.stroke();

    // Fine wood grain fibers
    ctx.strokeStyle = TABLETOP_THEME.woodGrain;
    ctx.lineWidth = 1.2;
    for (let g = 0; g < 3; g++) {
      const gy = py + plankH * (0.22 + g * 0.28);
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(
        width * 0.33,
        gy - 8 + ((p + g) % 3) * 5,
        width * 0.66,
        gy + 8 - ((p + g) % 2) * 6,
        width,
        gy,
      );
      ctx.stroke();
    }
  }
  ctx.restore();

  // Table props placed cleanly at margins so they never overlap the 9x9 board
  if (!isVertical) {
    drawGameBoxLidProp(ctx, 52, 165);
    drawCoffeeMugProp(ctx, 164, 790, timeSec);
    drawDeductionNotepadProp(ctx, width - 235, 680);
  } else {
    drawCoffeeMugProp(ctx, 94, 1465, timeSec);
    drawDeductionNotepadProp(ctx, width - 210, 1345);
  }

  // Warm overhead tabletop lamp pool
  const lamp = ctx.createRadialGradient(
    width * 0.5,
    height * 0.45,
    40,
    width * 0.5,
    height * 0.45,
    Math.max(width, height) * 0.58,
  );
  lamp.addColorStop(0, TABLETOP_THEME.lampGlow);
  lamp.addColorStop(0.65, 'rgba(255, 220, 160, 0.04)');
  lamp.addColorStop(1, TABLETOP_THEME.vignette);
  ctx.fillStyle = lamp;
  ctx.fillRect(0, 0, width, height);
}
