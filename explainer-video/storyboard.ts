import type { CameraShot } from './camera';
import type { PresenterExpression, PresenterId } from './presenters';
import { clamp } from './primitives';
import { SubtitleCue, splitTurnIntoCues } from './subtitles';

export type { CameraShot, PresenterExpression, PresenterId, SubtitleCue };

export const VIDEO_FPS = 30;
export const MAX_TRAILER_SECONDS = 20.0;
export const MAX_TRAILER_FRAMES = Math.round(MAX_TRAILER_SECONDS * VIDEO_FPS); // 600 frames

export type FoleyCueId =
  | 'whip-slam'
  | 'mask-snap'
  | 'combo-1'
  | 'combo-2'
  | 'final-capture';

export interface BoardAction {
  readonly kind: 'cold-hook' | 'bluff-announce' | 'combo-1' | 'combo-2' | 'final-capture';
}

export interface ActionBeat {
  readonly id: string;
  readonly speaker: PresenterId;
  readonly expression: PresenterExpression;
  readonly listenerExpression: PresenterExpression;
  readonly text: string;
  readonly rate: string;
  readonly pitch: string;
  readonly camera: CameraShot;
  readonly boardActions: readonly BoardAction[];
  readonly sfxCue: FoleyCueId;
  readonly defaultSec: number;
  readonly highlightWords: readonly string[];
}

export interface ResolvedBeat {
  readonly id: string;
  readonly speaker: PresenterId;
  readonly expression: PresenterExpression;
  readonly listenerExpression: PresenterExpression;
  readonly text: string;
  readonly camera: CameraShot;
  readonly boardActions: readonly BoardAction[];
  readonly sfxCue: FoleyCueId;
  readonly startFrame: number;
  readonly durationFrames: number;
  readonly spokenDurationSec: number;
  readonly cues: readonly SubtitleCue[];
}

export interface ResolvedTimeline {
  readonly fps: number;
  readonly totalFrames: number;
  readonly durationSec: number;
  readonly turns: readonly ResolvedBeat[];
  readonly beats: readonly ResolvedBeat[];
  readonly speakerEnvelopes: {
    readonly alex: readonly number[];
    readonly maxime: readonly number[];
  };
  readonly masterAudioPath: string;
  readonly srtPath: string;
}

export const ACTION_BEATS: readonly ActionBeat[] = [
  {
    id: '01-alex',
    speaker: 'alex',
    expression: 'confident',
    listenerExpression: 'focused',
    text: 'Sur ce plateau neuf par neuf, aucune pièce ennemie ne montre son vrai visage.',
    rate: '+12%',
    pitch: '+1Hz',
    camera: { mode: 'two-shot', zoom: 1.04, whipPan: true, impactShake: 8 },
    boardActions: [{ kind: 'cold-hook' }],
    sfxCue: 'whip-slam',
    defaultSec: 3.4,
    highlightWords: ['neuf par neuf', 'vrai visage'],
  },
  {
    id: '02-maxime',
    speaker: 'maxime',
    expression: 'focused',
    listenerExpression: 'confident',
    text: 'Tu annonces tes capacités à voix haute, mais le masque reste fermé. À toi de déduire !',
    rate: '+12%',
    pitch: '+2Hz',
    camera: { mode: 'ots-near', zoom: 1.1, whipPan: true },
    boardActions: [{ kind: 'bluff-announce' }],
    sfxCue: 'mask-snap',
    defaultSec: 3.6,
    highlightWords: ['capacités', 'masque reste fermé', 'déduire'],
  },
  {
    id: '03-alex',
    speaker: 'alex',
    expression: 'confident',
    listenerExpression: 'surprised',
    text: 'Révélateur scanne en trois par trois, Builder pose un mur, Phantom le traverse, Bombardier frappe en croix !',
    rate: '+13%',
    pitch: '+1Hz',
    camera: { mode: 'macro-board', focusCell: [4, 3], zoom: 1.16, whipPan: true, impactShake: 9 },
    boardActions: [{ kind: 'combo-1' }],
    sfxCue: 'combo-1',
    defaultSec: 4.5,
    highlightWords: ['Révélateur', 'Builder', 'Phantom', 'Bombardier'],
  },
  {
    id: '04-maxime',
    speaker: 'maxime',
    expression: 'surprised',
    listenerExpression: 'confident',
    text: "Bodybuilder lance un allié, le bouclier du Gardien encaisse, Provocateur détourne l'attaque !",
    rate: '+13%',
    pitch: '+3Hz',
    camera: { mode: 'split-reaction', focusCell: [5, 4], zoom: 1.12, whipPan: true, impactShake: 7 },
    boardActions: [{ kind: 'combo-2' }],
    sfxCue: 'combo-2',
    defaultSec: 4.1,
    highlightWords: ['Bodybuilder', 'Gardien', 'Provocateur'],
  },
  {
    id: '05-alex',
    speaker: 'alex',
    expression: 'confident',
    listenerExpression: 'focused',
    text: "Capture toute l'armée adverse. Blind War, par MHLGames !",
    rate: '+10%',
    pitch: '+0Hz',
    camera: { mode: 'two-shot', zoom: 1.0, whipPan: false, impactShake: 10 },
    boardActions: [{ kind: 'final-capture' }],
    sfxCue: 'final-capture',
    defaultSec: 3.2,
    highlightWords: ["toute l'armée", 'Blind War', 'MHLGames'],
  },
] as const;

/**
 * Resolves the 5-beat action timeline while strictly enforcing durationSec <= 20.0s.
 * Automatically compresses inter-line gaps if voice clips run tight.
 */
