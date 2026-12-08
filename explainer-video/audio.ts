import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { PresenterId } from './presenters';
import {
  ACTION_BEATS,
  ActionBeat,
  ResolvedTimeline,
  VIDEO_FPS,
  resolveActionTimeline,
} from './storyboard';

export const AUDIO_SAMPLE_RATE = 44100;

export const PRESENTER_NEURAL_VOICES: Readonly<Record<PresenterId, string>> = {
  alex: 'fr-FR-HenriNeural',
  maxime: 'fr-FR-RemyMultilingualNeural',
};

export interface VoiceClipResult {
  readonly beatId: string;
  readonly speaker: PresenterId;
  readonly filePath: string;
  readonly durationSec: number;
  readonly source: 'custom-mic' | 'edge-tts';
}

export interface ActionAudioBuildResult {
  readonly timeline: ResolvedTimeline;
  readonly masterWavPath: string;
  readonly browserMp3Path: string;
  readonly clips: readonly VoiceClipResult[];
}

export function probeAudioDuration(filePath: string): number | null {
  const res = spawnSync(
    'ffprobe',
    [
      '-v',
      'error',
      '-show_entries',
      'format=duration',
      '-of',
      'default=noprint_wrappers=1:nokey=1',
      filePath,
    ],
    { encoding: 'utf8', timeout: 8000 },
  );
  if (res.status !== 0 || !res.stdout) return null;
  const parsed = Number.parseFloat(res.stdout.trim());
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function findCustomVoiceOverride(
  beatId: string,
  customVoiceDir: string,
): string | null {
  for (const ext of ['.wav', '.mp3']) {
    const candidate = path.join(customVoiceDir, `${beatId}${ext}`);
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

function resolveBeatVoiceClip(
  beat: ActionBeat,
  tempDir: string,
  customVoiceDir: string,
): VoiceClipResult {
  const customPath = findCustomVoiceOverride(beat.id, customVoiceDir);
  if (customPath) {
    const dur = probeAudioDuration(customPath);
    if (dur !== null) {
      return {
        beatId: beat.id,
        speaker: beat.speaker,
        filePath: customPath,
        durationSec: dur,
        source: 'custom-mic',
      };
    }
  }

  const mp3Path = path.join(tempDir, `voice-${beat.id}.mp3`);
  const voice = PRESENTER_NEURAL_VOICES[beat.speaker];
  const edgeRes = spawnSync(
    'edge-tts',
    [
      '--voice',
      voice,
      `--rate=${beat.rate}`,
      `--pitch=${beat.pitch}`,
      '--text',
      beat.text,
      '--write-media',
      mp3Path,
    ],
    { encoding: 'utf8', timeout: 20000 },
  );

  if (edgeRes.status === 0 && existsSync(mp3Path)) {
    const dur = probeAudioDuration(mp3Path);
    if (dur !== null) {
      return {
        beatId: beat.id,
        speaker: beat.speaker,
        filePath: mp3Path,
        durationSec: dur,
        source: 'edge-tts',
      };
    }
  }

  const stderrDetail = (edgeRes.stderr ?? '').trim().slice(0, 300);
  throw new Error(
    [
      `Could not synthesize expressive French voice for "${beat.id}" (${voice}).`,
      'Robotic TTS fallbacks (espeak/festival/SAPI) are intentionally disabled.',
      'To fix this:',
      '  1. Ensure "edge-tts" is installed (pip install edge-tts) with internet access, OR',
      `  2. Drop a real microphone recording at explainer-video/custom-voice/${beat.id}.wav (or .mp3).`,
      stderrDetail ? `edge-tts output: ${stderrDetail}` : '',
    ]
      .filter(Boolean)
      .join('\n'),
  );
}

export function encodeStereoPcmWav(
  left: Float32Array,
  right: Float32Array,
  sampleRate = AUDIO_SAMPLE_RATE,
): Buffer {
  const numSamples = Math.min(left.length, right.length);
  const dataBytes = numSamples * 4;
  const buf = Buffer.alloc(44 + dataBytes);

  buf.write('RIFF', 0, 'ascii');
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write('WAVE', 8, 'ascii');
  buf.write('fmt ', 12, 'ascii');
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36, 'ascii');
  buf.writeUInt32LE(dataBytes, 40);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const l = Math.max(-1, Math.min(1, left[i] ?? 0));
    const r = Math.max(-1, Math.min(1, right[i] ?? 0));
    buf.writeInt16LE(Math.round(l * 32767), offset);
    buf.writeInt16LE(Math.round(r * 32767), offset + 2);
    offset += 4;
  }

  return buf;
}

function deterministicNoise(index: number): number {
  const x = Math.sin(index * 12.9898 + 78.233) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}

function addWhipWhoosh(left: Float32Array, right: Float32Array, atSec: number, gain = 0.24): void {
  const startIdx = Math.max(0, Math.round(atSec * AUDIO_SAMPLE_RATE));
  const count = Math.round(0.24 * AUDIO_SAMPLE_RATE);
  let lp = 0;
  for (let i = 0; i < count; i++) {
    const idx = startIdx + i;
    if (idx >= left.length) break;
    const norm = i / count;
    const env = Math.sin(Math.PI * norm);
    lp = lp + (0.08 + 0.22 * env) * (deterministicNoise(idx + 173) - lp);
    const s = lp * env * gain;
    left[idx] = (left[idx] ?? 0) + s * (1.1 - norm * 0.2);
    right[idx] = (right[idx] ?? 0) + s * (0.9 + norm * 0.2);
  }
}

function addWoodSlam(left: Float32Array, right: Float32Array, atSec: number, gain = 0.34): void {
  const startIdx = Math.max(0, Math.round(atSec * AUDIO_SAMPLE_RATE));
  const count = Math.round(0.085 * AUDIO_SAMPLE_RATE);
  for (let i = 0; i < count; i++) {
    const idx = startIdx + i;
    if (idx >= left.length) break;
    const t = i / AUDIO_SAMPLE_RATE;
    const env = Math.exp(-t * 62);
    const body = Math.sin(2 * Math.PI * (240 - t * 1100) * t) * 0.8;
    const snap = deterministicNoise(idx) * Math.exp(-t * 170) * 0.35;
    const s = (body + snap) * env * gain;
    left[idx] = (left[idx] ?? 0) + s;
    right[idx] = (right[idx] ?? 0) + s;
  }
}

function addXBlast(left: Float32Array, right: Float32Array, atSec: number, gain = 0.36): void {
  const startIdx = Math.max(0, Math.round(atSec * AUDIO_SAMPLE_RATE));
  const count = Math.round(0.38 * AUDIO_SAMPLE_RATE);
  let lp = 0;
  for (let i = 0; i < count; i++) {
    const idx = startIdx + i;
    if (idx >= left.length) break;
    const t = i / AUDIO_SAMPLE_RATE;
    const norm = i / count;
    const env = Math.min(1, t / 0.006) * Math.exp(-norm * 5.2);
    const sub = Math.sin(2 * Math.PI * (125 * Math.exp(-norm * 2.6) + 38) * t) * 0.85;
    lp = lp + 0.16 * (deterministicNoise(idx + 509) - lp);
    const s = (sub + lp * 0.45) * env * gain;
    left[idx] = (left[idx] ?? 0) + s;
    right[idx] = (right[idx] ?? 0) + s;
  }
}

function addShieldShatter(left: Float32Array, right: Float32Array, atSec: number, gain = 0.25): void {
  const startIdx = Math.max(0, Math.round(atSec * AUDIO_SAMPLE_RATE));
  const count = Math.round(0.32 * AUDIO_SAMPLE_RATE);
  const freqs = [1480, 1960, 2620, 3290];
  for (let i = 0; i < count; i++) {
    const idx = startIdx + i;
    if (idx >= left.length) break;
    const t = i / AUDIO_SAMPLE_RATE;
    const env = Math.exp(-t * 15);
    let glass = 0;
    for (const f of freqs) glass += Math.sin(2 * Math.PI * f * t) * 0.25;
    const s = (glass + deterministicNoise(idx + 881) * Math.exp(-t * 25) * 0.4) * env * gain;
    left[idx] = (left[idx] ?? 0) + s;
    right[idx] = (right[idx] ?? 0) + s;
  }
}

export function computeVoiceDuckGain(
  timeSec: number,
  speechWindows: ReadonlyArray<{ startSec: number; endSec: number }>,
): number {
  const fadeTime = 0.12;
  const duckFloor = 0.22;
  let minGain = 1;
  for (const win of speechWindows) {
    if (timeSec >= win.startSec - fadeTime && timeSec <= win.endSec + fadeTime) {
      if (timeSec < win.startSec) {
        const t = (timeSec - (win.startSec - fadeTime)) / fadeTime;
        const g = 1 - (1 - duckFloor) * (0.5 - 0.5 * Math.cos(Math.PI * t));
        minGain = Math.min(minGain, g);
      } else if (timeSec > win.endSec) {
        const t = (timeSec - win.endSec) / fadeTime;
        const g = duckFloor + (1 - duckFloor) * (0.5 - 0.5 * Math.cos(Math.PI * t));
        minGain = Math.min(minGain, g);
      } else {
        minGain = Math.min(minGain, duckFloor);
      }
    }
  }
  return minGain;
}

/**
 * Synthesizes high-energy cinematic percussion/bass score (ducked under voice)
 * + punchy tabletop Foley SFX (wood slams, whip-pans, X-blast, shield shatter).
 */
export function synthesizeActionScoreAndFoley(timeline: ResolvedTimeline): {
  left: Float32Array;
  right: Float32Array;
} {
  const totalSec = timeline.durationSec;
  const numSamples = Math.max(1, Math.round(totalSec * AUDIO_SAMPLE_RATE));
  const musicLeft = new Float32Array(numSamples);
  const musicRight = new Float32Array(numSamples);
  const foleyLeft = new Float32Array(numSamples);
  const foleyRight = new Float32Array(numSamples);

  const speechWindows = timeline.beats.map((b) => ({
    startSec: b.startFrame / timeline.fps,
    endSec: b.startFrame / timeline.fps + b.spokenDurationSec,
  }));

  // Driving 125 BPM cinematic percussion & bass pulse
  const beatDur = 0.48;
  for (let i = 0; i < numSamples; i++) {
    const t = i / AUDIO_SAMPLE_RATE;
    const fadeIn = Math.min(1, t / 0.2);
    const fadeOut = Math.min(1, Math.max(0, (totalSec - t) / 0.6));
    const duck = computeVoiceDuckGain(t, speechWindows);
    const env = fadeIn * fadeOut * duck;

    const localBeat = t % beatDur;
    const kick = Math.sin(2 * Math.PI * (95 * Math.exp(-localBeat * 18) + 42) * localBeat) * Math.exp(-localBeat * 14) * 0.24;
    const bassFreq = t % 3.84 < 1.92 ? 55.0 : 49.0;
    const bass = Math.sin(2 * Math.PI * bassFreq * t) * 0.14;

    musicLeft[i] = (kick + bass) * env;
    musicRight[i] = (kick + bass) * env;
  }

  for (const beat of timeline.beats) {
    const s = beat.startFrame / timeline.fps;
    const d = beat.durationFrames / timeline.fps;
    switch (beat.sfxCue) {
      case 'piece-place':
        addWoodSlam(foleyLeft, foleyRight, s + d * 0.56, 0.28);
        break;
      case 'mask-snap':
        addWoodSlam(foleyLeft, foleyRight, s + d * 0.48, 0.24);
        break;
      case 'announce-tap':
        addWoodSlam(foleyLeft, foleyRight, s + d * 0.22, 0.24);
        addWoodSlam(foleyLeft, foleyRight, s + d * 0.55, 0.22);
        break;
      case 'reveal-scan':
        addWhipWhoosh(foleyLeft, foleyRight, s + d * 0.2, 0.2);
        addShieldShatter(foleyLeft, foleyRight, s + d * 0.52, 0.22);
        break;
      case 'wall-thud':
        addWoodSlam(foleyLeft, foleyRight, s + d * 0.14, 0.34);
        addWhipWhoosh(foleyLeft, foleyRight, s + d * 0.48, 0.2);
        break;
      case 'bomb-blast':
        addXBlast(foleyLeft, foleyRight, s + d * 0.28, 0.34);
        addWoodSlam(foleyLeft, foleyRight, s + d * 0.62, 0.22);
        break;
      case 'shield-chime':
        addShieldShatter(foleyLeft, foleyRight, s + d * 0.32, 0.28);
        addWoodSlam(foleyLeft, foleyRight, s + d * 0.6, 0.22);
        break;
      case 'throw-whoosh':
        addWhipWhoosh(foleyLeft, foleyRight, s + d * 0.18, 0.24);
        addWoodSlam(foleyLeft, foleyRight, s + d * 0.44, 0.28);
        break;
      case 'provoke-pulse':
        addShieldShatter(foleyLeft, foleyRight, s + d * 0.18, 0.24);
        addWoodSlam(foleyLeft, foleyRight, s + d * 0.52, 0.26);
        break;
      case 'ultimate-gong':
        addWoodSlam(foleyLeft, foleyRight, s + d * 0.24, 0.36);
        addWhipWhoosh(foleyLeft, foleyRight, s + d * 0.56, 0.28);
        break;
      case 'final-capture':
        addWoodSlam(foleyLeft, foleyRight, s + d * 0.42, 0.38);
        break;
      case 'outro-chord':
        addShieldShatter(foleyLeft, foleyRight, s + 0.12, 0.2);
        break;
    }
  }

  const outLeft = new Float32Array(numSamples);
  const outRight = new Float32Array(numSamples);
  for (let i = 0; i < numSamples; i++) {
    outLeft[i] = Math.tanh((musicLeft[i] ?? 0) + (foleyLeft[i] ?? 0));
    outRight[i] = Math.tanh((musicRight[i] ?? 0) + (foleyRight[i] ?? 0));
  }
  return { left: outLeft, right: outRight };
}

function extractClipEnvelope(filePath: string, fps: number): number[] {
  const probeRate = 8000;
  const res = spawnSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-i',
      filePath,
      '-ac',
      '1',
      '-ar',
      String(probeRate),
      '-f',
      's16le',
      'pipe:1',
    ],
    { maxBuffer: 32 * 1024 * 1024, timeout: 15000 },
  );
  if (res.status !== 0 || !res.stdout || res.stdout.length < 4) return [];
  const pcm = res.stdout;
  const totalSamples = Math.floor(pcm.length / 2);
  const samplesPerFrame = probeRate / fps;
  const frameCount = Math.ceil(totalSamples / samplesPerFrame);
  const env: number[] = [];

  for (let f = 0; f < frameCount; f++) {
    const start = Math.floor(f * samplesPerFrame);
    const end = Math.min(totalSamples, Math.floor((f + 1) * samplesPerFrame));
    let sumSq = 0;
    let count = 0;
    for (let s = start; s < end; s++) {
      const val = pcm.readInt16LE(s * 2) / 32768;
      sumSq += val * val;
      count++;
    }
    const rms = count > 0 ? Math.sqrt(sumSq / count) : 0;
    env.push(Number(Math.min(1, rms * 4.5).toFixed(3)));
  }
  return env;
}

