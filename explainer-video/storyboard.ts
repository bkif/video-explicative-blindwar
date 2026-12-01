import { HandGesture, clamp } from './primitives';
import { SubtitleCue, splitNarrationIntoCues } from './subtitles';

export type { HandGesture, SubtitleCue };

export const VIDEO_FPS = 30;
export const SEQUENCE_BUFFER_SECONDS = 0.5;

export type SequenceId =
  | '01-setup'
  | '02-hidden'
  | '03-revelateur'
  | '04-builder-bombardier'
  | '05-gardien-provocateur'
  | '06-victory';

export type FoleyCueId =
  | 'setup-taps'
  | 'hidden-announce'
  | 'revelateur-scan'
  | 'wall-and-blast'
  | 'shield-throw-provoke'
  | 'shatter-and-victory';

export interface SequenceSpec {
  readonly id: SequenceId;
  readonly voiceLineId: string;
  readonly label: string;
  readonly headline: string;
  readonly narration: string;
  readonly rate: string;
  readonly pitch: string;
  readonly foleyCue: FoleyCueId;
  readonly defaultSpokenSec: number;
  readonly highlightWords: readonly string[];
  readonly gestures: readonly HandGesture[];
}

export interface ResolvedSequence {
  readonly id: SequenceId;
  readonly voiceLineId: string;
  readonly label: string;
  readonly headline: string;
  readonly narration: string;
  readonly foleyCue: FoleyCueId;
  readonly startFrame: number;
  readonly durationFrames: number;
  readonly spokenDurationSec: number;
  readonly cues: readonly SubtitleCue[];
  readonly gestures: readonly HandGesture[];
}

export interface ResolvedTimeline {
  readonly fps: number;
  readonly totalFrames: number;
  readonly sequences: readonly ResolvedSequence[];
  readonly masterAudioPath: string;
  readonly srtPath: string;
}

export const TABLETOP_SEQUENCES: readonly SequenceSpec[] = [
  {
    id: '01-setup',
    voiceLineId: '01-line',
    label: '01 · PRÉPARATION',
    headline: 'ARMÉE SECRÈTE · PLATEAU 9×9',
    narration:
      "Deux joueurs composent secrètement leur armée, jusqu'à seize pièces, et les déploient sur les deux premières lignes d'un plateau neuf par neuf.",
    rate: '+2%',
    pitch: '-1Hz',
    foleyCue: 'setup-taps',
    defaultSpokenSec: 8.6,
    highlightWords: ['secrètement', 'seize pièces', 'deux premières lignes', 'neuf par neuf'],
    gestures: [
      { player: 'near', action: 'move', from: [1, 8], to: [2, 7], startProgress: 0.12, endProgress: 0.42 },
      { player: 'far', action: 'move', from: [7, 0], to: [6, 1], startProgress: 0.45, endProgress: 0.78 },
    ],
  },
  {
    id: '02-hidden',
    voiceLineId: '02-line',
    label: '02 · MASQUES',
    headline: 'IDENTITÉS CACHÉES & ANNONCES',
    narration:
      "À tour de rôle, une action par tour : déplacer une pièce ou activer une capacité en l'annonçant à voix haute. Le masque physique reste fermé ; à toi d'observer et de mémoriser qui est qui.",
    rate: '+2%',
    pitch: '-1Hz',
    foleyCue: 'hidden-announce',
    defaultSpokenSec: 10.2,
    highlightWords: ['une action par tour', 'annonçant', 'masque', 'mémoriser'],
    gestures: [
      { player: 'near', action: 'move', from: [4, 7], to: [4, 5], startProgress: 0.1, endProgress: 0.36 },
      { player: 'far', action: 'point', to: [5, 2], startProgress: 0.46, endProgress: 0.82 },
    ],
  },
  {
    id: '03-revelateur',
    voiceLineId: '03-line',
    label: '03 · RÉVÉLATEUR',
    headline: 'RÉVÉLATEUR · SCAN 3×3',
    narration:
      "Le Révélateur scanne un carré de trois par trois autour de lui et lève le masque d'une seule pièce ennemie pendant deux tours.",
    rate: '+2%',
    pitch: '+0Hz',
    foleyCue: 'revelateur-scan',
    defaultSpokenSec: 7.4,
    highlightWords: ['Révélateur', 'trois par trois', 'une seule pièce', 'deux tours'],
    gestures: [
      { player: 'near', action: 'reveal', to: [4, 3], startProgress: 0.35, endProgress: 0.75 },
    ],
  },
  {
    id: '04-builder-bombardier',
    voiceLineId: '04-line',
    label: '04 · MUR & CROIX',
    headline: 'BUILDER, PHANTOM & BOMBARDIER',
    narration:
      "Le Builder pose un mur pour bloquer un couloir, mais le Phantom traverse ce mur d'un seul geste. Le Bombardier frappe une case centrale et ses quatre diagonales en croix, laissant les cases orthogonales intactes.",
    rate: '+3%',
    pitch: '+0Hz',
    foleyCue: 'wall-and-blast',
    defaultSpokenSec: 11.4,
    highlightWords: ['Builder', 'mur', 'Phantom', 'Bombardier', 'diagonales en croix'],
    gestures: [
      { player: 'near', action: 'place_wall', to: [3, 4], startProgress: 0.06, endProgress: 0.24 },
      { player: 'far', action: 'move', from: [3, 2], to: [3, 5], startProgress: 0.28, endProgress: 0.52 },
      { player: 'near', action: 'point', to: [6, 3], startProgress: 0.58, endProgress: 0.88 },
    ],
  },
  {
    id: '05-gardien-provocateur',
    voiceLineId: '05-line',
    label: '05 · TACTIQUES',
    headline: 'GARDIEN, BODYBUILDER & PROVOCATEUR',
    narration:
      "Le Gardien pose un bouclier qui encaisse le premier coup. Le Bodybuilder propulse un allié masqué par-dessus un mur. Et le Provocateur retire définitivement son masque une fois par partie pour détourner une attaque ennemie sur lui.",
    rate: '+3%',
    pitch: '+0Hz',
    foleyCue: 'shield-throw-provoke',
    defaultSpokenSec: 12.2,
    highlightWords: ['Gardien', 'bouclier', 'Bodybuilder', 'par-dessus un mur', 'Provocateur'],
    gestures: [
      { player: 'near', action: 'shield', to: [2, 6], startProgress: 0.06, endProgress: 0.28 },
      { player: 'near', action: 'move', from: [4, 6], to: [4, 3], startProgress: 0.34, endProgress: 0.6 },
      { player: 'far', action: 'reveal', to: [6, 4], startProgress: 0.66, endProgress: 0.92 },
    ],
  },
  {
    id: '06-victory',
    voiceLineId: '06-line',
    label: '06 · VICTOIRE',
    headline: 'CAPTUREZ TOUTE L’ARMÉE ADVERSE',
    narration:
      "Un bouclier vole en éclats, une pièce déduite tombe… Pour gagner, capture toutes les pièces adverses. Blind War, par MHLGames. Connais-tu vraiment l'armée qui te fait face ?",
    rate: '+1%',
    pitch: '-1Hz',
    foleyCue: 'shatter-and-victory',
    defaultSpokenSec: 9.8,
    highlightWords: ['bouclier', 'capture toutes les pièces', 'Blind War', 'MHLGames'],
    gestures: [
      { player: 'near', action: 'move', from: [4, 5], to: [4, 2], startProgress: 0.14, endProgress: 0.5 },
    ],
  },
] as const;

