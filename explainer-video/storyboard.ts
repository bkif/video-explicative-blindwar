import type { CameraShot } from './camera';
import type { PresenterExpression, PresenterId } from './presenters';
import { clamp } from './primitives';
import { SubtitleCue, splitTurnIntoCues } from './subtitles';

export type { CameraShot, PresenterExpression, PresenterId, SubtitleCue };

export const VIDEO_FPS = 30;

export type FoleyCueId =
  | 'piece-place'
  | 'mask-snap'
  | 'announce-tap'
  | 'reveal-scan'
  | 'wall-thud'
  | 'bomb-blast'
  | 'shield-chime'
  | 'throw-whoosh'
  | 'provoke-pulse'
  | 'ultimate-gong'
  | 'final-capture'
  | 'outro-chord';

export type BoardSceneKind =
  | 'setup-9x9'
  | 'hidden-masks'
  | 'turn-and-announce'
  | 'reveal-and-sniper'
  | 'builder-and-phantom'
  | 'bombardier-and-traps'
  | 'gardien-and-saboteur'
  | 'bodybuilder-and-illusion'
  | 'provocateur-and-resurrect'
  | 'ultimates-track'
  | 'final-capture'
  | 'outro-table';

export interface BoardAction {
  readonly kind: BoardSceneKind;
}

