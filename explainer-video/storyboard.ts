import { clamp } from './primitives';
import { SubtitleCue, splitDialogueIntoCues } from './subtitles';
import type { AvatarEmotion, SpeakerId } from './theme';

export type { AvatarEmotion, SpeakerId, SubtitleCue };

export const VIDEO_FPS = 30;
export const COMEDY_BEAT_BUFFER_SECONDS = 0.35;

export type SceneId =
  | 'cold-open'
  | 'fake-pawn-trap'
  | 'stalker-pawn'
  | 'card-and-boss'
  | 'outro';

export type SfxCueId =
  | 'none'
  | 'bass-drop'
  | 'chess-click'
  | 'mask-whoosh'
  | 'record-scratch'
  | 'stalker-radar'
  | 'card-slam'
  | 'shield-bonk'
  | 'royal-chime'
  | 'outro-chord';

export interface DialogueLine {
  readonly id: string;
  readonly sceneId: SceneId;
  readonly speaker: SpeakerId;
  readonly emotion: AvatarEmotion;
  readonly otherEmotion: AvatarEmotion;
  readonly text: string;
  readonly rate?: string;
  readonly pitch?: string;
  readonly sfxCue?: SfxCueId;
  readonly defaultSec: number;
  readonly highlightWords?: readonly string[];
}

export interface BoardActionKeyframe {
  readonly atProgress: number;
  readonly moveFrom?: readonly [number, number];
  readonly moveTo?: readonly [number, number];
  readonly revealCell?: readonly [number, number];
  readonly freezeImpact?: boolean;
  readonly activateCard?: string;
  readonly bounceCell?: readonly [number, number];
}

export interface ComedySceneSpec {
  readonly id: SceneId;
  readonly label: string;
  readonly headline: string;
  readonly keyframes: readonly BoardActionKeyframe[];
}

export interface ResolvedLine {
  readonly id: string;
  readonly sceneId: SceneId;
  readonly speaker: SpeakerId;
  readonly emotion: AvatarEmotion;
  readonly otherEmotion: AvatarEmotion;
  readonly text: string;
  readonly sfxCue: SfxCueId;
  readonly startFrame: number;
  readonly durationFrames: number;
  readonly spokenDurationSec: number;
  readonly cues: readonly SubtitleCue[];
}

export interface ResolvedScene {
  readonly id: SceneId;
  readonly label: string;
  readonly headline: string;
  readonly startFrame: number;
  readonly durationFrames: number;
  readonly keyframes: readonly BoardActionKeyframe[];
}

export interface ResolvedTimeline {
  readonly fps: number;
  readonly totalFrames: number;
  readonly scenes: readonly ResolvedScene[];
  readonly lines: readonly ResolvedLine[];
  readonly amplitudeEnvelope: readonly number[];
  readonly masterAudioPath: string;
  readonly srtPath: string;
}

export const COMEDY_SCENES: readonly ComedySceneSpec[] = [
  {
    id: 'cold-open',
    label: '01 · LE PIÈGE',
    headline: 'BLIND WAR — C’EST PAS DES ÉCHECS NORMAUX',
    keyframes: [
      { atProgress: 0.05, freezeImpact: true, revealCell: [4, 4] },
      { atProgress: 0.55, revealCell: [4, 4] },
    ],
  },
  {
    id: 'fake-pawn-trap',
    label: '02 · TRAQUENARD',
    headline: 'GAG #1 · LE FAUX PION EN E5',
    keyframes: [
      { atProgress: 0.15, moveFrom: [3, 6], moveTo: [4, 4] },
      { atProgress: 0.52, freezeImpact: true, revealCell: [4, 4] },
    ],
  },
  {
    id: 'stalker-pawn',
    label: '03 · PION COLLÉ',
    headline: 'GAG #2 · LE PION POT-DE-COLLE',
    keyframes: [
      { atProgress: 0.25, moveFrom: [3, 5], moveTo: [3, 4] },
      { atProgress: 0.52, revealCell: [3, 3] },
    ],
  },
  {
    id: 'card-and-boss',
    label: '04 · UNO & ÉLITE',
    headline: 'GAG #3 · CARTE POUVOIR & MUR ROYAL',
    keyframes: [
      { atProgress: 0.12, activateCard: 'ÉCHANGE MIRAGE' },
      { atProgress: 0.54, moveFrom: [4, 7], moveTo: [4, 3], bounceCell: [4, 3] },
    ],
  },
  {
    id: 'outro',
    label: '05 · REVANCHE',
    headline: 'BLIND WAR · PAR MHLGAMES',
    keyframes: [],
  },
] as const;