export function resolveTabletopTimeline(
  measuredDurationsByLineId: Readonly<Record<string, number>>,
  options: {
    fps?: number;
    masterAudioPath?: string;
    srtPath?: string;
  } = {},
): ResolvedTimeline {
  const fps = options.fps ?? VIDEO_FPS;
  const masterAudioPath = options.masterAudioPath ?? '/blind-war-trailer-audio.mp3';
  const srtPath = options.srtPath ?? '/blind-war-trailer.srt';

  let cursorFrame = 0;
  const sequences: ResolvedSequence[] = TABLETOP_SEQUENCES.map((spec) => {
    const measured = measuredDurationsByLineId[spec.voiceLineId];
    const spokenSec =
      typeof measured === 'number' && Number.isFinite(measured) && measured > 0
        ? measured
        : spec.defaultSpokenSec;
    const totalSec = spokenSec + SEQUENCE_BUFFER_SECONDS;
    const durationFrames = Math.max(30, Math.ceil(totalSec * fps));
    const startSec = cursorFrame / fps;

    const cues = splitNarrationIntoCues(
      spec.narration,
      startSec,
      spokenSec,
      spec.highlightWords,
    );

    const resolved: ResolvedSequence = {
      id: spec.id,
      voiceLineId: spec.voiceLineId,
      label: spec.label,
      headline: spec.headline,
      narration: spec.narration,
      foleyCue: spec.foleyCue,
      startFrame: cursorFrame,
      durationFrames,
      spokenDurationSec: spokenSec,
      cues,
      gestures: spec.gestures,
    };

    cursorFrame += durationFrames;
    return resolved;
  });

  return {
    fps,
    totalFrames: cursorFrame,
    sequences,
    masterAudioPath,
    srtPath,
  };
}

export function buildDefaultTabletopTimeline(fps = VIDEO_FPS): ResolvedTimeline {
  return resolveTabletopTimeline({}, { fps });
}

export interface ActiveSequenceState {
  readonly sequence: ResolvedSequence;
  readonly sequenceIndex: number;
  readonly localProgress: number;
}

export function getSequenceAtFrame(
  frameIndex: number,
  timeline: ResolvedTimeline,
): ActiveSequenceState {
  const clamped = clamp(frameIndex, 0, Math.max(0.0001, timeline.totalFrames - 1e-6));
  for (let i = 0; i < timeline.sequences.length; i++) {
    const seq = timeline.sequences[i]!;
    if (clamped >= seq.startFrame && clamped < seq.startFrame + seq.durationFrames) {
      return {
        sequence: seq,
        sequenceIndex: i,
        localProgress: clamp((clamped - seq.startFrame) / Math.max(1, seq.durationFrames), 0, 1),
      };
    }
  }
  const last = timeline.sequences[timeline.sequences.length - 1]!;
  return {
    sequence: last,
    sequenceIndex: timeline.sequences.length - 1,
    localProgress: 1,
  };
}