export function resolveActionTimeline(
  measuredDurationsById: Readonly<Record<string, number>>,
  options: {
    fps?: number;
    speakerEnvelopes?: { readonly alex: readonly number[]; readonly maxime: readonly number[] };
    masterAudioPath?: string;
    srtPath?: string;
  } = {},
): ResolvedTimeline {
  const fps = options.fps ?? VIDEO_FPS;
  const masterAudioPath = options.masterAudioPath ?? '/blind-war-promo-audio.mp3';
  const srtPath = options.srtPath ?? '/blind-war-promo.srt';

  const rawSpoken = ACTION_BEATS.map((b) => {
    const m = measuredDurationsById[b.id];
    return typeof m === 'number' && Number.isFinite(m) && m > 0 ? m : b.defaultSec;
  });

  const sumSpoken = rawSpoken.reduce((acc, s) => acc + s, 0);
  // Fit all 5 beats + snappy gaps strictly within MAX_TRAILER_SECONDS (20.0s)
  const remainingBudget = Math.max(0, MAX_TRAILER_SECONDS - 0.1 - sumSpoken);
  const gapPerBeat = Math.min(0.18, remainingBudget / ACTION_BEATS.length);
  const scaleFactor = sumSpoken > MAX_TRAILER_SECONDS - 0.1
    ? (MAX_TRAILER_SECONDS - 0.1) / sumSpoken
    : 1;

  let cursorFrame = 0;
  const beats: ResolvedBeat[] = ACTION_BEATS.map((spec, idx) => {
    const spokenSec = rawSpoken[idx]! * scaleFactor;
    const beatSec = spokenSec + gapPerBeat;
    const isLast = idx === ACTION_BEATS.length - 1;
    const maxRemainingFrames = Math.max(1, MAX_TRAILER_FRAMES - cursorFrame);
    const durationFrames = isLast
      ? Math.min(maxRemainingFrames, Math.max(15, Math.round(beatSec * fps)))
      : Math.min(maxRemainingFrames, Math.max(15, Math.round(beatSec * fps)));

    const startSec = cursorFrame / fps;
    const cues = splitTurnIntoCues(
      spec.text,
      spec.speaker,
      startSec,
      Math.min(spokenSec, durationFrames / fps),
      spec.highlightWords,
    );

    const resolved: ResolvedBeat = {
      id: spec.id,
      speaker: spec.speaker,
      expression: spec.expression,
      listenerExpression: spec.listenerExpression,
      text: spec.text,
      camera: spec.camera,
      boardActions: spec.boardActions,
      sfxCue: spec.sfxCue,
      startFrame: cursorFrame,
      durationFrames,
      spokenDurationSec: spokenSec,
      cues,
    };
    cursorFrame += durationFrames;
    return resolved;
  });

  const totalFrames = Math.min(MAX_TRAILER_FRAMES, cursorFrame);
  const durationSec = Number((totalFrames / fps).toFixed(3));

  const makeSyntheticEnvelope = (targetSpeaker: PresenterId): number[] =>
    Array.from({ length: totalFrames }, (_, f) => {
      const b = beats.find(
        (beat) =>
          beat.speaker === targetSpeaker &&
          f >= beat.startFrame &&
          f < beat.startFrame + Math.floor(beat.spokenDurationSec * fps),
      );
      if (!b) return 0;
      return 0.36 + 0.54 * Math.abs(Math.sin(f * 0.72));
    });

  const speakerEnvelopes = options.speakerEnvelopes ?? {
    alex: makeSyntheticEnvelope('alex'),
    maxime: makeSyntheticEnvelope('maxime'),
  };

  return {
    fps,
    totalFrames,
    durationSec,
    turns: beats,
    beats,
    speakerEnvelopes,
    masterAudioPath,
    srtPath,
  };
}

export function buildDefaultActionTimeline(fps = VIDEO_FPS): ResolvedTimeline {
  return resolveActionTimeline({}, { fps });
}

export interface ActiveBeatState {
  readonly beat: ResolvedBeat;
  readonly beatIndex: number;
  readonly localFrame: number;
  readonly localProgress: number;
  readonly alexExpression: PresenterExpression;
  readonly maximeExpression: PresenterExpression;
  readonly alexMouth: number;
  readonly maximeMouth: number;
}

export function getBeatAtFrame(
  frameIndex: number,
  timeline: ResolvedTimeline,
): ActiveBeatState {
  const clamped = clamp(frameIndex, 0, Math.max(0.0001, timeline.totalFrames - 1e-6));

  let activeBeat = timeline.beats[timeline.beats.length - 1]!;
  let beatIndex = timeline.beats.length - 1;
  for (let i = 0; i < timeline.beats.length; i++) {
    const b = timeline.beats[i]!;
    if (clamped >= b.startFrame && clamped < b.startFrame + b.durationFrames) {
      activeBeat = b;
      beatIndex = i;
      break;
    }
  }

  const localFrame = clamped - activeBeat.startFrame;
  const localProgress = clamp(localFrame / Math.max(1, activeBeat.durationFrames), 0, 1);
  const envIdx = Math.min(timeline.totalFrames - 1, Math.max(0, Math.floor(clamped)));

  const alexExpression =
    activeBeat.speaker === 'alex' ? activeBeat.expression : activeBeat.listenerExpression;
  const maximeExpression =
    activeBeat.speaker === 'maxime' ? activeBeat.expression : activeBeat.listenerExpression;

  return {
    beat: activeBeat,
    beatIndex,
    localFrame,
    localProgress,
    alexExpression,
    maximeExpression,
    alexMouth: timeline.speakerEnvelopes.alex[envIdx] ?? 0,
    maximeMouth: timeline.speakerEnvelopes.maxime[envIdx] ?? 0,
  };
}
