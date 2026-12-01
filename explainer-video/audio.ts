import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import {
  ResolvedTimeline,
  SequenceSpec,
  TABLETOP_SEQUENCES,
  VIDEO_FPS,
  resolveTabletopTimeline,
} from './storyboard';

export const AUDIO_SAMPLE_RATE = 44100;
export const DEFAULT_NARRATOR_VOICE = 'fr-FR-HenriNeural';

export interface VoiceClipResult {
  readonly lineId: string;
  readonly sequenceId: string;
  readonly filePath: string;
  readonly durationSec: number;
  readonly source: 'custom-mic' | 'edge-tts';
}

export interface TabletopAudioBuildResult {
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
  lineId: string,
  customVoiceDir: string,
): string | null {
  for (const ext of ['.wav', '.mp3']) {
    const candidate = path.join(customVoiceDir, `${lineId}${ext}`);
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

function resolveSequenceVoiceClip(
  spec: SequenceSpec,
  tempDir: string,
  customVoiceDir: string,
  voiceName: string,
): VoiceClipResult {
  const customPath = findCustomVoiceOverride(spec.voiceLineId, customVoiceDir);
  if (customPath) {
    const dur = probeAudioDuration(customPath);
    if (dur !== null) {
      return {
        lineId: spec.voiceLineId,
        sequenceId: spec.id,
        filePath: customPath,
        durationSec: dur,
        source: 'custom-mic',
      };
    }
  }

  const mp3Path = path.join(tempDir, `voice-${spec.voiceLineId}.mp3`);
  const edgeRes = spawnSync(
    'edge-tts',
    [
      '--voice',
      voiceName,
      `--rate=${spec.rate}`,
      `--pitch=${spec.pitch}`,
      '--text',
      spec.narration,
      '--write-media',
      mp3Path,
    ],
    { encoding: 'utf8', timeout: 20000 },
  );

  if (edgeRes.status === 0 && existsSync(mp3Path)) {
    const dur = probeAudioDuration(mp3Path);
    if (dur !== null) {
      return {
        lineId: spec.voiceLineId,
        sequenceId: spec.id,
        filePath: mp3Path,
        durationSec: dur,
        source: 'edge-tts',
      };
    }
  }

  const stderrDetail = (edgeRes.stderr ?? '').trim().slice(0, 300);
  throw new Error(
    [
      `Could not synthesize expressive French voice for "${spec.voiceLineId}" (${voiceName}).`,
      'Robotic TTS fallbacks (espeak/festival/SAPI) are intentionally disabled.',
      'To fix this:',
      '  1. Ensure "edge-tts" is installed (pip install edge-tts) with internet access, OR',
      `  2. Drop a real microphone recording at explainer-video/custom-voice/${spec.voiceLineId}.wav (or .mp3).`,
      stderrDetail ? `edge-tts output: ${stderrDetail}` : '',
    ]
      .filter(Boolean)
      .join('\n'),
  );
}

/**
 * Encodes stereo [-1, 1] Float32 channels into a standard 16-bit PCM WAV Buffer.
 */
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

/**
 * Crisp wood-on-wood tabletop piece tap.
 */
function addWoodPieceTap(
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

/**
 * Heavy resin wall placement thud.
 */
function addHeavyWallThud(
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

/**
 * Subtle magnetic scan hum for Révélateur 3x3 reveal.
 */
function addMagneticScanHum(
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
    left[idx] = (left[idx] ?? 0) + s * 0.9;
    right[idx] = (right[idx] ?? 0) + s * 1.1;
  }
}

/**
 * Crisp X-blast thump for Bombardier.
 */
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

/**
 * Glass / energy shield shatter for Gardien shield breaking.
 */
function addShieldShatter(
  left: Float32Array,
  right: Float32Array,
  atSec: number,
  gain = 0.24,
): void {
  const startIdx = Math.max(0, Math.round(atSec * AUDIO_SAMPLE_RATE));
  const count = Math.round(0.38 * AUDIO_SAMPLE_RATE);
  const shardFreqs = [1380, 1820, 2410, 3120];
  for (let i = 0; i < count; i++) {
    const idx = startIdx + i;
    if (idx >= left.length) break;
    const t = i / AUDIO_SAMPLE_RATE;
    const env = Math.exp(-t * 14);
    let glass = 0;
    for (let k = 0; k < shardFreqs.length; k++) {
      glass += Math.sin(2 * Math.PI * (shardFreqs[k] ?? 1500) * t) * 0.25;
    }
    const sparkle = deterministicNoise(idx + 997) * Math.exp(-t * 24) * 0.45;
    const s = (glass + sparkle) * env * gain;
    left[idx] = (left[idx] ?? 0) + s * 1.05;
    right[idx] = (right[idx] ?? 0) + s * 0.95;
  }
}

export function computeVoiceDuckGain(
  timeSec: number,
  speechWindows: ReadonlyArray<{ startSec: number; endSec: number }>,
): number {
  const fadeTime = 0.2;
  const duckFloor = 0.24;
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
 * Generates deterministic stereo PCM WAV with quiet room tone, progressive mystery/strategy
 * background music (ducked under voice), and tactile real-life tabletop Foley SFX.
 */
export function synthesizeTabletopFoleyAndMusic(timeline: ResolvedTimeline): {
  left: Float32Array;
  right: Float32Array;
} {
  const totalSec = timeline.totalFrames / timeline.fps;
  const numSamples = Math.max(1, Math.round(totalSec * AUDIO_SAMPLE_RATE));
  const musicLeft = new Float32Array(numSamples);
  const musicRight = new Float32Array(numSamples);
  const foleyLeft = new Float32Array(numSamples);
  const foleyRight = new Float32Array(numSamples);

  const speechWindows = timeline.sequences.map((seq) => ({
    startSec: seq.startFrame / timeline.fps,
    endSec: seq.startFrame / timeline.fps + seq.spokenDurationSec,
  }));

  // 1. Progressive mystery/strategy tabletop music bed + subtle room ambience
  const mysteryScale = [220.0, 261.63, 329.63, 392.0, 329.63, 293.66]; // A3, C4, E4, G4, E4, D4
  const stepDur = 0.55;
  let roomLp = 0;

  for (let i = 0; i < numSamples; i++) {
    const t = i / AUDIO_SAMPLE_RATE;
    const progressRatio = t / Math.max(1, totalSec);
    const fadeIn = Math.min(1, t / 1.0);
    const fadeOut = Math.min(1, Math.max(0, (totalSec - t) / 1.2));
    const duck = computeVoiceDuckGain(t, speechWindows);
    const tension = 0.75 + 0.45 * progressRatio;
    const env = fadeIn * fadeOut * duck * tension;

    // Warm low cello-like drone (A1 / F1)
    const bassFreq = t % 12 < 6 ? 55.0 : 43.65;
    const drone = Math.sin(2 * Math.PI * bassFreq * t) * 0.13;

    // Gentle plucked acoustic/harp mystery ostinato
    const stepIdx = Math.floor(t / stepDur);
    const localStepT = t - stepIdx * stepDur;
    const noteHz = mysteryScale[stepIdx % mysteryScale.length] ?? 261.63;
    const pluck = Math.sin(2 * Math.PI * noteHz * t) * Math.exp(-localStepT * 4.8) * 0.075;
    const pan = stepIdx % 2 === 0 ? -0.3 : 0.3;

    // Very quiet warm room tone
    roomLp = roomLp + 0.015 * (deterministicNoise(i + 41) - roomLp);
    const roomTone = roomLp * 0.008;

    musicLeft[i] = (drone + pluck * (1 - pan * 0.45)) * env + roomTone;
    musicRight[i] = (drone + pluck * (1 + pan * 0.45)) * env + roomTone;
  }

  // 2. Synced real-life tabletop Foley SFX per sequence
  for (const seq of timeline.sequences) {
    const s = seq.startFrame / timeline.fps;
    const d = seq.durationFrames / timeline.fps;

    switch (seq.foleyCue) {
      case 'setup-taps':
        addWoodPieceTap(foleyLeft, foleyRight, s + d * 0.18, 0.25, -0.35);
        addWoodPieceTap(foleyLeft, foleyRight, s + d * 0.36, 0.28, -0.15);
        addWoodPieceTap(foleyLeft, foleyRight, s + d * 0.56, 0.24, 0.25);
        addWoodPieceTap(foleyLeft, foleyRight, s + d * 0.74, 0.28, 0.35);
        break;
      case 'hidden-announce':
        addWoodPieceTap(foleyLeft, foleyRight, s + d * 0.28, 0.3, -0.1);
        addWoodPieceTap(foleyLeft, foleyRight, s + d * 0.62, 0.22, 0.2);
        break;
      case 'revelateur-scan':
        addMagneticScanHum(foleyLeft, foleyRight, s + d * 0.18, 1.4, 0.15);
        addWoodPieceTap(foleyLeft, foleyRight, s + d * 0.56, 0.26, 0.1);
        break;
      case 'wall-and-blast':
        addHeavyWallThud(foleyLeft, foleyRight, s + d * 0.2, 0.36);
        addWoodPieceTap(foleyLeft, foleyRight, s + d * 0.48, 0.24, -0.2);
        addXBlastThump(foleyLeft, foleyRight, s + d * 0.72, 0.34);
        break;
      case 'shield-throw-provoke':
        addWoodPieceTap(foleyLeft, foleyRight, s + d * 0.22, 0.25, -0.3);
        addWoodPieceTap(foleyLeft, foleyRight, s + d * 0.56, 0.3, 0.05);
        addMagneticScanHum(foleyLeft, foleyRight, s + d * 0.74, 1.2, 0.14);
        break;
      case 'shatter-and-victory':
        addShieldShatter(foleyLeft, foleyRight, s + d * 0.16, 0.28);
        addWoodPieceTap(foleyLeft, foleyRight, s + d * 0.44, 0.32, 0);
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

/**
 * Full real-life tabletop audio pipeline:
 * 1. Load custom mic overrides or synthesize natural French narration via edge-tts
 * 2. Measure exact durations via ffprobe & resolve dynamic timeline
 * 3. Synthesize procedural tabletop Foley SFX & progressive mystery music
 * 4. Mix stereo master WAV + browser MP3 via ffmpeg
 */
export function buildTabletopAudioAndTimeline(options: {
  tempDir: string;
  customVoiceDir: string;
  browserMp3Path: string;
  srtPath: string;
  voiceName?: string;
}): TabletopAudioBuildResult {
  mkdirSync(options.tempDir, { recursive: true });
  mkdirSync(path.dirname(options.browserMp3Path), { recursive: true });

  const voiceName = options.voiceName ?? DEFAULT_NARRATOR_VOICE;
  const clips: VoiceClipResult[] = TABLETOP_SEQUENCES.map((spec) =>
    resolveSequenceVoiceClip(spec, options.tempDir, options.customVoiceDir, voiceName),
  );

  const durationsById: Record<string, number> = {};
  for (const clip of clips) {
    durationsById[clip.lineId] = clip.durationSec;
  }

  const timeline = resolveTabletopTimeline(durationsById, {
    fps: VIDEO_FPS,
    masterAudioPath: '/blind-war-trailer-audio.mp3',
    srtPath: '/blind-war-trailer.srt',
  });

  const { left, right } = synthesizeTabletopFoleyAndMusic(timeline);
  const bedWavPath = path.join(options.tempDir, 'tabletop-foley-music.wav');
  writeFileSync(bedWavPath, encodeStereoPcmWav(left, right, AUDIO_SAMPLE_RATE));

  const masterWavPath = path.join(options.tempDir, 'master-mix.wav');
  const totalSec = timeline.totalFrames / timeline.fps;

  const ffmpegInputs: string[] = ['-y', '-i', bedWavPath];
  const filterSteps: string[] = ['[0:a]volume=1.0[bed]'];
  const mixLabels: string[] = ['[bed]'];

  clips.forEach((clip, idx) => {
    const seq = timeline.sequences[idx];
    if (!seq) return;
    ffmpegInputs.push('-i', clip.filePath);
    const delayMs = Math.max(0, Math.round((seq.startFrame / timeline.fps) * 1000));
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
    throw new Error(`ffmpeg tabletop audio mix failed:\n${mixRes.stderr}`);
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