export const DIALOGUE_LINES: readonly DialogueLine[] = [
  {
    id: '01-leo',
    sceneId: 'cold-open',
    speaker: 'leo',
    emotion: 'shades',
    otherEmotion: 'shocked',
    text: 'POV : tu crois manger un petit pion gratuit… et tu te fais atomiser par une Reine déguisée !',
    rate: '+12%',
    pitch: '+2Hz',
    sfxCue: 'bass-drop',
    defaultSec: 4.6,
    highlightWords: ['POV', 'pion', 'atomiser', 'Reine'],
  },
  {
    id: '02-sam',
    sceneId: 'cold-open',
    speaker: 'sam',
    emotion: 'smug',
    otherEmotion: 'smug',
    text: 'Attends, c’est juste des échecs sur un plateau neuf par neuf, facile !',
    rate: '+10%',
    pitch: '+4Hz',
    sfxCue: 'chess-click',
    defaultSec: 3.4,
    highlightWords: ['neuf par neuf', 'facile'],
  },
  {
    id: '03-leo',
    sceneId: 'cold-open',
    speaker: 'leo',
    emotion: 'smug',
    otherEmotion: 'sweating',
    text: 'Regarde ta vue, chef. Toutes mes pièces sont masquées en pions. Bonne chance à ta mémoire !',
    rate: '+10%',
    pitch: '+0Hz',
    sfxCue: 'mask-whoosh',
    defaultSec: 4.5,
    highlightWords: ['masquées', 'pions', 'mémoire'],
  },
  {
    id: '04-sam',
    sceneId: 'fake-pawn-trap',
    speaker: 'sam',
    emotion: 'smug',
    otherEmotion: 'smug',
    text: 'Pff, ton petit pion en E5 ? Je le mange avec mon Cavalier !',
    rate: '+11%',
    pitch: '+5Hz',
    sfxCue: 'chess-click',
    defaultSec: 3.1,
    highlightWords: ['E5', 'Cavalier'],
  },
  {
    id: '05-leo',
    sceneId: 'fake-pawn-trap',
    speaker: 'leo',
    emotion: 'shades',
    otherEmotion: 'shocked',
    text: 'Traquenard ! C’était ma Reine depuis le début !',
    rate: '+14%',
    pitch: '+3Hz',
    sfxCue: 'record-scratch',
    defaultSec: 2.4,
    highlightWords: ['Traquenard', 'Reine'],
  },
  {
    id: '06-sam',
    sceneId: 'stalker-pawn',
    speaker: 'sam',
    emotion: 'rage',
    otherEmotion: 'smug',
    text: 'Mais c’est de la triche ! Comment je devine qui est qui ?',
    rate: '+15%',
    pitch: '+6Hz',
    sfxCue: 'none',
    defaultSec: 2.8,
    highlightWords: ['triche', 'devine'],
  },
  {
    id: '07-leo',
    sceneId: 'stalker-pawn',
    speaker: 'leo',
    emotion: 'smug',
    otherEmotion: 'sweating',
    text: 'Colle un de tes pions juste à côté. Tant qu’il reste pot-de-colle, le masque tombe !',
    rate: '+10%',
    pitch: '+1Hz',
    sfxCue: 'stalker-radar',
    defaultSec: 4.2,
    highlightWords: ['Colle', 'pions', 'pot-de-colle', 'masque'],
  },
  {
    id: '08-leo',
    sceneId: 'card-and-boss',
    speaker: 'leo',
    emotion: 'shades',
    otherEmotion: 'shocked',
    text: 'Tu croyais gagner ? Carte Pouvoir, échange mirage ! Et elle part en temps de recharge.',
    rate: '+12%',
    pitch: '+2Hz',
    sfxCue: 'card-slam',
    defaultSec: 4.4,
    highlightWords: ['Carte Pouvoir', 'recharge'],
  },
  {
    id: '09-sam',
    sceneId: 'card-and-boss',
    speaker: 'sam',
    emotion: 'rage',
    otherEmotion: 'shades',
    text: 'C’est bon, ma Tour fonce sur ton Élite ! … QUOI ?!',
    rate: '+14%',
    pitch: '+6Hz',
    sfxCue: 'shield-bonk',
    defaultSec: 3.1,
    highlightWords: ['Tour', 'Élite', 'QUOI'],
  },
  {
    id: '10-leo',
    sceneId: 'card-and-boss',
    speaker: 'leo',
    emotion: 'shades',
    otherEmotion: 'rage',
    text: 'Bonk ! L’Élite, c’est Roi ou Reine uniquement, chef.',
    rate: '+10%',
    pitch: '-1Hz',
    sfxCue: 'royal-chime',
    defaultSec: 2.9,
    highlightWords: ['Bonk', 'Roi', 'Reine'],
  },
  {
    id: '11-sam',
    sceneId: 'outro',
    speaker: 'sam',
    emotion: 'rage',
    otherEmotion: 'smug',
    text: 'Revanche immédiate, j’ai compris le délire !',
    rate: '+14%',
    pitch: '+4Hz',
    sfxCue: 'outro-chord',
    defaultSec: 2.4,
    highlightWords: ['Revanche'],
  },
  {
    id: '12-leo',
    sceneId: 'outro',
    speaker: 'leo',
    emotion: 'shades',
    otherEmotion: 'sweating',
    text: 'Blind War par MHLGames. Tag ton pote qui rage aux échecs !',
    rate: '+10%',
    pitch: '+1Hz',
    sfxCue: 'none',
    defaultSec: 3.4,
    highlightWords: ['Blind War', 'MHLGames', 'pote', 'rage'],
  },
] as const;