export function buildActionAudioAndTimeline(options: {
  tempDir: string;
  customVoiceDir: string;
  browserMp3Path: string;
  srtPath: string;
}): ActionAudioBuildResult {
  mkdirSync(options.tempDir, { recursive: true });
  mkdirSync(path.dirname(options.browserMp3Path), { recursive: true });

  const clips: VoiceClipResult[] = ACTION_BEATS.map((beat) =>
    resolveBeatVoiceClip(beat, options.tempDir, options.customVoiceDir),
  );

  const durationsById: Record<string, number> = {};
  for (const clip of clips) {
    durationsById[clip.beatId] = clip.durationSec;
  }

  const baseTimeline = resolveActionTimeline(durationsById, {
    fps: VIDEO_FPS,
    masterAudioPath: '/blind-war-promo-audio.mp3',
    srtPath: '/blind-war-promo.srt',
  });

  const alexEnv = new Array<number>(baseTimeline.totalFrames).fill(0);
  const maximeEnv = new Array<number>(baseTimeline.totalFrames).fill(0);

  clips.forEach((clip, idx) => {
    const beat = baseTimeline.beats[idx];
    if (!beat) return;
    const clipEnv = extractClipEnvelope(clip.filePath, baseTimeline.fps);
    const targetArr = clip.speaker === 'alex' ? alexEnv : maximeEnv;
    for (let f = 0; f < clipEnv.length; f++) {
      const globalF = beat.startFrame + f;
      if (globalF < targetArr.length) targetArr[globalF] = clipEnv[f] ?? 0;
    }
  });

  const timeline: ResolvedTimeline = {
    ...baseTimeline,
    speakerEnvelopes: { alex: alexEnv, maxime: maximeEnv },
  };

  const { left, right } = synthesizeActionScoreAndFoley(timeline);
  const bedWavPath = path.join(options.tempDir, 'action-score-foley.wav');
  writeFileSync(bedWavPath, encodeStereoPcmWav(left, right, AUDIO_SAMPLE_RATE));

  const masterWavPath = path.join(options.tempDir, 'master-mix.wav');
  const ffmpegInputs: string[] = ['-y', '-i', bedWavPath];
  const filterSteps: string[] = ['[0:a]volume=1.0[bed]'];
  const mixLabels: string[] = ['[bed]'];

  clips.forEach((clip, idx) => {
    const beat = timeline.beats[idx];
    if (!beat) return;
    ffmpegInputs.push('-i', clip.filePath);
    const delayMs = Math.max(0, Math.round((beat.startFrame / timeline.fps) * 1000));
    const inputIdx = idx + 1;
    const label = `[v${idx}]`;
    filterSteps.push(`[${inputIdx}:a]adelay=${delayMs}|${delayMs},volume=1.35${label}`);
    mixLabels.push(label);
  });

  const filterComplex = [
    ...filterSteps,
    `${mixLabels.join('')}amix=inputs=${mixLabels.length}:duration=first:normalize=0,alimiter=limit=0.95[outa]`,
  ].join(';');

  const mixRes = spawnSync(
    'ffmpeg',
    [
      ...ffmpegInputs,
      '-filter_complex',
      filterComplex,
      '-map',
      '[outa]',
      '-t',
      timeline.durationSec.toFixed(3),
      '-ar',
      String(AUDIO_SAMPLE_RATE),
      '-ac',
      '2',
      masterWavPath,
    ],
    { encoding: 'utf8', timeout: 30000 },
  );

  if (mixRes.status !== 0) {
    throw new Error(`ffmpeg action audio mix failed:\n${mixRes.stderr}`);
  }

  const mp3Res = spawnSync(
    'ffmpeg',
    ['-y', '-i', masterWavPath, '-c:a', 'libmp3lame', '-b:a', '128k', options.browserMp3Path],
    { encoding: 'utf8', timeout: 20000 },
  );

  if (mp3Res.status !== 0) {
    throw new Error(`ffmpeg browser MP3 export failed:\n${mp3Res.stderr}`);
  }

  return {
    timeline,
    masterWavPath,
    browserMp3Path: options.browserMp3Path,
    clips,
  };
}
