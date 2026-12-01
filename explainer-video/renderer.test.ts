import { createCanvas } from '@napi-rs/canvas';
import { describe, expect, it } from 'vitest';
import {
  AUDIO_SAMPLE_RATE,
  computeVoiceDuckGain,
  encodeStereoPcmWav,
  synthesizeTwoPlayerFoleyAndMusic,
} from './audio';
import { computeCameraTransform } from './camera';
import { clamp, easeInOutCubic, easeOutCubic } from './primitives';
import { renderFrame } from './renderer';
import {
  DIALOGUE_TURNS,
  VIDEO_FPS,
  buildDefaultTwoPlayerTimeline,
  getTurnAtFrame,
  resolveTwoPlayerTimeline,
} from './storyboard';
import {
  formatSrtTimestamp,
  generateSrtContent,
  getActiveSubtitleCue,
  splitTurnIntoCues,
} from './subtitles';
import { RenderContext2D, getDimensions } from './theme';

describe('BLIND WAR two-player live promo storyboard & camera', () => {
  it('resolves all 9 dialogue turns with contiguous frames and per-speaker envelopes', () => {
    const measured: Record<string, number> = {};
    for (const t of DIALOGUE_TURNS) measured[t.id] = 4.0;
    const timeline = resolveTwoPlayerTimeline(measured, { fps: VIDEO_FPS });

    expect(timeline.turns).toHaveLength(9);
    let cursor = 0;
    for (const turn of timeline.turns) {
      expect(turn.startFrame).toBe(cursor);
      expect(turn.cues.length).toBeGreaterThan(0);
      cursor += turn.durationFrames;
    }
    expect(cursor).toBe(timeline.totalFrames);
    expect(timeline.speakerEnvelopes.alex.length).toBe(timeline.totalFrames);
    expect(timeline.speakerEnvelopes.maxime.length).toBe(timeline.totalFrames);
  });

  it('computes finite multi-camera transforms for all camera modes', () => {
    const board = { x: 615, y: 158, size: 690 };
    const cam = computeCameraTransform(
      1920,
      1080,
      board,
      { mode: 'macro-board', focusCell: [4, 3], zoom: 1.16, transitionFrames: 16 },
      16,
      12.5,
      6,
    );
    expect(cam.scale).toBeCloseTo(1.16, 2);
    expect(Number.isFinite(cam.offsetX)).toBe(true);
    expect(Number.isFinite(cam.offsetY)).toBe(true);
  });

  it('generates speaker-tagged SRT content and active cues', () => {
    expect(formatSrtTimestamp(0)).toBe('00:00:00,000');
    expect(formatSrtTimestamp(61.5)).toBe('00:01:01,500');

    const cues = splitTurnIntoCues(DIALOGUE_TURNS[0]!.text, 'alex', 0, 7.5);
    expect(cues.length).toBeGreaterThanOrEqual(2);
    expect(cues[0]!.speaker).toBe('alex');

    const timeline = buildDefaultTwoPlayerTimeline();
    const srt = generateSrtContent(timeline);
    expect(srt).toContain('[ALEX]');
    expect(srt).toContain('[MAXIME]');

    const firstCue = timeline.turns[0]!.cues[0]!;
    const active = getActiveSubtitleCue(timeline, (firstCue.startSec + firstCue.endSec) / 2);
    expect(active?.text).toBe(firstCue.text);
  });

  it('clamps easing curves and resolves out-of-range frames safely', () => {
    expect(clamp(-2, 0, 1)).toBe(0);
    expect(clamp(3, 0, 1)).toBe(1);
    expect(easeOutCubic(0)).toBe(0);
    expect(easeOutCubic(1)).toBe(1);
    expect(easeInOutCubic(0)).toBe(0);
    expect(easeInOutCubic(1)).toBe(1);

    const timeline = buildDefaultTwoPlayerTimeline();
    expect(getTurnAtFrame(-50, timeline).turn.id).toBe('01-alex');
    expect(getTurnAtFrame(timeline.totalFrames + 500, timeline).turn.id).toBe('09-alex');
  });
});

describe('BLIND WAR two-player Foley SFX & voice ducking', () => {
  it('ducks music cleanly during dialogue windows', () => {
    const windows = [{ startSec: 1.0, endSec: 2.5 }];
    expect(computeVoiceDuckGain(0.2, windows)).toBe(1);
    expect(computeVoiceDuckGain(1.75, windows)).toBeLessThan(0.25);
    expect(computeVoiceDuckGain(3.2, windows)).toBe(1);
  });

  it('synthesizes finite stereo PCM Foley samples and valid RIFF WAV header', () => {
    const measured: Record<string, number> = {};
    for (const t of DIALOGUE_TURNS) measured[t.id] = 0.8;
    const shortTimeline = resolveTwoPlayerTimeline(measured, { fps: 10 });
    const { left, right } = synthesizeTwoPlayerFoleyAndMusic(shortTimeline);
    const expectedSamples = Math.round(
      (shortTimeline.totalFrames / shortTimeline.fps) * AUDIO_SAMPLE_RATE,
    );

    expect(left.length).toBe(expectedSamples);
    expect(right.length).toBe(expectedSamples);
    expect(left.some((v) => Math.abs(v) > 0.01)).toBe(true);

    const wav = encodeStereoPcmWav(left.subarray(0, 1000), right.subarray(0, 1000));
    expect(wav.toString('ascii', 0, 4)).toBe('RIFF');
    expect(wav.toString('ascii', 8, 12)).toBe('WAVE');
    expect(wav.length).toBe(44 + 1000 * 4);
  });
});

describe('BLIND WAR deterministic two-player renderer', () => {
  it('renders identical bytes for identical frame indices in 16:9 and 9:16', () => {
    const timeline = buildDefaultTwoPlayerTimeline();
    for (const aspect of ['16:9', '9:16'] as const) {
      const { width, height } = getDimensions(aspect);
      const canvasA = createCanvas(width, height);
      const canvasB = createCanvas(width, height);
      const ctxA = canvasA.getContext('2d') as unknown as RenderContext2D;
      const ctxB = canvasB.getContext('2d') as unknown as RenderContext2D;

      const sampleFrame = timeline.turns[3]!.startFrame + 40;
      renderFrame(ctxA, sampleFrame, timeline, aspect, { showSubtitles: true });
      renderFrame(ctxB, sampleFrame, timeline, aspect, { showSubtitles: true });

      expect(Buffer.compare(canvasA.data(), canvasB.data())).toBe(0);
    }
  });
});
