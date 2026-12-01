import { easeOutBack } from './primitives';
import {
  BLIND_WAR_THEME,
  FONT_MONO,
  FONT_SANS,
  RenderContext2D,
  SpeakerId,
  traceRoundedRect,
} from './theme';

export interface SubtitleCue {
  readonly startSec: number;
  readonly endSec: number;
  readonly text: string;
  readonly speaker: SpeakerId;
  readonly highlightWords?: readonly string[];
}

export interface TimelineWithCues {
  readonly lines: ReadonlyArray<{
    readonly cues: readonly SubtitleCue[];
  }>;
}

/**
 * Splits a dialogue line into punchy 1-2 line TikTok-style subtitle cues
 * proportionally timed across the measured voice clip duration.
 */
export function splitDialogueIntoCues(
  text: string,
  speaker: SpeakerId,
  startSec: number,
  spokenDurationSec: number,
  highlightWords?: readonly string[],
): SubtitleCue[] {
  const clean = text.trim().replace(/\s+/g, ' ');
  if (!clean) return [];

  const rawClauses = clean
    .split(/(?<=[,:.?!…])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const segments: string[] = [];
  for (const clause of rawClauses) {
    if (clause.length <= 56) {
      const prev = segments[segments.length - 1];
      if (prev && prev.length + 1 + clause.length <= 50 && !/[.?!…:]$/.test(prev)) {
        segments[segments.length - 1] = `${prev} ${clause}`;
      } else {
        segments.push(clause);
      }
    } else {
      const words = clause.split(' ');
      const mid = Math.ceil(words.length / 2);
      segments.push(words.slice(0, mid).join(' '));
      segments.push(words.slice(mid).join(' '));
    }
  }

  const totalChars = segments.reduce((acc, seg) => acc + Math.max(1, seg.length), 0);
  const leadIn = 0.04;
  const usableDur = Math.max(0.9, spokenDurationSec - leadIn);

  let cursor = startSec + leadIn;
  return segments.map((seg, idx) => {
    const share = Math.max(1, seg.length) / totalChars;
    const segDur = usableDur * share;
    const segStart = cursor;
    const segEnd =
      idx === segments.length - 1 ? startSec + spokenDurationSec + 0.14 : cursor + segDur;
    cursor += segDur;
    return {
      startSec: Number(segStart.toFixed(3)),
      endSec: Number(segEnd.toFixed(3)),
      text: seg,
      speaker,
      highlightWords,
    };
  });
}

export function formatSrtTimestamp(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = Math.floor(safe % 60);
  const ms = Math.round((safe - Math.floor(safe)) * 1000);
  const pad2 = (n: number) => String(n).padStart(2, '0');
  const pad3 = (n: number) => String(n).padStart(3, '0');
  return `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)},${pad3(ms === 1000 ? 999 : ms)}`;
}

export function generateSrtContent(timeline: TimelineWithCues): string {
  const cues: SubtitleCue[] = [];
  for (const line of timeline.lines) {
    for (const cue of line.cues) {
      cues.push(cue);
    }
  }

  return cues
    .map((cue, idx) => {
      const speakerTag = cue.speaker === 'leo' ? 'LÉO' : 'SAM';
      return `${idx + 1}\n${formatSrtTimestamp(cue.startSec)} --> ${formatSrtTimestamp(cue.endSec)}\n[${speakerTag}] ${cue.text}\n`;
    })
    .join('\n');
}

export function getActiveSubtitleCue(
  timeline: TimelineWithCues,
  timeSec: number,
): SubtitleCue | null {
  for (const line of timeline.lines) {
    for (const cue of line.cues) {
      if (timeSec >= cue.startSec && timeSec <= cue.endSec) {
        return cue;
      }
    }
  }
  return null;
}

function wrapIntoTwoLines(
  ctx: RenderContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length >= 2) break;
    }
  }
  if (current && lines.length < 2) {
    lines.push(current);
  }
  return lines.slice(0, 2);
}

interface StyledToken {
  text: string;
  highlighted: boolean;
}