export function resolveComedyTimeline(
  measuredDurationsById: Readonly<Record<string, number>>,
  options: {
    fps?: number;
    amplitudeEnvelope?: readonly number[];
    masterAudioPath?: string;
    srtPath?: string;
  } = {},
): ResolvedTimeline {
  const fps = options.fps ?? VIDEO_FPS;
  const masterAudioPath = options.masterAudioPath ?? '/blind-war-audio.mp3';
  const srtPath = options.srtPath ?? '/blind-war-how-to-play.srt';

  let cursorFrame = 0;
  const resolvedLines: ResolvedLine[] = [];
  const sceneBounds = new Map<SceneId, { startFrame: number; endFrame: number }>();

  for (const spec of DIALOGUE_LINES) {
    const measured = measuredDurationsById[spec.id];
    const spokenSec =
      typeof measured === 'number' && Number.isFinite(measured) && measured > 0
        ? measured
        : spec.defaultSec;
    const totalLineSec = spokenSec + COMEDY_BEAT_BUFFER_SECONDS;
    const durationFrames = Math.max(18, Math.ceil(totalLineSec * fps));
    const startSec = cursorFrame / fps;

    const cues = splitDialogueIntoCues(
      spec.text,
      spec.speaker,
      startSec,
      spokenSec,
      spec.highlightWords,
    );

    resolvedLines.push({
      id: spec.id,
      sceneId: spec.sceneId,
      speaker: spec.speaker,
      emotion: spec.emotion,
      otherEmotion: spec.otherEmotion,
      text: spec.text,
      sfxCue: spec.sfxCue ?? 'none',
      startFrame: cursorFrame,
      durationFrames,
      spokenDurationSec: spokenSec,
      cues,
    });

    const existing = sceneBounds.get(spec.sceneId);
    if (!existing) {
      sceneBounds.set(spec.sceneId, {
        startFrame: cursorFrame,
        endFrame: cursorFrame + durationFrames,
      });
    } else {
      existing.endFrame = cursorFrame + durationFrames;
    }

    cursorFrame += durationFrames;
  }

  const scenes: ResolvedScene[] = COMEDY_SCENES.map((sc) => {
    const bounds = sceneBounds.get(sc.id) ?? { startFrame: 0, endFrame: fps };
    return {
      id: sc.id,
      label: sc.label,
      headline: sc.headline,
      startFrame: bounds.startFrame,
      durationFrames: Math.max(1, bounds.endFrame - bounds.startFrame),
      keyframes: sc.keyframes,
    };
  });

  // Synthetic fallback amplitude envelope if not supplied by PCM analysis
  const envelope =
    options.amplitudeEnvelope && options.amplitudeEnvelope.length > 0
      ? options.amplitudeEnvelope
      : Array.from({ length: cursorFrame }, (_, f) => {
          const line = resolvedLines.find(
            (l) => f >= l.startFrame && f < l.startFrame + Math.floor(l.spokenDurationSec * fps),
          );
          if (!line) return 0;
          return 0.35 + 0.5 * Math.abs(Math.sin(f * 0.65));
        });

  return {
    fps,
    totalFrames: cursorFrame,
    scenes,
    lines: resolvedLines,
    amplitudeEnvelope: envelope,
    masterAudioPath,
    srtPath,
  };
}

