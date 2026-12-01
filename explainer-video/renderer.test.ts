import { createCanvas } from '@napi-rs/canvas';
import { describe, expect, it } from 'vitest';
import {
  AUDIO_SAMPLE_RATE,
  computeVoiceDuckGain,
  encodeStereoPcmWav,
  synthesizeTabletopFoleyAndMusic,
} from './audio';
import { clamp, easeInOutCubic, easeOutCubic } from './primitives';
import { renderFrame } from './renderer';
import {
  TABLETOP_SEQUENCES,
  VIDEO_FPS,
  buildDefaultTabletopTimeline,
  getSequenceAtFrame,
  resolveTabletopTimeline,
} from './storyboard';
import {
  formatSrtTimestamp,
  generateSrtContent,
  getActiveSubtitleCue,
  splitNarrationIntoCues,
} from './subtitles';
import { RenderContext2D, getDimensions } from './theme';

describe('BLIND WAR tabletop storyboard & subtitles', () => {
  it('resolves all 6 contiguous validated tabletop sequences', () => {
    const measured: Record<string, number> = {};
    for (const seq of TABLETOP_SEQUENCES) {
      measured[seq.voiceLineId] = 6.0;
    }
    const timeline = resolveTabletopTimeline(measured, { fps: VIDEO_FPS });

    expect(timeline.sequences).toHaveLength(6);
    let cursor = 0;
    for (const seq of timeline.sequences) {
      expect(seq.startFrame).toBe(cursor);
      expect(seq.cues.length).toBeGreaterThan(0);
      cursor += seq.durationFrames;
    }
    expect(cursor).toBe(timeline.totalFrames);
  });

  it('generates valid SRT timestamps and active subtitle cues', () => {
    expect(formatSrtTimestamp(0)).toBe('00:00:00,000');
    expect(formatSrtTimestamp(58.75)).toBe('00:00:58,750');

    const cues = splitNarrationIntoCues(
      TABLETOP_SEQUENCES[0]!.narration,
      0,
      8.0,
      TABLETOP_SEQUENCES[0]!.highlightWords,
    );
    expect(cues.length).toBeGreaterThanOrEqual(2);

    const timeline = buildDefaultTabletopTimeline();
    const srt = generateSrtContent(timeline);
    expect(srt).toContain('00:00:00,');
    expect(srt).toContain('Blind War');

    const firstCue = timeline.sequences[0]!.cues[0]!;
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

    const timeline = buildDefaultTabletopTimeline();
    expect(getSequenceAtFrame(-50, timeline).sequence.id).toBe('01-setup');
    expect(getSequenceAtFrame(timeline.totalFrames + 500, timeline).sequence.id).toBe('06-victory');
  });
});

describe('BLIND WAR tabletop Foley SFX & voice ducking', () => {
  it('ducks mystery music cleanly during narration windows', () => {
    const windows = [{ startSec: 1.0, endSec: 3.0 }];
    expect(computeVoiceDuckGain(0.2, windows)).toBe(1);
    expect(computeVoiceDuckGain(2.0, windows)).toBeLessThan(0.28);
    expect(computeVoiceDuckGain(4.0, windows)).toBe(1);
  });

  it('synthesizes finite stereo PCM Foley samples and valid RIFF WAV header', () => {
    const measured: Record<string, number> = {};
    for (const seq of TABLETOP_SEQUENCES) measured[seq.voiceLineId] = 1.0;
    const shortTimeline = resolveTabletopTimeline(measured, { fps: 10 });
    const { left, right } = synthesizeTabletopFoleyAndMusic(shortTimeline);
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

describe('BLIND WAR deterministic tabletop renderer', () => {
  it('renders identical bytes for identical frame indices in 16:9 and 9:16', () => {
    const timeline = buildDefaultTabletopTimeline();
    for (const aspect of ['16:9', '9:16'] as const) {
      const { width, height } = getDimensions(aspect);
      const canvasA = createCanvas(width, height);
      const canvasB = createCanvas(width, height);
      const ctxA = canvasA.getContext('2d') as unknown as RenderContext2D;
      const ctxB = canvasB.getContext('2d') as unknown as RenderContext2D;

      const sampleFrame = timeline.sequences[3]!.startFrame + 60;
      renderFrame(ctxA, sampleFrame, timeline, aspect, { showSubtitles: true });
      renderFrame(ctxB, sampleFrame, timeline, aspect, { showSubtitles: true });

      expect(Buffer.compare(canvasA.data(), canvasB.data())).toBe(0);
    }
  });

  it('toggles French subtitles visually on canvas', () => {
    const timeline = buildDefaultTabletopTimeline();
    const { width, height } = getDimensions('16:9');
    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext('2d') as unknown as RenderContext2D;

    const firstCue = timeline.sequences[0]!.cues[0]!;
    const cueFrame = Math.floor(((firstCue.startSec + firstCue.endSec) / 2) * timeline.fps);

    renderFrame(ctx, cueFrame, timeline, '16:9', { showSubtitles: true });
    const withSubs = Buffer.from(canvas.data());

    renderFrame(ctx, cueFrame, timeline, '16:9', { showSubtitles: false });
    const withoutSubs = Buffer.from(canvas.data());

    expect(Buffer.compare(withSubs, withoutSubs)).not.toBe(0);
  });
});