function tokenizeLineHighlights(
  line: string,
  highlightWords?: readonly string[],
): StyledToken[] {
  if (!highlightWords || highlightWords.length === 0) {
    return [{ text: line, highlighted: false }];
  }

  const normalizedTerms = highlightWords
    .map((w) => w.trim().toLowerCase())
    .filter(Boolean);
  const words = line.split(' ');
  return words.map((word, idx) => {
    const stripped = word.toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
    const isHit = normalizedTerms.some(
      (term) => term === stripped || term.split(' ').includes(stripped),
    );
    return {
      text: idx < words.length - 1 ? `${word} ` : word,
      highlighted: isHit && stripped.length >= 3,
    };
  });
}

/**
 * Renders punchy, speaker-color-coded TikTok-style dynamic subtitles with pop-in scale
 * inside a safe-zone obsidian pill.
 */
export function drawSubtitleOverlay(
  ctx: RenderContext2D,
  width: number,
  height: number,
  cue: SubtitleCue | null,
  timeSec: number,
  isVertical: boolean,
  enabled = true,
): void {
  if (!enabled || !cue) return;

  const isLeo = cue.speaker === 'leo';
  const speakerColor = isLeo ? BLIND_WAR_THEME.goldBright : BLIND_WAR_THEME.cyanRune;
  const popT = Math.min(1, Math.max(0, (timeSec - cue.startSec) / 0.18));
  const scale = 0.88 + 0.12 * easeOutBack(popT);

  ctx.save();
  const fontSize = isVertical ? 28 : 26;
  ctx.font = `800 ${fontSize}px ${FONT_SANS}`;
  const maxTextW = isVertical ? width - 220 : Math.min(1120, width - 340);
  const lines = wrapIntoTwoLines(ctx, cue.text, maxTextW);
  if (lines.length === 0) {
    ctx.restore();
    return;
  }

  const lineHeights = fontSize * 1.32;
  const longestLineW = Math.max(...lines.map((l) => ctx.measureText(l).width));
  const badgeW = 86;
  const pillW = Math.min(width - 84, Math.max(400, longestLineW + badgeW + 68));
  const pillH = lines.length === 1 ? 62 : 96;

  // Safe zone positioning: above progress bar (16:9) & well above TikTok bottom UI (9:16)
  const centerY = isVertical ? height - 275 : height - 134;
  ctx.translate(width / 2, centerY);
  ctx.scale(scale, scale);

  const pillX = -pillW / 2;
  const pillY = -pillH / 2;

  traceRoundedRect(ctx, pillX, pillY, pillW, pillH, 20);
  ctx.fillStyle = 'rgba(8, 6, 18, 0.94)';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.78)';
  ctx.shadowBlur = 20;
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.strokeStyle = speakerColor;
  ctx.lineWidth = 2.6;
  ctx.stroke();

  // Speaker badge on left inside pill
  const bx = pillX + 14;
  const by = -16;
  traceRoundedRect(ctx, bx, by, badgeW - 14, 32, 12);
  ctx.fillStyle = speakerColor;
  ctx.fill();

  ctx.fillStyle = '#090714';
  ctx.font = `800 14px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(isLeo ? 'LÉO' : 'SAM', bx + (badgeW - 14) / 2, 1);

  // Subtitle text lines
  ctx.font = `800 ${fontSize}px ${FONT_SANS}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const textAreaStart = pillX + badgeW + 18;
  const textAreaW = pillW - badgeW - 34;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    const lineW = ctx.measureText(line).width;
    let cursorX = textAreaStart + Math.max(0, (textAreaW - lineW) / 2);
    const lineY =
      lines.length === 1
        ? 1
        : -lineHeights * 0.5 + i * lineHeights + 2;

    const tokens = tokenizeLineHighlights(line, cue.highlightWords);
    for (const token of tokens) {
      ctx.fillStyle = token.highlighted ? speakerColor : BLIND_WAR_THEME.textLight;
      ctx.fillText(token.text, cursorX, lineY);
      cursorX += ctx.measureText(token.text).width;
    }
  }

  ctx.restore();
}
