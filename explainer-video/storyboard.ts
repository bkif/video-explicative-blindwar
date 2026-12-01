import type { CameraShot } from './camera';
import type { PresenterExpression, PresenterId } from './presenters';
import { clamp } from './primitives';
import { SubtitleCue, splitTurnIntoCues } from './subtitles';

export type { CameraShot, PresenterExpression, PresenterId, SubtitleCue };

export const VIDEO_FPS = 30;
export const TURN_BEAT_BUFFER_SECONDS = 0.35;

export type FoleyCueId =
  | 'setup-taps'
  | 'mask-snap'
  | 'revelateur-scan'
  | 'wall-and-phase'
  | 'x-blast'
  | 'shield-and-throw'
  | 'provoke-redirect'
  | 'shatter-victory';

export interface BoardAction {
  readonly kind:
    | 'setup'
    | 'ots-flip'
    | 'announce'
    | 'revelateur'
    | 'builder-phantom'
    | 'bombardier'
    | 'gardien-bodybuilder'
    | 'provocateur'
    | 'victory';
}

export interface DialogueTurn {
  readonly id: string;
  readonly label: string;
  readonly headline: string;
  readonly speaker: PresenterId;
  readonly expression: PresenterExpression;
  readonly listenerExpression: PresenterExpression;
  readonly text: string;
  readonly rate?: string;
  readonly pitch?: string;
  readonly camera: CameraShot;
  readonly boardActions: readonly BoardAction[];
  readonly sfxCue?: FoleyCueId;
  readonly defaultSec: number;
  readonly highlightWords?: readonly string[];
}

export interface ResolvedTurn {
  readonly id: string;
  readonly label: string;
  readonly headline: string;
  readonly speaker: PresenterId;
  readonly expression: PresenterExpression;
  readonly listenerExpression: PresenterExpression;
  readonly text: string;
  readonly camera: CameraShot;
  readonly boardActions: readonly BoardAction[];
  readonly sfxCue?: FoleyCueId;
  readonly startFrame: number;
  readonly durationFrames: number;
  readonly spokenDurationSec: number;
  readonly cues: readonly SubtitleCue[];
}

export interface ResolvedTimeline {
  readonly fps: number;
  readonly totalFrames: number;
  readonly turns: readonly ResolvedTurn[];
  readonly speakerEnvelopes: {
    readonly alex: readonly number[];
    readonly maxime: readonly number[];
  };
  readonly masterAudioPath: string;
  readonly srtPath: string;
}

