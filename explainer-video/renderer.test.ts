import { createCanvas } from '@napi-rs/canvas';
import { describe, expect, it } from 'vitest';
import {
  AUDIO_SAMPLE_RATE,
  computeVoiceDuckGain,
  encodeStereoPcmWav,
  synthesizeComedyBedAndSfx,
} from './audio';
import { clamp, easeInOutQuart, easeOutCubic, spring } from './primitives';
import { renderFrame } from './renderer';
import {
  COMEDY_SCENES,
  DIALOGUE_LINES,
  VIDEO_FPS,
  buildDefaultComedyTimeline,
  getBeatAtFrame,
  resolveComedyTimeline,
} from './storyboard';
import {
  formatSrtTimestamp,
  generateSrtContent,
  getActiveSubtitleCue,
  splitDialogueIntoCues,
} from './subtitles';
import { RenderContext2D, getDimensions } from './theme';

describe('BLIND WAR viral comedy storyboard & subtitles', () => {
  it('resolves contiguous scenes & 12 dialogue lines adapted to measured durations', () => {
    const measured: Record<string, number> = {};
    for (const l of DIALOGUE_LINES) {
      measured[l.id] = 2.5;
    }
    const timeline = resolveComedyTimeline(measured, { fps: VIDEO_FPS });

    expect(timeline.scenes).toHaveLength(COMEDY_SCENES.length);
    expect(timeline.lines).toHaveLength(DIALOGUE_LINES.length);

    let cursor = 0;
    for (const line of timeline.lines) {
      expect(line.startFrame).toBe(cursor);
      expect(line.cues.length).toBeGreaterThan(0);
      cursor += line.durationFrames;
    }
    expect(cursor).toBe(timeline.totalFrames);
    expect(timeline.amplitudeEnvelope.length).toBe(timeline.totalFrames);
  });

  it('generates valid speaker-tagged SRT content and active cues', () => {
    expect(formatSrtTimestamp(0)).toBe('00:00:00,000');
    expect(formatSrtTimestamp(42.125)).toBe('00:00:42,125');

    const cues = splitDialogueIntoCues(
      DIALOGUE_LINES[0]!.text,
      'leo',
      0,
      4.5,
      DIALOGUE_LINES[0]!.highlightWords,
    );
    expect(cues.length).toBeGreaterThanOrEqual(2);
    expect(cues[0]!.speaker).toBe('leo');

    const timeline = buildDefaultComedyTimeline();
    const srt = generateSrtContent(timeline);
    expect(srt).toContain('[LÉO]');
    expect(srt).toContain('[SAM]');

    const firstCue = timeline.lines[0]!.cues[0]!;
    const active = getActiveSubtitleCue(timeline, (firstCue.startSec + firstCue.endSec) / 2);
    expect(active?.text).toBe(firstCue.text);
  });

  it('clamps easing curves and resolves out-of-range frames safely', () => {
    expect(clamp(-2, 0, 1)).toBe(0);
    expect(clamp(3, 0, 1)).toBe(1);
    expect(easeOutCubic(0)).toBe(0);
    expect(easeOutCubic(1)).toBe(1);
    expect(easeInOutQuart(0)).toBe(0);
    expect(easeInOutQuart(1)).toBe(1);
    expect(spring(0)).toBe(0);
    expect(spring(1)).toBe(1);

    const timeline = buildDefaultComedyTimeline();
    expect(getBeatAtFrame(-50, timeline).scene.id).toBe('cold-open');
    expect(getBeatAtFrame(timeline.totalFrames + 500, timeline).scene.id).toBe('outro');
  });
});

describe('BLIND WAR comedy procedural SFX & voice ducking', () => {
  it('ducks music cleanly during dialogue windows', () => {
    const windows = [{ startSec: 1.0, endSec: 2.5 }];
    expect(computeVoiceDuckGain(0.2, windows)).toBe(1);
    expect(computeVoiceDuckGain(1.75, windows)).toBeLessThan(0.25);
    expect(computeVoiceDuckGain(3.2, windows)).toBe(1);
  });

  it('synthesizes finite stereo PCM samples and valid RIFF WAV header', () => {
    const measured: Record<string, number> = {};
    for (const l of DIALOGUE_LINES) measured[l.id] = 0.8;
    const shortTimeline = resolveComedyTimeline(measured, { fps: 10 });
    const { left, right } = synthesizeComedyBedAndSfx(shortTimeline);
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

describe('BLIND WAR deterministic comedy renderer', () => {
  it('renders identical bytes for identical frame indices in 16:9 and 9:16', () => {
    const timeline = buildDefaultComedyTimeline();
    for (const aspect of ['16:9', '9:16'] as const) {
      const { width, height } = getDimensions(aspect);
      const canvasA = createCanvas(width, height);
      const canvasB = createCanvas(width, height);
      const ctxA = canvasA.getContext('2d') as unknown as RenderContext2D;
      const ctxB = canvasB.getContext('2d') as unknown as RenderContext2D;

      const sampleFrame = timeline.scenes[1]!.startFrame + 40;
      renderFrame(ctxA, sampleFrame, timeline, aspect, { showSubtitles: true });
      renderFrame(ctxB, sampleFrame, timeline, aspect, { showSubtitles: true });

      expect(Buffer.compare(canvasA.data(), canvasB.data())).toBe(0);
    }
  });

  it('toggles speaker pop-in subtitles visually on canvas', () => {
    const timeline = buildDefaultComedyTimeline();
    const { width, height } = getDimensions('16:9');
    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext('2d') as unknown as RenderContext2D;

    const firstCue = timeline.lines[0]!.cues[0]!;
    const cueFrame = Math.floor(((firstCue.startSec + firstCue.endSec) / 2) * timeline.fps);

    renderFrame(ctx, cueFrame, timeline, '16:9', { showSubtitles: true });
    const withSubs = Buffer.from(canvas.data());

    renderFrame(ctx, cueFrame, timeline, '16:9', { showSubtitles: false });
    const withoutSubs = Buffer.from(canvas.data());

    expect(Buffer.compare(withSubs, withoutSubs)).not.toBe(0);
  });
});
