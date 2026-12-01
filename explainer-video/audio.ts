import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import {
  DIALOGUE_LINES,
  DialogueLine,
  ResolvedTimeline,
  VIDEO_FPS,
  resolveComedyTimeline,
} from './storyboard';

export const AUDIO_SAMPLE_RATE = 44100;

export const NEURAL_VOICE_MAP = {
  leo: 'fr-FR-HenriNeural',
  sam: 'fr-FR-RemyMultilingualNeural',
} as const;

export interface VoiceClipResult {
  readonly lineId: string;
  readonly speaker: 'leo' | 'sam';
  readonly filePath: string;
  readonly durationSec: number;
  readonly source: 'custom-mic' | 'edge-tts';
}

export interface ComedyAudioBuildResult {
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

/**
 * Checks explainer-video/custom-voice/ for a real mic recording matching line.id (.wav or .mp3).
 */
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

function resolveLineVoiceClip(
  line: DialogueLine,
  tempDir: string,
  customVoiceDir: string,
): VoiceClipResult {
  // 1. Priority: real user mic recording in explainer-video/custom-voice/
  const customPath = findCustomVoiceOverride(line.id, customVoiceDir);
  if (customPath) {
    const dur = probeAudioDuration(customPath);
    if (dur !== null) {
      return {
        lineId: line.id,
        speaker: line.speaker,
        filePath: customPath,
        durationSec: dur,
        source: 'custom-mic',
      };
    }
  }

  // 2. Expressive neural French voice via edge-tts (strictly NO robotic espeak/SAPI fallback)
  const mp3Path = path.join(tempDir, `voice-${line.id}.mp3`);
  const voice = NEURAL_VOICE_MAP[line.speaker];
  const args = [
    '--voice',
    voice,
    `--rate=${line.rate ?? '+10%'}`,
    `--pitch=${line.pitch ?? '+0Hz'}`,
    '--text',
    line.text,
    '--write-media',
    mp3Path,
  ];

  const edgeRes = spawnSync('edge-tts', args, { encoding: 'utf8', timeout: 20000 });
  if (edgeRes.status === 0 && existsSync(mp3Path)) {
    const dur = probeAudioDuration(mp3Path);
    if (dur !== null) {
      return {
        lineId: line.id,
        speaker: line.speaker,
        filePath: mp3Path,
        durationSec: dur,
        source: 'edge-tts',
      };
    }
  }

  const stderrDetail = (edgeRes.stderr ?? '').trim().slice(0, 300);
  throw new Error(
    [
      `Could not synthesize expressive neural voice for line "${line.id}" (${voice}).`,
      'Robotic TTS fallbacks (espeak/SAPI) are intentionally disabled.',
      'To fix this:',
      '  1. Ensure "edge-tts" is installed (pip install edge-tts) and you have internet access, OR',
      `  2. Drop your own real microphone recording at explainer-video/custom-voice/${line.id}.wav (or .mp3).`,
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

function addToneBurst(
  left: Float32Array,
  right: Float32Array,
  startSec: number,
  durationSec: number,
  freqHz: number,
  gain: number,
  pan = 0,
  harmonicMix = 0.25,
): void {
  const startIdx = Math.max(0, Math.round(startSec * AUDIO_SAMPLE_RATE));
  const count = Math.round(durationSec * AUDIO_SAMPLE_RATE);
  const leftGain = gain * Math.sqrt((1 - pan) * 0.5);
  const rightGain = gain * Math.sqrt((1 + pan) * 0.5);

  for (let i = 0; i < count; i++) {
    const idx = startIdx + i;
    if (idx >= left.length) break;
    const t = i / AUDIO_SAMPLE_RATE;
    const norm = i / Math.max(1, count);
    const env = Math.min(1, t / 0.01) * Math.exp(-norm * 4.5);
    const wave =
      Math.sin(2 * Math.PI * freqHz * t) +
      harmonicMix * Math.sin(2 * Math.PI * freqHz * 2 * t) * 0.5;
    left[idx] = (left[idx] ?? 0) + wave * env * leftGain;
    right[idx] = (right[idx] ?? 0) + wave * env * rightGain;
  }
}

function addChessClick(
  left: Float32Array,
  right: Float32Array,
  atSec: number,
  gain = 0.28,
): void {
  const startIdx = Math.max(0, Math.round(atSec * AUDIO_SAMPLE_RATE));
  const count = Math.round(0.055 * AUDIO_SAMPLE_RATE);
  for (let i = 0; i < count; i++) {
    const idx = startIdx + i;
    if (idx >= left.length) break;
    const t = i / AUDIO_SAMPLE_RATE;
    const env = Math.exp(-t * 85);
    const thud = Math.sin(2 * Math.PI * (240 - t * 1800) * t);
    const snap = deterministicNoise(idx) * Math.exp(-t * 160) * 0.45;
    const sample = (thud * 0.75 + snap) * env * gain;
    left[idx] = (left[idx] ?? 0) + sample;
    right[idx] = (right[idx] ?? 0) + sample;
  }
}

function addRecordScratchAndSubDrop(
  left: Float32Array,
  right: Float32Array,
  atSec: number,
  gain = 0.32,
): void {
  // Vinyl record scratch (0..0.22s)
  const scratchStart = Math.max(0, Math.round(atSec * AUDIO_SAMPLE_RATE));
  const scratchCount = Math.round(0.22 * AUDIO_SAMPLE_RATE);
  for (let i = 0; i < scratchCount; i++) {
    const idx = scratchStart + i;
    if (idx >= left.length) break;
    const t = i / AUDIO_SAMPLE_RATE;
    const norm = i / scratchCount;
    const sweepFreq = 950 - norm * 750 + Math.sin(t * 90) * 180;
    const grit = Math.sin(2 * Math.PI * sweepFreq * t) * 0.65 + deterministicNoise(idx) * 0.35;
    const env = Math.sin(Math.PI * norm);
    const sample = grit * env * gain * 0.7;
    left[idx] = (left[idx] ?? 0) + sample;
    right[idx] = (right[idx] ?? 0) + sample;
  }

  // Sub-bass impact drop (0.18..0.85s)
  const dropStart = Math.max(0, Math.round((atSec + 0.18) * AUDIO_SAMPLE_RATE));
  const dropCount = Math.round(0.65 * AUDIO_SAMPLE_RATE);
  for (let i = 0; i < dropCount; i++) {
    const idx = dropStart + i;
    if (idx >= left.length) break;
    const t = i / AUDIO_SAMPLE_RATE;
    const norm = i / dropCount;
    const freq = 115 * Math.exp(-norm * 2.4) + 36;
    const env = Math.min(1, t / 0.008) * Math.exp(-norm * 3.8);
    const sample = Math.sin(2 * Math.PI * freq * t) * env * gain * 1.1;
    left[idx] = (left[idx] ?? 0) + sample;
    right[idx] = (right[idx] ?? 0) + sample;
  }
}

function addCartoonShieldBonk(
  left: Float32Array,
  right: Float32Array,
  atSec: number,
  gain = 0.34,
): void {
  const startIdx = Math.max(0, Math.round(atSec * AUDIO_SAMPLE_RATE));
  const count = Math.round(0.42 * AUDIO_SAMPLE_RATE);
  for (let i = 0; i < count; i++) {
    const idx = startIdx + i;
    if (idx >= left.length) break;
    const t = i / AUDIO_SAMPLE_RATE;
    const norm = i / count;
    const env = Math.min(1, t / 0.004) * Math.exp(-norm * 6.5);
    // Metallic clang + comedic pitch-bend boing
    const clang =
      Math.sin(2 * Math.PI * 520 * t) * 0.5 +
      Math.sin(2 * Math.PI * 812 * t) * 0.35 +
      Math.sin(2 * Math.PI * (220 + Math.sin(t * 42) * 45) * t) * 0.45;
    const sample = clang * env * gain;
    left[idx] = (left[idx] ?? 0) + sample;
    right[idx] = (right[idx] ?? 0) + sample;
  }
}

function addWhooshSweep(
  left: Float32Array,
  right: Float32Array,
  startSec: number,
  durationSec: number,
  gain = 0.16,
): void {
  const startIdx = Math.max(0, Math.round(startSec * AUDIO_SAMPLE_RATE));
  const count = Math.round(durationSec * AUDIO_SAMPLE_RATE);
  let lp = 0;
  for (let i = 0; i < count; i++) {
    const idx = startIdx + i;
    if (idx >= left.length) break;
    const norm = i / Math.max(1, count);
    const env = Math.sin(Math.PI * norm);
    const alpha = 0.05 + 0.2 * Math.sin(Math.PI * norm);
    lp = lp + alpha * (deterministicNoise(idx + 511) - lp);
    const sample = lp * env * gain;
    left[idx] = (left[idx] ?? 0) + sample;
    right[idx] = (right[idx] ?? 0) + sample;
  }
}

export function computeVoiceDuckGain(
  timeSec: number,
  speechWindows: ReadonlyArray<{ startSec: number; endSec: number }>,
): number {
  const fadeTime = 0.14;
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
 * Generates deterministic stereo PCM WAV with subtle dual-world ambient music
 * and punchy comedy/tactical SFX synced to each dialogue beat.
 */
export function synthesizeComedyBedAndSfx(timeline: ResolvedTimeline): {
  left: Float32Array;
  right: Float32Array;
} {
  const totalSec = timeline.totalFrames / timeline.fps;
  const numSamples = Math.max(1, Math.round(totalSec * AUDIO_SAMPLE_RATE));
  const musicLeft = new Float32Array(numSamples);
  const musicRight = new Float32Array(numSamples);
  const sfxLeft = new Float32Array(numSamples);
  const sfxRight = new Float32Array(numSamples);

  const speechWindows = timeline.lines.map((l) => ({
    startSec: l.startFrame / timeline.fps,
    endSec: l.startFrame / timeline.fps + l.spokenDurationSec,
  }));

  // 1. Subtle dual-world upbeat tactical bed
  const arpNotes = [293.66, 349.23, 440.0, 523.25, 440.0, 392.0];
  const stepDur = 0.36;
  for (let i = 0; i < numSamples; i++) {
    const t = i / AUDIO_SAMPLE_RATE;
    const fadeIn = Math.min(1, t / 0.35);
    const fadeOut = Math.min(1, Math.max(0, (totalSec - t) / 0.8));
    const duck = computeVoiceDuckGain(t, speechWindows);
    const env = fadeIn * fadeOut * duck;

    const bassFreq = t % 4 < 2 ? 73.42 : 65.41;
    const bass = Math.sin(2 * Math.PI * bassFreq * t) * 0.13;
    const stepIdx = Math.floor(t / stepDur);
    const localStepT = t - stepIdx * stepDur;
    const noteHz = arpNotes[stepIdx % arpNotes.length] ?? 440;
    const pluck = Math.sin(2 * Math.PI * noteHz * t) * Math.exp(-localStepT * 6.5) * 0.075;
    const pan = stepIdx % 2 === 0 ? -0.35 : 0.35;

    musicLeft[i] = (bass + pluck * (1 - pan * 0.5)) * env;
    musicRight[i] = (bass + pluck * (1 + pan * 0.5)) * env;
  }

  // 2. Comedy & tactical SFX triggered by DialogueLine.sfxCue
  for (const line of timeline.lines) {
    const s = line.startFrame / timeline.fps;
    switch (line.sfxCue) {
      case 'bass-drop':
        addRecordScratchAndSubDrop(sfxLeft, sfxRight, s + 0.05, 0.28);
        break;
      case 'chess-click':
        addChessClick(sfxLeft, sfxRight, s + 0.25, 0.3);
        break;
      case 'mask-whoosh':
        addWhooshSweep(sfxLeft, sfxRight, s + 0.15, 0.7, 0.18);
        addToneBurst(sfxLeft, sfxRight, s + 0.35, 0.8, 329.63, 0.14, 0.35);
        break;
      case 'record-scratch':
        addRecordScratchAndSubDrop(sfxLeft, sfxRight, s + 0.02, 0.35);
        break;
      case 'stalker-radar':
        addChessClick(sfxLeft, sfxRight, s + 0.2, 0.26);
        addToneBurst(sfxLeft, sfxRight, s + 0.55, 0.4, 880.0, 0.14, 0.2, 0.1);
        addToneBurst(sfxLeft, sfxRight, s + 0.95, 0.4, 987.77, 0.13, -0.2, 0.1);
        break;
      case 'card-slam':
        addWhooshSweep(sfxLeft, sfxRight, s + 0.1, 0.45, 0.2);
        addToneBurst(sfxLeft, sfxRight, s + 0.4, 0.65, 523.25, 0.16, 0.3);
        addChessClick(sfxLeft, sfxRight, s + 1.1, 0.22);
        addChessClick(sfxLeft, sfxRight, s + 1.5, 0.22);
        break;
      case 'shield-bonk':
        addCartoonShieldBonk(sfxLeft, sfxRight, s + Math.max(0.4, line.spokenDurationSec * 0.55), 0.35);
        break;
      case 'royal-chime':
        addToneBurst(sfxLeft, sfxRight, s + 0.15, 1.0, 440.0, 0.16, -0.25);
        addToneBurst(sfxLeft, sfxRight, s + 0.22, 1.0, 659.25, 0.15, 0.25);
        break;
      case 'outro-chord':
        addToneBurst(sfxLeft, sfxRight, s + 0.1, 1.4, 293.66, 0.15, -0.35);
        addToneBurst(sfxLeft, sfxRight, s + 0.16, 1.4, 440.0, 0.15, 0.35);
        addToneBurst(sfxLeft, sfxRight, s + 0.22, 1.5, 587.33, 0.15, 0);
        break;
      case 'none':
        break;
    }
  }

  const outLeft = new Float32Array(numSamples);
  const outRight = new Float32Array(numSamples);
  for (let i = 0; i < numSamples; i++) {
    outLeft[i] = Math.tanh((musicLeft[i] ?? 0) + (sfxLeft[i] ?? 0));
    outRight[i] = Math.tanh((musicRight[i] ?? 0) + (sfxRight[i] ?? 0));
  }

  return { left: outLeft, right: outRight };
}

/**
 * Extracts a normalized [0..1] per-frame RMS amplitude envelope from a mono/stereo audio file
 * so character avatars bounce & animate mouths in exact sync with speech.
 */
function extractPerFrameAmplitudeEnvelope(
  voiceMixWavPath: string,
  totalFrames: number,
  fps: number,
): number[] {
  const probeRate = 8000;
  const res = spawnSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-i',
      voiceMixWavPath,
      '-ac',
      '1',
      '-ar',
      String(probeRate),
      '-f',
      's16le',
      'pipe:1',
    ],
    { maxBuffer: 64 * 1024 * 1024, timeout: 15000 },
  );

  if (res.status !== 0 || !res.stdout || res.stdout.length < 4) {
    return Array.from({ length: totalFrames }, () => 0.3);
  }

  const pcm = res.stdout;
  const totalSamples = Math.floor(pcm.length / 2);
  const samplesPerFrame = probeRate / fps;
  const envelope: number[] = [];

  for (let f = 0; f < totalFrames; f++) {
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
    // Boost and clamp into crisp [0..1] mouth-open range
    envelope.push(Number(Math.min(1, rms * 4.5).toFixed(3)));
  }

  return envelope;
}

/**
 * Full comedy audio pipeline:
 * 1. Load custom mic recordings or synthesize expressive neural French voices
 * 2. Measure exact durations & resolve dynamic timeline
 * 3. Mix dialogue-only track to extract per-frame RMS amplitude envelope
 * 4. Synthesize procedural comedy SFX & ducked ambient music
 * 5. Mix master stereo WAV + browser MP3
 */
export function buildComedyAudioAndTimeline(options: {
  tempDir: string;
  customVoiceDir: string;
  browserMp3Path: string;
  srtPath: string;
}): ComedyAudioBuildResult {
  mkdirSync(options.tempDir, { recursive: true });
  mkdirSync(path.dirname(options.browserMp3Path), { recursive: true });

  const clips: VoiceClipResult[] = DIALOGUE_LINES.map((line) =>
    resolveLineVoiceClip(line, options.tempDir, options.customVoiceDir),
  );

  const durationsById: Record<string, number> = {};
  for (const clip of clips) {
    durationsById[clip.lineId] = clip.durationSec;
  }

  const preliminaryTimeline = resolveComedyTimeline(durationsById, {
    fps: VIDEO_FPS,
    masterAudioPath: '/blind-war-audio.mp3',
    srtPath: '/blind-war-how-to-play.srt',
  });

  const totalSec = preliminaryTimeline.totalFrames / preliminaryTimeline.fps;

  // Build dialogue-only track first to extract accurate per-frame RMS lip-sync envelope
  const voiceInputs: string[] = ['-y'];
  const voiceFilters: string[] = [];
  const voiceLabels: string[] = [];

  clips.forEach((clip, idx) => {
    const line = preliminaryTimeline.lines[idx];
    if (!line) return;
    voiceInputs.push('-i', clip.filePath);
    const delayMs = Math.max(0, Math.round((line.startFrame / preliminaryTimeline.fps) * 1000));
    const label = `[v${idx}]`;
    voiceFilters.push(`[${idx}:a]adelay=${delayMs}|${delayMs},volume=1.35${label}`);
    voiceLabels.push(label);
  });

  const voiceOnlyWavPath = path.join(options.tempDir, 'voice-only.wav');
  const voiceMixRes = spawnSync(
    'ffmpeg',
    [
      ...voiceInputs,
      '-filter_complex',
      `${voiceFilters.join(';')};${voiceLabels.join('')}amix=inputs=${voiceLabels.length}:duration=longest:normalize=0,alimiter=limit=0.95[vout]`,
      '-map',
      '[vout]',
      '-t',
      totalSec.toFixed(3),
      '-ar',
      String(AUDIO_SAMPLE_RATE),
      '-ac',
      '2',
      voiceOnlyWavPath,
    ],
    { encoding: 'utf8', timeout: 30000 },
  );

  if (voiceMixRes.status !== 0) {
    throw new Error(`ffmpeg dialogue mix failed:\n${voiceMixRes.stderr}`);
  }

  const amplitudeEnvelope = extractPerFrameAmplitudeEnvelope(
    voiceOnlyWavPath,
    preliminaryTimeline.totalFrames,
    preliminaryTimeline.fps,
  );

  const timeline: ResolvedTimeline = {
    ...preliminaryTimeline,
    amplitudeEnvelope,
  };

  // Synthesize procedural comedy SFX & ducked music
  const { left, right } = synthesizeComedyBedAndSfx(timeline);
  const bedWavPath = path.join(options.tempDir, 'comedy-bed-sfx.wav');
  writeFileSync(bedWavPath, encodeStereoPcmWav(left, right, AUDIO_SAMPLE_RATE));

  const masterWavPath = path.join(options.tempDir, 'master-mix.wav');
  const finalMixRes = spawnSync(
    'ffmpeg',
    [
      '-y',
      '-i',
      bedWavPath,
      '-i',
      voiceOnlyWavPath,
      '-filter_complex',
      '[0:a][1:a]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95[outa]',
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

  if (finalMixRes.status !== 0) {
    throw new Error(`ffmpeg final master mix failed:\n${finalMixRes.stderr}`);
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