export const DIALOGUE_TURNS: readonly DialogueTurn[] = [
  {
    id: '01-alex',
    label: '01 · SETUP 9×9',
    headline: 'BLIND WAR — ARMÉE SECRÈTE SUR 9×9',
    speaker: 'alex',
    expression: 'confident',
    listenerExpression: 'focused',
    text: "Bienvenue dans Blind War, par MHLGames. Derrière nos paravents, chacun choisit jusqu'à seize pièces et les place sur ses deux premières lignes du plateau neuf par neuf.",
    rate: '+5%',
    pitch: '+0Hz',
    camera: { mode: 'two-shot', zoom: 1.0, transitionFrames: 18 },
    boardActions: [{ kind: 'setup' }],
    sfxCue: 'setup-taps',
    defaultSec: 8.2,
    highlightWords: ['Blind War', 'MHLGames', 'seize pièces', 'neuf par neuf'],
  },
  {
    id: '02-maxime',
    label: '02 · POINT DE VUE',
    headline: 'IDENTITÉS MASQUÉES FACE À FACE',
    speaker: 'maxime',
    expression: 'focused',
    listenerExpression: 'confident',
    text: "Moi, je vois mes propres icônes, mais toutes les pièces d'Alex sont cachées derrière leur masque physique. Et de son côté, c'est pareil pour les miennes.",
    rate: '+5%',
    pitch: '+2Hz',
    camera: { mode: 'ots-near', zoom: 1.06, transitionFrames: 20 },
    boardActions: [{ kind: 'ots-flip' }],
    sfxCue: 'mask-snap',
    defaultSec: 7.4,
    highlightWords: ['icônes', 'masque physique'],
  },
  {
    id: '03-alex',
    label: '03 · ANNONCES',
    headline: '1 ACTION PAR TOUR · MASQUE FERMÉ',
    speaker: 'alex',
    expression: 'confident',
    listenerExpression: 'focused',
    text: "À tour de rôle, une action : bouger ou activer une capacité en l'annonçant à voix haute. Le masque reste fermé ; à toi d'observer et de mémoriser qui est qui.",
    rate: '+6%',
    pitch: '+0Hz',
    camera: { mode: 'ots-far', zoom: 1.06, transitionFrames: 18 },
    boardActions: [{ kind: 'announce' }],
    sfxCue: 'mask-snap',
    defaultSec: 7.6,
    highlightWords: ['une action', 'annonçant', 'masque reste fermé', 'mémoriser'],
  },
  {
    id: '04-maxime',
    label: '04 · RÉVÉLATEUR',
    headline: 'RÉVÉLATEUR · SCAN 3×3',
    speaker: 'maxime',
    expression: 'focused',
    listenerExpression: 'surprised',
    text: "Je joue mon Révélateur ! Il scanne un carré de trois par trois autour de lui et lève le masque d'une seule pièce ennemie pendant deux tours.",
    rate: '+6%',
    pitch: '+3Hz',
    camera: { mode: 'macro-board', focusCell: [4, 3], zoom: 1.16, transitionFrames: 16 },
    boardActions: [{ kind: 'revelateur' }],
    sfxCue: 'revelateur-scan',
    defaultSec: 6.9,
    highlightWords: ['Révélateur', 'trois par trois', 'une seule pièce', 'deux tours'],
  },
  {
    id: '05-alex',
    label: '05 · MUR & PHANTOM',
    headline: 'BUILDER & PHANTOM',
    speaker: 'alex',
    expression: 'confident',
    listenerExpression: 'surprised',
    text: "Bien vu, mais mon Builder pose un mur pour bloquer le couloir. Sauf que ton Phantom peut traverser ce mur directement comme déplacement !",
    rate: '+6%',
    pitch: '+0Hz',
    camera: { mode: 'macro-board', focusCell: [3, 4], zoom: 1.15, transitionFrames: 16 },
    boardActions: [{ kind: 'builder-phantom' }],
    sfxCue: 'wall-and-phase',
    defaultSec: 6.8,
    highlightWords: ['Builder', 'mur', 'Phantom', 'traverser'],
  },
  {
    id: '06-maxime',
    label: '06 · BOMBARDIER',
    headline: 'BOMBARDIER · FRAPPE EN CROIX (X)',
    speaker: 'maxime',
    expression: 'confident',
    listenerExpression: 'surprised',
    text: "Alors j'envoie mon Bombardier : impact fort sur la case centrale et sur ses quatre diagonales en croix, en laissant les cases orthogonales intactes.",
    rate: '+6%',
    pitch: '+2Hz',
    camera: { mode: 'macro-board', focusCell: [6, 3], zoom: 1.16, transitionFrames: 16 },
    boardActions: [{ kind: 'bombardier' }],
    sfxCue: 'x-blast',
    defaultSec: 7.4,
    highlightWords: ['Bombardier', 'case centrale', 'diagonales en croix'],
  },
  {
    id: '07-alex',
    label: '07 · GARDIEN & LANCER',
    headline: 'GARDIEN & BODYBUILDER',
    speaker: 'alex',
    expression: 'focused',
    listenerExpression: 'focused',
    text: "Mon Gardien pose un bouclier qui encaisse le premier coup, et mon Bodybuilder lance un allié toujours masqué par-dessus le mur sur une case vide.",
    rate: '+6%',
    pitch: '+0Hz',
    camera: { mode: 'split-reaction', focusCell: [4, 4], zoom: 1.08, transitionFrames: 16 },
    boardActions: [{ kind: 'gardien-bodybuilder' }],
    sfxCue: 'shield-and-throw',
    defaultSec: 7.2,
    highlightWords: ['Gardien', 'bouclier', 'Bodybuilder', 'par-dessus le mur'],
  },
  {
    id: '08-maxime',
    label: '08 · PROVOCATEUR',
    headline: 'PROVOCATEUR · RÉVÉLATION PERMANENTE',
    speaker: 'maxime',
    expression: 'surprised',
    listenerExpression: 'confident',
    text: "Et une fois par partie, mon Provocateur retire définitivement son masque pour détourner ta capacité offensive sur lui !",
    rate: '+6%',
    pitch: '+3Hz',
    camera: { mode: 'split-reaction', focusCell: [6, 4], zoom: 1.12, transitionFrames: 14 },
    boardActions: [{ kind: 'provocateur' }],
    sfxCue: 'provoke-redirect',
    defaultSec: 6.1,
    highlightWords: ['Provocateur', 'définitivement', 'détourner'],
  },
  {
    id: '09-alex',
    label: '09 · VICTOIRE',
    headline: 'BLIND WAR · PAR MHLGAMES',
    speaker: 'alex',
    expression: 'confident',
    listenerExpression: 'focused',
    text: "Pour gagner, capture toutes les pièces adverses sur le plateau. Blind War, par MHLGames : connais-tu vraiment l'armée qui te fait face ?",
    rate: '+3%',
    pitch: '-1Hz',
    camera: { mode: 'two-shot', zoom: 1.0, transitionFrames: 20 },
    boardActions: [{ kind: 'victory' }],
    sfxCue: 'shatter-victory',
    defaultSec: 7.2,
    highlightWords: ['capture toutes les pièces', 'Blind War', 'MHLGames'],
  },
] as const;

