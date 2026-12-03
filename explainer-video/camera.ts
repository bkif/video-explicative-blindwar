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
  readonly whipPan?: boolean;
  readonly impactShake?: number;
}

export interface CameraTransform {
  readonly scale: number;
  readonly offsetX: number;
  readonly offsetY: number;
}

/**
 * High-energy multi-camera rig supporting rapid whip-pans, OTS flips,
 * macro punch-in zooms, subtle handheld micro-shake, and impact shake.
 */
export function computeCameraTransform(
  width: number,
  height: number,
  boardRect: BoardRect,
  shot: CameraShot,
  localFrame: number,
  timeSec: number,
  extraShake = 0,
): CameraTransform {
  const transitionFrames = shot.whipPan ? 7 : 12;
  const transT = easeInOutCubic(clamp(localFrame / transitionFrames, 0, 1));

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

  const scale = lerp(shot.whipPan ? 1.06 : 1.0, targetScale, transT);
  const whipOffsetX = shot.whipPan ? (1 - transT) * (width * 0.14) : 0;
  const focusX = lerp(width / 2, targetX, transT);
  const focusY = lerp(height / 2, targetY, transT);

  // Subtle handheld micro-shake + impact shake
  const microX = Math.sin(timeSec * 2.2) * 3.5;
  const microY = Math.cos(timeSec * 1.9) * 2.8;
  const totalShake = (shot.impactShake ?? 0) * Math.max(0, 1 - localFrame / 14) + extraShake;
  const shakeX = totalShake > 0.01 ? Math.sin(timeSec * 82) * totalShake : 0;
  const shakeY = totalShake > 0.01 ? Math.cos(timeSec * 96) * totalShake * 0.8 : 0;

  return {
    scale,
    offsetX: width / 2 - focusX * scale + whipOffsetX + microX + shakeX,
    offsetY: height / 2 - focusY * scale + microY + shakeY,
  };
}
