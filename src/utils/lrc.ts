import type { LyricLine, ParsedLyrics } from "../types/lyrics";

const TIMESTAMP_REGEX = /\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g;
const TIMESTAMP_TEST_REGEX = /\[\d{1,3}:\d{1,2}(?:[.:]\d{1,3})?\]/;
const OFFSET_TAG_REGEX = /^\[offset:\s*([+-]?\d+)\s*\]$/i;
const META_TAG_REGEX = /^\[(ar|ti|al|au|by|length|re|ve|id):.*\]$/i;

const MIN_OFFSET_MS = -60_000;
const MAX_OFFSET_MS = 60_000;

export function clampOffsetMs(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(MAX_OFFSET_MS, Math.max(MIN_OFFSET_MS, Math.round(value)));
}

export function looksLikeLrc(rawText: string): boolean {
  return TIMESTAMP_TEST_REGEX.test(rawText);
}

export function parseLrc(rawText: string): ParsedLyrics {
  const normalized = rawText.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const rawLines = normalized.split("\n");

  const tempEntries: Array<{ timeSec: number; text: string }> = [];
  const plainParts: string[] = [];
  let offsetMs = 0;

  for (const rawLine of rawLines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    const offsetMatch = trimmed.match(OFFSET_TAG_REGEX);
    if (offsetMatch?.[1]) {
      offsetMs = clampOffsetMs(Number.parseInt(offsetMatch[1], 10));
      continue;
    }

    if (META_TAG_REGEX.test(trimmed)) {
      continue;
    }

    const matches = Array.from(trimmed.matchAll(TIMESTAMP_REGEX));
    if (matches.length === 0) {
      plainParts.push(trimmed);
      continue;
    }

    const text = trimmed.replace(TIMESTAMP_REGEX, "").trim();
    if (!text) continue;

    for (const match of matches) {
      if (!match[1] || !match[2]) continue;
      const mins = Number.parseInt(match[1], 10);
      const secs = Number.parseInt(match[2], 10);
      if (!Number.isInteger(mins) || !Number.isInteger(secs) || secs >= 60) {
        continue;
      }

      const fracStr = match[3] ?? "";
      const fracSec = fracStr
        ? Number.parseInt(fracStr, 10) / 10 ** fracStr.length
        : 0;
      const timeSec = mins * 60 + secs + fracSec;

      if (Number.isFinite(timeSec) && timeSec >= 0) {
        tempEntries.push({ timeSec, text });
      }
    }
  }

  tempEntries.sort((a, b) => a.timeSec - b.timeSec);

  const lines: LyricLine[] = tempEntries.map((entry, index) => ({
    id: `${index}-${entry.timeSec.toFixed(3)}`,
    timeSec: entry.timeSec,
    text: entry.text,
  }));

  const isSynced = lines.length > 0;
  const plainText = isSynced
    ? lines.map((line) => line.text).join("\n")
    : plainParts.join("\n");

  return {
    lines,
    isSynced,
    plainText,
    offsetMs,
  };
}

/**
 * Positive offsetMs shifts lyrics earlier (matches the standard LRC spec:
 * effectiveTime = currentTimeSec + offsetMs / 1000).
 */
export function findActiveLyricIndex(
  lines: LyricLine[],
  currentTimeSec: number,
  offsetMs = 0,
): number {
  if (lines.length === 0 || !Number.isFinite(currentTimeSec)) {
    return -1;
  }

  const effectiveTime = currentTimeSec + offsetMs / 1000;
  let active = -1;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;
    // Small 50ms lead avoids flicker immediately after seeking to line.timeSec
    if (line.timeSec <= effectiveTime + 0.05) {
      active = i;
    } else {
      break;
    }
  }

  return active;
}

export function formatOffsetSeconds(offsetMs: number): string {
  const sec = offsetMs / 1000;
  const prefix = sec > 0 ? "+" : "";
  return `${prefix}${sec.toFixed(1)}s`;
}