export interface ActionBeat {
  readonly id: string;
  readonly chapter: string;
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
  readonly chapter: string;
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

/**
 * Complete, coherent real-life tabletop explainer storyboard for BLIND WAR,
 * faithfully following blind_war_rapport_complet_projet.md.
 * Alex (near side) and Maxime (far side) play a continuous match around a wooden table.
 */
export const ACTION_BEATS: readonly ActionBeat[] = [
  {
    id: '01-setup',
    chapter: '01 · PRÉPARATION & ARMÉE SECRÈTE',
    speaker: 'alex',
    expression: 'confident',
    listenerExpression: 'focused',
    text: "Bienvenue dans Blind War ! On joue face à face sur un plateau neuf par neuf. Avant la partie, chacun compose secrètement son armée : jusqu'à seize pions placés sur nos deux premières lignes, avec au maximum trois Dummies et deux personnages à ultime.",
    rate: '+2%',
    pitch: '+0Hz',
    camera: { mode: 'two-shot', zoom: 1.02, whipPan: false, impactShake: 0 },
    boardActions: [{ kind: 'setup-9x9' }],
    sfxCue: 'piece-place',
    defaultSec: 11.5,
    highlightWords: ['neuf par neuf', 'seize pions', 'deux premières lignes', 'trois Dummies'],
  },
  {
    id: '02-hidden',
    chapter: '02 · INFORMATION CACHÉE',
    speaker: 'maxime',
    expression: 'focused',
    listenerExpression: 'confident',
    text: "La règle d'or : moi je vois les icônes de mes propres pions, mais toi tu ne vois que leur cache fermé. On voit les pièces adverses sur le plateau, jamais leur vraie identité. À toi de déduire et de mémoriser !",
    rate: '+2%',
    pitch: '+1Hz',
    camera: { mode: 'ots-near', zoom: 1.08, whipPan: false },
    boardActions: [{ kind: 'hidden-masks' }],
    sfxCue: 'mask-snap',
    defaultSec: 9.8,
    highlightWords: ['cache fermé', 'vraie identité', 'déduire', 'mémoriser'],
  },
  {
    id: '03-turns-announce',
    chapter: '03 · TOURS & ANNONCES',
    speaker: 'alex',
    expression: 'confident',
    listenerExpression: 'focused',
    text: "Chacun joue une action par tour : un déplacement ou une capacité, impossible de passer, sauf Flash qui enchaîne un mouvement rapide et une seconde action. Quand tu actives une capacité, tu l'annonces à voix haute avec sa cible, mais ton cache reste fermé !",
    rate: '+3%',
    pitch: '+0Hz',
    camera: { mode: 'macro-board', focusCell: [4, 5], zoom: 1.1, whipPan: false },
    boardActions: [{ kind: 'turn-and-announce' }],
    sfxCue: 'announce-tap',
    defaultSec: 11.8,
    highlightWords: ['une action par tour', 'Flash', 'voix haute', 'cache reste fermé'],
  },
  {
    id: '04-reveal-sniper',
    chapter: '04 · RÉVÉLATION PHYSIQUE & ÉLIMINATION',
    speaker: 'maxime',
    expression: 'focused',
    listenerExpression: 'surprised',
    text: "J'active Révélation en E4 ! Mon Révélateur retire physiquement le cache d'une pièce ennemie en zone trois par trois pendant deux tours. C'est indispensable : le Sniper, qui tire sur tout le plateau, et l'Assassin en trois par trois ne peuvent éliminer qu'une cible démasquée !",
    rate: '+3%',
    pitch: '+1Hz',
    camera: { mode: 'macro-board', focusCell: [4, 3], zoom: 1.14, whipPan: false, impactShake: 5 },
    boardActions: [{ kind: 'reveal-and-sniper' }],
    sfxCue: 'reveal-scan',
    defaultSec: 12.6,
    highlightWords: ['Révélateur', 'cache', 'Sniper', 'Assassin', 'démasquée'],
  },
  {
    id: '05-builder-phantom',
    chapter: '05 · MURS & INFILTRATION',
    speaker: 'alex',
    expression: 'confident',
    listenerExpression: 'focused',
    text: "Pour bloquer ton Sniper, mon Builder pose un mur devant moi pendant cinq actions : il stoppe les déplacements et les tirs. Mais attention au Phantom : sa traversée est passive, il passe à travers le mur sans rien annoncer, et peut t'étourdir deux tours !",
    rate: '+3%',
    pitch: '+0Hz',
    camera: { mode: 'macro-board', focusCell: [3, 4], zoom: 1.12, whipPan: false, impactShake: 4 },
    boardActions: [{ kind: 'builder-and-phantom' }],
    sfxCue: 'wall-thud',
    defaultSec: 12.0,
    highlightWords: ['Builder', 'mur', 'Phantom', 'étourdir'],
  },
  {
    id: '06-bombardier-traps',
    chapter: '06 · EXPLOSIFS & PIÈGES',
    speaker: 'maxime',
    expression: 'surprised',
    listenerExpression: 'confident',
    text: "Alors je riposte avec mon Bombardier ! Sa bombe passe par-dessus le mur : le centre élimine, les quatre diagonales étourdissent ou détruisent un Dummy, et un tir direct détruit un mur. Gare au tir ami ! Et le Piégeur pose des pièges visibles que Bombardier ou Escanor peuvent détruire.",
    rate: '+3%',
    pitch: '+1Hz',
    camera: { mode: 'macro-board', focusCell: [6, 3], zoom: 1.14, whipPan: false, impactShake: 7 },
    boardActions: [{ kind: 'bombardier-and-traps' }],
    sfxCue: 'bomb-blast',
    defaultSec: 13.5,
    highlightWords: ['Bombardier', 'diagonales', 'tir ami', 'Piégeur', 'Escanor'],
  },
  {
    id: '07-gardien-saboteur',
    chapter: '07 · PROTECTION & SABOTAGE',
    speaker: 'alex',
    expression: 'confident',
    listenerExpression: 'focused',
    text: "Heureusement, mon Gardien avait protégé ma pièce ! Sa protection dure trois tours et absorbe la première attaque, piège ou effet négatif avant de se briser. En face, ton Saboteur peut bloquer mes capacités activables et ultimes pendant trois actions, et ça se cumule avec l'étourdissement !",
    rate: '+3%',
    pitch: '+0Hz',
    camera: { mode: 'macro-board', focusCell: [3, 5], zoom: 1.12, whipPan: false, impactShake: 3 },
    boardActions: [{ kind: 'gardien-and-saboteur' }],
    sfxCue: 'shield-chime',
    defaultSec: 13.2,
    highlightWords: ['Gardien', 'absorbe', 'Saboteur', 'cumule'],
  },
  {
    id: '08-tactics-bluff',
    chapter: '08 · PROJECTION & BLUFF',
    speaker: 'maxime',
    expression: 'focused',
    listenerExpression: 'surprised',
    text: "Place aux coups tordus : mon Bodybuilder projette un allié par-dessus le mur tout en gardant son cache fermé. Et j'annonce Imitation avec mon Illusionniste : je copie un allié pendant cinq tours sans jamais te dire quel pion est l'Illusionniste !",
    rate: '+3%',
    pitch: '+1Hz',
    camera: { mode: 'split-reaction', focusCell: [4, 4], zoom: 1.1, whipPan: false },
    boardActions: [{ kind: 'bodybuilder-and-illusion' }],
    sfxCue: 'throw-whoosh',
    defaultSec: 11.8,
    highlightWords: ['Bodybuilder', 'cache fermé', 'Illusionniste', 'Imitation'],
  },
  {
    id: '09-provocateur-resurrect',
    chapter: '09 · PROVOCATION & RÉSURRECTION',
    speaker: 'alex',
    expression: 'confident',
    listenerExpression: 'focused',
    text: "Une fois par partie, mon Provocateur se démasque pour détourner tes capacités offensives vers lui. Et si je perds une pièce clé, mon Résurrecteur la ramène à côté de lui, cachée… mais après neuf actions, elle se transforme en simple Dummy !",
    rate: '+3%',
    pitch: '+0Hz',
    camera: { mode: 'macro-board', focusCell: [5, 5], zoom: 1.12, whipPan: false },
    boardActions: [{ kind: 'provocateur-and-resurrect' }],
    sfxCue: 'provoke-pulse',
    defaultSec: 11.6,
    highlightWords: ['Provocateur', 'se démasque', 'Résurrecteur', 'Dummy'],
  },
  {
    id: '10-ultimates',
    chapter: '10 · JAUGE D’ULTIMES COLLECTIVE',
    speaker: 'maxime',
    expression: 'surprised',
    listenerExpression: 'confident',
    text: "Regarde la jauge d'équipe : cinq captures débloquent notre premier ultime, puis six pour le suivant, puis sept ! Ton Builder peut enfermer un allié dans sa Maison de quatre murs, tandis que l'ultime Shuriken de mon Assassin touche même une pièce encore cachée !",
    rate: '+3%',
    pitch: '+1Hz',
    camera: { mode: 'two-shot', zoom: 1.05, whipPan: false, impactShake: 6 },
    boardActions: [{ kind: 'ultimates-track' }],
    sfxCue: 'ultimate-gong',
    defaultSec: 12.5,
    highlightWords: ['cinq captures', 'Maison', 'Shuriken', 'pièce encore cachée'],
  },
  {
    id: '11-victory',
    chapter: '11 · CONDITION DE VICTOIRE',
    speaker: 'alex',
    expression: 'confident',
    listenerExpression: 'surprised',
    text: "Pas de roi à protéger ici : pour gagner dans Blind War, il faut capturer absolument toutes les pièces adverses. Et voilà ta dernière pièce… échec total !",
    rate: '+2%',
    pitch: '+0Hz',
    camera: { mode: 'macro-board', focusCell: [4, 2], zoom: 1.12, whipPan: false, impactShake: 6 },
    boardActions: [{ kind: 'final-capture' }],
    sfxCue: 'final-capture',
    defaultSec: 8.2,
    highlightWords: ['toutes les pièces adverses', 'Blind War'],
  },
  {
    id: '12-outro',
    chapter: '12 · À VOUS DE JOUER',
    speaker: 'maxime',
    expression: 'confident',
    listenerExpression: 'confident',
    text: "Bien joué ! Stratégie, mémoire, bluff et seize rôles uniques : on remet ça ? Blind War, par MHLGames !",
    rate: '+2%',
    pitch: '+1Hz',
    camera: { mode: 'two-shot', zoom: 1.0, whipPan: false, impactShake: 0 },
    boardActions: [{ kind: 'outro-table' }],
    sfxCue: 'outro-chord',
    defaultSec: 6.2,
    highlightWords: ['seize rôles uniques', 'Blind War', 'MHLGames'],
  },
] as const;

/**
 * Resolves the full explainer timeline naturally with realistic conversational pauses
 * between Alex and Maxime (no artificial 20s cap).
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

  const gapSec = 0.45;
  let cursorFrame = 0;

  const beats: ResolvedBeat[] = ACTION_BEATS.map((spec, idx) => {
    const measured = measuredDurationsById[spec.id];
    const spokenSec =
      typeof measured === 'number' && Number.isFinite(measured) && measured > 0
        ? measured
        : spec.defaultSec;
    const isLast = idx === ACTION_BEATS.length - 1;
    const beatSec = spokenSec + (isLast ? 1.0 : gapSec);
    const durationFrames = Math.max(15, Math.round(beatSec * fps));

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
      chapter: spec.chapter,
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

  const totalFrames = cursorFrame;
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
      return 0.34 + 0.52 * Math.abs(Math.sin(f * 0.65));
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
