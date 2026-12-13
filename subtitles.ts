import { SubtitleCue, SubtitleTrack } from '../types/media';

function parseTimestampToSeconds(raw: string): number {
  const cleaned = raw.trim().replace(',', '.');
  const parts = cleaned.split(':');
  if (parts.length === 3) {
    const hours = Number(parts[0]);
    const minutes = Number(parts[1]);
    const seconds = Number(parts[2]);
    if ([hours, minutes, seconds].some((n) => Number.isNaN(n))) return NaN;
    return hours * 3600 + minutes * 60 + seconds;
  }
  if (parts.length === 2) {
    const minutes = Number(parts[0]);
    const seconds = Number(parts[1]);
    if ([minutes, seconds].some((n) => Number.isNaN(n))) return NaN;
    return minutes * 60 + seconds;
  }
  return NaN;
}

function stripSubtitleMarkup(text: string): string {
  return text
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/\{\\[^}]+\}/g, '')
    .trim();
}

export function parseSubtitleText(
  content: string,
  fileName: string
): SubtitleTrack {
  const normalized = content
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n');

  const isVtt =
    fileName.toLowerCase().endsWith('.vtt') ||
    normalized.trimStart().startsWith('WEBVTT');

  const blocks = normalized.split(/\n{2,}/);
  const cues: SubtitleCue[] = [];

  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i].trim();
    if (!block) continue;

    // Skip WebVTT header, NOTE, STYLE, REGION blocks
    if (
      isVtt &&
      (block.startsWith('WEBVTT') ||
        block.startsWith('NOTE') ||
        block.startsWith('STYLE') ||
        block.startsWith('REGION'))
    ) {
      continue;
    }

    const lines = block.split('\n');
    const timingLineIndex = lines.findIndex((line) => line.includes('-->'));
    if (timingLineIndex === -1) continue;

    const timingLine = lines[timingLineIndex];
    const [startRaw, endAndSettingsRaw] = timingLine.split('-->');
    if (!startRaw || !endAndSettingsRaw) continue;

    const endToken = endAndSettingsRaw.trim().split(/\s+/)[0];
    const startTime = parseTimestampToSeconds(startRaw);
    const endTime = parseTimestampToSeconds(endToken);

    if (
      !Number.isFinite(startTime) ||
      !Number.isFinite(endTime) ||
      endTime <= startTime
    ) {
      continue;
    }

    const rawText = lines.slice(timingLineIndex + 1).join('\n');
    const cleanText = stripSubtitleMarkup(rawText);
    if (!cleanText) continue;

    cues.push({
      id: `cue-${i}-${Math.round(startTime * 1000)}`,
      startTime,
      endTime,
      text: cleanText,
    });
  }

  cues.sort((a, b) => a.startTime - b.startTime);

  const label =
    fileName.replace(/\.[^/.]+$/, '').replace(/[._]+/g, ' ').trim() ||
    fileName;

  return {
    id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    label,
    fileName,
    format: isVtt ? 'vtt' : 'srt',
    cues,
  };
}

export async function parseSubtitleFile(file: File): Promise<SubtitleTrack> {
  const text = await file.text();
  return parseSubtitleText(text, file.name);
}

export function findActiveSubtitleCue(
  cues: SubtitleCue[],
  currentTime: number,
  offsetSeconds: number
): SubtitleCue | null {
  if (!cues.length) return null;
  // Positive delay means subtitles appear later -> subtract offset from video time
  const effectiveTime = currentTime - offsetSeconds;
  if (effectiveTime < 0) return null;

  for (let i = 0; i < cues.length; i++) {
    const cue = cues[i];
    if (effectiveTime >= cue.startTime && effectiveTime <= cue.endTime) {
      return cue;
    }
    if (cue.startTime > effectiveTime) {
      break;
    }
  }
  return null;
}

export function computeCombinedVideoFilter(
  toneMapping: string,
  brightness: number,
  contrast: number,
  saturation: number
): string {
  let presetContrast = 1;
  let presetSaturate = 1;
  let presetBrightness = 1;
  let presetSepia = 0;

  switch (toneMapping) {
    case 'vivid':
      presetContrast = 1.08;
      presetSaturate = 1.16;
      presetBrightness = 1.03;
      break;
    case 'cinema-soft':
      presetContrast = 0.95;
      presetSaturate = 0.92;
      presetBrightness = 1.02;
      presetSepia = 0.05;
      break;
    case 'reference':
      presetContrast = 1.01;
      presetSaturate = 0.97;
      presetBrightness = 1.0;
      break;
    case 'auto':
    default:
      presetContrast = 1.03;
      presetSaturate = 1.04;
      presetBrightness = 1.0;
      break;
  }

  const finalBrightness = Number(((brightness / 100) * presetBrightness).toFixed(3));
  const finalContrast = Number(((contrast / 100) * presetContrast).toFixed(3));
  const finalSaturate = Number(((saturation / 100) * presetSaturate).toFixed(3));

  const parts = [
    `brightness(${finalBrightness})`,
    `contrast(${finalContrast})`,
    `saturate(${finalSaturate})`,
  ];
  if (presetSepia > 0) {
    parts.push(`sepia(${presetSepia})`);
  }
  return parts.join(' ');
}
