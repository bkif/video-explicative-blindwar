import { createCanvas } from '@napi-rs/canvas';
import { describe, expect, it } from 'vitest';
import {
  AUDIO_SAMPLE_RATE,
  computeVoiceDuckGain,
  encodeStereoPcmWav,
  synthesizeActionScoreAndFoley,
} from './audio';
import { computeCameraTransform } from './camera';
import { clamp, easeInOutCubic, easeOutCubic } from './primitives';
import { renderFrame } from './renderer';
import {
  ACTION_BEATS,
  VIDEO_FPS,
  buildDefaultActionTimeline,
  getBeatAtFrame,
  resolveActionTimeline,
} from './storyboard';
import {
  formatSrtTimestamp,
  generateSrtContent,
  getActiveSubtitleCue,
  splitTurnIntoCues,
} from './subtitles';
import { RenderContext2D, getDimensions } from './theme';

describe('BLIND WAR real-life tabletop explainer storyboard & timing', () => {
  it('resolves all 12 coherent explainer beats naturally without a 20s cap', () => {
    const timeline = buildDefaultActionTimeline(VIDEO_FPS);

    expect(timeline.beats).toHaveLength(12);
    expect(timeline.durationSec).toBeGreaterThan(60);
    expect(timeline.totalFrames).toBe(Math.round(timeline.durationSec * VIDEO_FPS));
  });

  it('computes finite tabletop camera transforms', () => {
    const board = { x: 580, y: 115, size: 760 };
    const cam = computeCameraTransform(
      1920,
      1080,
      board,
      { mode: 'macro-board', focusCell: [4, 3], zoom: 1.14, whipPan: false, impactShake: 5 },
      3,
      4.5,
    );
    expect(Number.isFinite(cam.offsetX)).toBe(true);
    expect(Number.isFinite(cam.offsetY)).toBe(true);
    expect(cam.scale).toBeGreaterThan(1.0);
  });

  it('generates speaker-tagged SRT content and active cues', () => {
    expect(formatSrtTimestamp(0)).toBe('00:00:00,000');
    expect(formatSrtTimestamp(65.5)).toBe('00:01:05,500');

    const cues = splitTurnIntoCues(ACTION_BEATS[0]!.text, 'alex', 0, 11.5);
    expect(cues.length).toBeGreaterThanOrEqual(1);

    const timeline = buildDefaultActionTimeline();
    const srt = generateSrtContent(timeline);
    expect(srt).toContain('[ALEX]');
    expect(srt).toContain('[MAXIME]');

    const firstCue = timeline.beats[0]!.cues[0]!;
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

    const timeline = buildDefaultActionTimeline();
    expect(getBeatAtFrame(-50, timeline).beat.id).toBe('01-setup');
    expect(getBeatAtFrame(timeline.totalFrames + 500, timeline).beat.id).toBe('12-outro');
  });
});

describe('BLIND WAR tabletop Foley SFX & voice ducking', () => {
  it('ducks background cleanly during dialogue windows', () => {
    const windows = [{ startSec: 1.0, endSec: 2.5 }];
    expect(computeVoiceDuckGain(0.2, windows)).toBe(1);
    expect(computeVoiceDuckGain(1.75, windows)).toBeLessThan(0.25);
    expect(computeVoiceDuckGain(3.2, windows)).toBe(1);
  });

  it('synthesizes finite stereo PCM samples and valid RIFF WAV header', () => {
    const shortDurations: Record<string, number> = {};
    for (const b of ACTION_BEATS) shortDurations[b.id] = 0.5;
    const shortTimeline = resolveActionTimeline(shortDurations, { fps: 10 });
    const { left, right } = synthesizeActionScoreAndFoley(shortTimeline);
    const expectedSamples = Math.round(shortTimeline.durationSec * AUDIO_SAMPLE_RATE);

    expect(left.length).toBe(expectedSamples);
    expect(right.length).toBe(expectedSamples);
    expect(left.some((v) => Math.abs(v) > 0.01)).toBe(true);

    const wav = encodeStereoPcmWav(left.subarray(0, 1000), right.subarray(0, 1000));
    expect(wav.toString('ascii', 0, 4)).toBe('RIFF');
    expect(wav.toString('ascii', 8, 12)).toBe('WAVE');
    expect(wav.length).toBe(44 + 1000 * 4);
  });
});

describe('BLIND WAR deterministic full-bleed tabletop renderer', () => {
  it('renders identical bytes across all 12 scenes in 16:9 and 9:16', () => {
    const timeline = buildDefaultActionTimeline();
    for (const aspect of ['16:9', '9:16'] as const) {
      const { width, height } = getDimensions(aspect);
      const canvasA = createCanvas(width, height);
      const canvasB = createCanvas(width, height);
      const ctxA = canvasA.getContext('2d') as unknown as RenderContext2D;
      const ctxB = canvasB.getContext('2d') as unknown as RenderContext2D;

      for (const beat of timeline.beats) {
        const sampleFrame = beat.startFrame + Math.floor(beat.durationFrames * 0.5);
        renderFrame(ctxA, sampleFrame, timeline, aspect, { showSubtitles: true });
        renderFrame(ctxB, sampleFrame, timeline, aspect, { showSubtitles: true });
        expect(Buffer.compare(canvasA.data(), canvasB.data())).toBe(0);
      }
    }
  });
});