export function resolveTwoPlayerTimeline(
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

  let cursorFrame = 0;
  const turns: ResolvedTurn[] = DIALOGUE_TURNS.map((spec) => {
    const measured = measuredDurationsById[spec.id];
    const spokenSec =
      typeof measured === 'number' && Number.isFinite(measured) && measured > 0
        ? measured
        : spec.defaultSec;
    const totalSec = spokenSec + TURN_BEAT_BUFFER_SECONDS;
    const durationFrames = Math.max(24, Math.ceil(totalSec * fps));
    const startSec = cursorFrame / fps;

    const cues = splitTurnIntoCues(
      spec.text,
      spec.speaker,
      startSec,
      spokenSec,
      spec.highlightWords,
    );

    const resolved: ResolvedTurn = {
      id: spec.id,
      label: spec.label,
      headline: spec.headline,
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

  const makeSyntheticEnvelope = (targetSpeaker: PresenterId): number[] =>
    Array.from({ length: cursorFrame }, (_, f) => {
      const t = turns.find(
        (turn) =>
          turn.speaker === targetSpeaker &&
          f >= turn.startFrame &&
          f < turn.startFrame + Math.floor(turn.spokenDurationSec * fps),
      );
      if (!t) return 0;
      return 0.32 + 0.52 * Math.abs(Math.sin(f * 0.58));
    });

  const speakerEnvelopes = options.speakerEnvelopes ?? {
    alex: makeSyntheticEnvelope('alex'),
    maxime: makeSyntheticEnvelope('maxime'),
  };

  return {
    fps,
    totalFrames: cursorFrame,
    turns,
    speakerEnvelopes,
    masterAudioPath,
    srtPath,
  };
}

export function buildDefaultTwoPlayerTimeline(fps = VIDEO_FPS): ResolvedTimeline {
  return resolveTwoPlayerTimeline({}, { fps });
}

export interface ActiveTurnState {
  readonly turn: ResolvedTurn;
  readonly turnIndex: number;
  readonly localFrame: number;
  readonly localProgress: number;
  readonly alexExpression: PresenterExpression;
  readonly maximeExpression: PresenterExpression;
  readonly alexMouth: number;
  readonly maximeMouth: number;
}

export function getTurnAtFrame(
  frameIndex: number,
  timeline: ResolvedTimeline,
): ActiveTurnState {
  const clamped = clamp(frameIndex, 0, Math.max(0.0001, timeline.totalFrames - 1e-6));

  let activeTurn = timeline.turns[timeline.turns.length - 1]!;
  let turnIndex = timeline.turns.length - 1;
  for (let i = 0; i < timeline.turns.length; i++) {
    const t = timeline.turns[i]!;
    if (clamped >= t.startFrame && clamped < t.startFrame + t.durationFrames) {
      activeTurn = t;
      turnIndex = i;
      break;
    }
  }

  const localFrame = clamped - activeTurn.startFrame;
  const localProgress = clamp(localFrame / Math.max(1, activeTurn.durationFrames), 0, 1);
  const envIdx = Math.min(timeline.totalFrames - 1, Math.max(0, Math.floor(clamped)));

  const alexExpression =
    activeTurn.speaker === 'alex' ? activeTurn.expression : activeTurn.listenerExpression;
  const maximeExpression =
    activeTurn.speaker === 'maxime' ? activeTurn.expression : activeTurn.listenerExpression;

  return {
    turn: activeTurn,
    turnIndex,
    localFrame,
    localProgress,
    alexExpression,
    maximeExpression,
    alexMouth: timeline.speakerEnvelopes.alex[envIdx] ?? 0,
    maximeMouth: timeline.speakerEnvelopes.maxime[envIdx] ?? 0,
  };
}
