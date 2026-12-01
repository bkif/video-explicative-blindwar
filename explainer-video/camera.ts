import { BoardRect, boardSquareCenter, clamp, easeInOutCubic, lerp } from './primitives';

export type CameraMode =
  | 'two-shot'
  | 'ots-near'
  | 'ots-far'
  | 'macro-board'
  | 'split-reaction';

export interface CameraShot {
  readonly mode: CameraMode;
  readonly focusCell?: readonly [number, number];
  readonly zoom: number;
  readonly transitionFrames: number;
}

export interface CameraTransform {
  readonly scale: number;
  readonly offsetX: number;
  readonly offsetY: number;
  readonly tiltRad: number;
}

/**
 * Computes smooth multi-camera transform (pan, zoom, subtle handheld micro-motion,
 * and optional impact shake) centered around the 9x9 board or focusCell.
 */
export function computeCameraTransform(
  width: number,
  height: number,
  boardRect: BoardRect,
  shot: CameraShot,
  localFrame: number,
  timeSec: number,
  impactShake = 0,
): CameraTransform {
  const transT = easeInOutCubic(
    clamp(localFrame / Math.max(1, shot.transitionFrames), 0, 1),
  );

  let targetX = width / 2;
  let targetY = height / 2;
  const targetScale = shot.zoom;

  if (shot.focusCell) {
    const pos = boardSquareCenter(boardRect, shot.focusCell[0], shot.focusCell[1]);
    targetX = pos.cx;
    targetY = pos.cy;
  } else if (shot.mode === 'ots-near') {
    targetY = boardRect.y + boardRect.size * 0.56;
  } else if (shot.mode === 'ots-far') {
    targetY = boardRect.y + boardRect.size * 0.44;
  }

  const scale = lerp(1.0, targetScale, transT);
  const focusX = lerp(width / 2, targetX, transT);
  const focusY = lerp(height / 2, targetY, transT);

  // Subtle handheld camera micro-motion (organic breathing)
  const driftX = Math.sin(timeSec * 1.15) * 4.5 + Math.cos(timeSec * 0.65) * 2.5;
  const driftY = Math.cos(timeSec * 0.95) * 3.5;
  const shakeX = impactShake > 0.01 ? Math.sin(timeSec * 72) * impactShake : 0;
  const shakeY = impactShake > 0.01 ? Math.cos(timeSec * 88) * impactShake * 0.8 : 0;

  return {
    scale,
    offsetX: width / 2 - focusX * scale + driftX + shakeX,
    offsetY: height / 2 - focusY * scale + driftY + shakeY,
    tiltRad: Math.sin(timeSec * 0.7) * 0.004,
  };
}