export function buildDefaultComedyTimeline(fps = VIDEO_FPS): ResolvedTimeline {
  return resolveComedyTimeline({}, { fps });
}

export interface ActiveBeatState {
  readonly scene: ResolvedScene;
  readonly sceneIndex: number;
  readonly sceneProgress: number;
  readonly line: ResolvedLine;
  readonly lineProgress: number;
  readonly leoEmotion: AvatarEmotion;
  readonly samEmotion: AvatarEmotion;
  readonly amplitude: number;
}

export function getBeatAtFrame(
  frameIndex: number,
  timeline: ResolvedTimeline,
): ActiveBeatState {
  const clamped = clamp(frameIndex, 0, Math.max(0.0001, timeline.totalFrames - 1e-6));

  let activeLine = timeline.lines[timeline.lines.length - 1]!;
  for (const l of timeline.lines) {
    if (clamped >= l.startFrame && clamped < l.startFrame + l.durationFrames) {
      activeLine = l;
      break;
    }
  }

  let activeScene = timeline.scenes[timeline.scenes.length - 1]!;
  let sceneIndex = timeline.scenes.length - 1;
  for (let i = 0; i < timeline.scenes.length; i++) {
    const sc = timeline.scenes[i]!;
    if (sc.id === activeLine.sceneId) {
      activeScene = sc;
      sceneIndex = i;
      break;
    }
  }

  const sceneProgress = clamp(
    (clamped - activeScene.startFrame) / Math.max(1, activeScene.durationFrames),
    0,
    1,
  );
  const lineProgress = clamp(
    (clamped - activeLine.startFrame) / Math.max(1, activeLine.durationFrames),
    0,
    1,
  );

  const envIdx = Math.min(
    timeline.amplitudeEnvelope.length - 1,
    Math.max(0, Math.floor(clamped)),
  );
  const amplitude = timeline.amplitudeEnvelope[envIdx] ?? 0;

  const leoEmotion =
    activeLine.speaker === 'leo' ? activeLine.emotion : activeLine.otherEmotion;
  const samEmotion =
    activeLine.speaker === 'sam' ? activeLine.emotion : activeLine.otherEmotion;

  return {
    scene: activeScene,
    sceneIndex,
    sceneProgress,
    line: activeLine,
    lineProgress,
    leoEmotion,
    samEmotion,
    amplitude,
  };
}
