import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { PresenterId } from './presenters';
import {
  DIALOGUE_TURNS,
  DialogueTurn,
  ResolvedTimeline,
  VIDEO_FPS,
  resolveTwoPlayerTimeline,
} from './storyboard';

export const AUDIO_SAMPLE_RATE = 44100;

export const PRESENTER_NEURAL_VOICES: Readonly<Record<PresenterId, string>> = {
  alex: 'fr-FR-HenriNeural',
  maxime: 'fr-FR-RemyMultilingualNeural',
};

export interface VoiceClipResult {
  readonly turnId: string;
  readonly speaker: PresenterId;
  readonly filePath: string;
  readonly durationSec: number;
  readonly source: 'custom-mic' | 'edge-tts';
}

export interface TwoPlayerAudioBuildResult {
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
  turnId: string,
  customVoiceDir: string,
): string | null {
  for (const ext of ['.wav', '.mp3']) {
    const candidate = path.join(customVoiceDir, `${turnId}${ext}`);
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

function resolveTurnVoiceClip(
  turn: DialogueTurn,
  tempDir: string,
  customVoiceDir: string,
): VoiceClipResult {
  const customPath = findCustomVoiceOverride(turn.id, customVoiceDir);
  if (customPath) {
    const dur = probeAudioDuration(customPath);
    if (dur !== null) {
      return {
        turnId: turn.id,
        speaker: turn.speaker,
        filePath: customPath,
        durationSec: dur,
        source: 'custom-mic',
      };
    }
  }

  const mp3Path = path.join(tempDir, `voice-${turn.id}.mp3`);
  const voice = PRESENTER_NEURAL_VOICES[turn.speaker];
  const edgeRes = spawnSync(
    'edge-tts',
    [
      '--voice',
      voice,
      `--rate=${turn.rate ?? '+5%'}`,
      `--pitch=${turn.pitch ?? '+0Hz'}`,
      '--text',
      turn.text,
      '--write-media',
      mp3Path,
    ],
    { encoding: 'utf8', timeout: 20000 },
  );

  if (edgeRes.status === 0 && existsSync(mp3Path)) {
    const dur = probeAudioDuration(mp3Path);
    if (dur !== null) {
      return {
        turnId: turn.id,
        speaker: turn.speaker,
        filePath: mp3Path,
        durationSec: dur,
        source: 'edge-tts',
      };
    }
  }

  const stderrDetail = (edgeRes.stderr ?? '').trim().slice(0, 300);
  throw new Error(
    [
      `Could not synthesize expressive French voice for "${turn.id}" (${voice}).`,
      'Robotic TTS fallbacks (espeak/festival/SAPI) are intentionally disabled.',
      'To fix this:',
      '  1. Ensure "edge-tts" is installed (pip install edge-tts) with internet access, OR',
      `  2. Drop a real microphone recording at explainer-video/custom-voice/${turn.id}.wav (or .mp3).`,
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

function addWoodTap(
  left: Float32Array,
  right: Float32Array,
  atSec: number,
  gain = 0.28,
  pan = 0,
): void {
  const startIdx = Math.max(0, Math.round(atSec * AUDIO_SAMPLE_RATE));
  const count = Math.round(0.065 * AUDIO_SAMPLE_RATE);
  const lGain = gain * Math.sqrt((1 - pan) * 0.5);
  const rGain = gain * Math.sqrt((1 + pan) * 0.5);
  for (let i = 0; i < count; i++) {
    const idx = startIdx + i;
    if (idx >= left.length) break;
    const t = i / AUDIO_SAMPLE_RATE;
    const env = Math.exp(-t * 78);
    const body = Math.sin(2 * Math.PI * (310 - t * 1400) * t) * 0.72;
    const knock = Math.sin(2 * Math.PI * 820 * t) * Math.exp(-t * 140) * 0.35;
    const grain = deterministicNoise(idx) * Math.exp(-t * 190) * 0.28;
    const s = (body + knock + grain) * env;
    left[idx] = (left[idx] ?? 0) + s * lGain;
    right[idx] = (right[idx] ?? 0) + s * rGain;
  }
}

function addWallThud(
  left: Float32Array,
  right: Float32Array,
  atSec: number,
  gain = 0.34,
): void {
  const startIdx = Math.max(0, Math.round(atSec * AUDIO_SAMPLE_RATE));
  const count = Math.round(0.16 * AUDIO_SAMPLE_RATE);
  for (let i = 0; i < count; i++) {
    const idx = startIdx + i;
    if (idx >= left.length) break;
    const t = i / AUDIO_SAMPLE_RATE;
    const env = Math.min(1, t / 0.005) * Math.exp(-t * 28);
    const low = Math.sin(2 * Math.PI * (115 - t * 340) * t) * 0.85;
    const scrape = deterministicNoise(idx + 301) * Math.exp(-t * 95) * 0.25;
    const s = (low + scrape) * env * gain;
    left[idx] = (left[idx] ?? 0) + s;
    right[idx] = (right[idx] ?? 0) + s;
  }
}

function addScanHum(
  left: Float32Array,
  right: Float32Array,
  startSec: number,
  durationSec: number,
  gain = 0.14,
): void {
  const startIdx = Math.max(0, Math.round(startSec * AUDIO_SAMPLE_RATE));
  const count = Math.round(durationSec * AUDIO_SAMPLE_RATE);
  for (let i = 0; i < count; i++) {
    const idx = startIdx + i;
    if (idx >= left.length) break;
    const t = i / AUDIO_SAMPLE_RATE;
    const norm = i / Math.max(1, count);
    const env = Math.sin(Math.PI * norm);
    const freq = 340 + norm * 220;
    const s =
      (Math.sin(2 * Math.PI * freq * t) * 0.65 + Math.sin(2 * Math.PI * freq * 1.5 * t) * 0.35) *
      env *
      gain;
    left[idx] = (left[idx] ?? 0) + s;
    right[idx] = (right[idx] ?? 0) + s;
  }
}

function addXBlastThump(
  left: Float32Array,
  right: Float32Array,
  atSec: number,
  gain = 0.34,
): void {
  const startIdx = Math.max(0, Math.round(atSec * AUDIO_SAMPLE_RATE));
  const count = Math.round(0.45 * AUDIO_SAMPLE_RATE);
  let lp = 0;
  for (let i = 0; i < count; i++) {
    const idx = startIdx + i;
    if (idx >= left.length) break;
    const t = i / AUDIO_SAMPLE_RATE;
    const norm = i / count;
    const env = Math.min(1, t / 0.008) * Math.exp(-norm * 4.8);
    const sub = Math.sin(2 * Math.PI * (120 * Math.exp(-norm * 2.5) + 38) * t) * 0.85;
    lp = lp + 0.14 * (deterministicNoise(idx + 719) - lp);
    const s = (sub + lp * 0.45) * env * gain;
    left[idx] = (left[idx] ?? 0) + s;
    right[idx] = (right[idx] ?? 0) + s;
  }
}

function addShieldShatter(
  left: Float32Array,
  right: Float32Array,
  atSec: number,
  gain = 0.24,
): void {
  const startIdx = Math.max(0, Math.round(atSec * AUDIO_SAMPLE_RATE));
  const count = Math.round(0.38 * AUDIO_SAMPLE_RATE);
  const freqs = [1380, 1820, 2410, 3120];
  for (let i = 0; i < count; i++) {
    const idx = startIdx + i;
    if (idx >= left.length) break;
    const t = i / AUDIO_SAMPLE_RATE;
    const env = Math.exp(-t * 14);
    let glass = 0;
    for (const f of freqs) glass += Math.sin(2 * Math.PI * f * t) * 0.25;
    const sparkle = deterministicNoise(idx + 997) * Math.exp(-t * 24) * 0.45;
    const s = (glass + sparkle) * env * gain;
    left[idx] = (left[idx] ?? 0) + s;
    right[idx] = (right[idx] ?? 0) + s;
  }
}

export function computeVoiceDuckGain(
  timeSec: number,
  speechWindows: ReadonlyArray<{ startSec: number; endSec: number }>,
): number {
  const fadeTime = 0.16;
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

export function synthesizeTwoPlayerFoleyAndMusic(timeline: ResolvedTimeline): {
  left: Float32Array;
  right: Float32Array;
} {
  const totalSec = timeline.totalFrames / timeline.fps;
  const numSamples = Math.max(1, Math.round(totalSec * AUDIO_SAMPLE_RATE));
  const musicLeft = new Float32Array(numSamples);
  const musicRight = new Float32Array(numSamples);
  const foleyLeft = new Float32Array(numSamples);
  const foleyRight = new Float32Array(numSamples);

  const speechWindows = timeline.turns.map((t) => ({
    startSec: t.startFrame / timeline.fps,
    endSec: t.startFrame / timeline.fps + t.spokenDurationSec,
  }));

  const scale = [220.0, 261.63, 329.63, 392.0, 329.63, 293.66];
  const stepDur = 0.5;
  let roomLp = 0;

  for (let i = 0; i < numSamples; i++) {
    const t = i / AUDIO_SAMPLE_RATE;
    const fadeIn = Math.min(1, t / 0.8);
    const fadeOut = Math.min(1, Math.max(0, (totalSec - t) / 1.0));
    const duck = computeVoiceDuckGain(t, speechWindows);
    const env = fadeIn * fadeOut * duck;

    const bassFreq = t % 10 < 5 ? 55.0 : 43.65;
    const drone = Math.sin(2 * Math.PI * bassFreq * t) * 0.12;
    const stepIdx = Math.floor(t / stepDur);
    const localStepT = t - stepIdx * stepDur;
    const noteHz = scale[stepIdx % scale.length] ?? 261.63;
    const pluck = Math.sin(2 * Math.PI * noteHz * t) * Math.exp(-localStepT * 5.0) * 0.07;

    roomLp = roomLp + 0.015 * (deterministicNoise(i + 41) - roomLp);
    const roomTone = roomLp * 0.008;

    musicLeft[i] = (drone + pluck) * env + roomTone;
    musicRight[i] = (drone + pluck) * env + roomTone;
  }

  for (const turn of timeline.turns) {
    const s = turn.startFrame / timeline.fps;
    const d = turn.durationFrames / timeline.fps;
    switch (turn.sfxCue) {
      case 'setup-taps':
        addWoodTap(foleyLeft, foleyRight, s + d * 0.2, 0.26, -0.3);
        addWoodTap(foleyLeft, foleyRight, s + d * 0.45, 0.28, 0.25);
        addWoodTap(foleyLeft, foleyRight, s + d * 0.7, 0.26, -0.15);
        break;
      case 'mask-snap':
        addWoodTap(foleyLeft, foleyRight, s + d * 0.35, 0.26, 0.1);
        break;
      case 'revelateur-scan':
        addScanHum(foleyLeft, foleyRight, s + d * 0.22, 1.3, 0.15);
        addWoodTap(foleyLeft, foleyRight, s + d * 0.6, 0.26, 0);
        break;
      case 'wall-and-phase':
        addWallThud(foleyLeft, foleyRight, s + d * 0.22, 0.36);
        addWoodTap(foleyLeft, foleyRight, s + d * 0.65, 0.26, -0.1);
        break;
      case 'x-blast':
        addXBlastThump(foleyLeft, foleyRight, s + d * 0.38, 0.35);
        break;
      case 'shield-and-throw':
        addWoodTap(foleyLeft, foleyRight, s + d * 0.22, 0.26, -0.25);
        addWoodTap(foleyLeft, foleyRight, s + d * 0.62, 0.3, 0.1);
        break;
      case 'provoke-redirect':
        addScanHum(foleyLeft, foleyRight, s + d * 0.25, 1.2, 0.15);
        addWoodTap(foleyLeft, foleyRight, s + d * 0.55, 0.28, 0.2);
        break;
      case 'shatter-victory':
        addShieldShatter(foleyLeft, foleyRight, s + d * 0.18, 0.28);
        addWoodTap(foleyLeft, foleyRight, s + d * 0.45, 0.32, 0);
        break;
      default:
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
  if (res.status !== 0 || !res.stdout || res.stdout.length < 4) {
    return [];
  }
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

export function buildTwoPlayerAudioAndTimeline(options: {
  tempDir: string;
  customVoiceDir: string;
  browserMp3Path: string;
  srtPath: string;
}): TwoPlayerAudioBuildResult {
  mkdirSync(options.tempDir, { recursive: true });
  mkdirSync(path.dirname(options.browserMp3Path), { recursive: true });

  const clips: VoiceClipResult[] = DIALOGUE_TURNS.map((turn) =>
    resolveTurnVoiceClip(turn, options.tempDir, options.customVoiceDir),
  );

  const durationsById: Record<string, number> = {};
  for (const clip of clips) {
    durationsById[clip.turnId] = clip.durationSec;
  }

  const baseTimeline = resolveTwoPlayerTimeline(durationsById, {
    fps: VIDEO_FPS,
    masterAudioPath: '/blind-war-promo-audio.mp3',
    srtPath: '/blind-war-promo.srt',
  });

  // Build per-speaker RMS amplitude envelopes directly from each voice clip
  const alexEnv = new Array<number>(baseTimeline.totalFrames).fill(0);
  const maximeEnv = new Array<number>(baseTimeline.totalFrames).fill(0);

  clips.forEach((clip, idx) => {
    const turn = baseTimeline.turns[idx];
    if (!turn) return;
    const clipEnv = extractClipEnvelope(clip.filePath, baseTimeline.fps);
    const targetArr = clip.speaker === 'alex' ? alexEnv : maximeEnv;
    for (let f = 0; f < clipEnv.length; f++) {
      const globalF = turn.startFrame + f;
      if (globalF < targetArr.length) {
        targetArr[globalF] = clipEnv[f] ?? 0;
      }
    }
  });

  const timeline: ResolvedTimeline = {
    ...baseTimeline,
    speakerEnvelopes: { alex: alexEnv, maxime: maximeEnv },
  };

  const { left, right } = synthesizeTwoPlayerFoleyAndMusic(timeline);
  const bedWavPath = path.join(options.tempDir, 'tabletop-foley-music.wav');
  writeFileSync(bedWavPath, encodeStereoPcmWav(left, right, AUDIO_SAMPLE_RATE));

  const masterWavPath = path.join(options.tempDir, 'master-mix.wav');
  const totalSec = timeline.totalFrames / timeline.fps;

  const ffmpegInputs: string[] = ['-y', '-i', bedWavPath];
  const filterSteps: string[] = ['[0:a]volume=1.0[bed]'];
  const mixLabels: string[] = ['[bed]'];

  clips.forEach((clip, idx) => {
    const turn = timeline.turns[idx];
    if (!turn) return;
    ffmpegInputs.push('-i', clip.filePath);
    const delayMs = Math.max(0, Math.round((turn.startFrame / timeline.fps) * 1000));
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
      totalSec.toFixed(3),
      '-ar',
      String(AUDIO_SAMPLE_RATE),
      '-ac',
      '2',
      masterWavPath,
    ],
    { encoding: 'utf8', timeout: 30000 },
  );

  if (mixRes.status !== 0) {
    throw new Error(`ffmpeg two-player audio mix failed:\n${mixRes.stderr}`);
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
