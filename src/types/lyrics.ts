export type LyricsSource = "manual" | "lrclib";

export interface LyricLine {
  id: string;
  timeSec: number;
  text: string;
}

export interface ParsedLyrics {
  lines: LyricLine[];
  isSynced: boolean;
  plainText: string;
  offsetMs: number;
}

export interface SongLyrics {
  songId: string;
  ownerId: string;
  syncedLyrics?: string;
  plainLyrics?: string;
  source: LyricsSource;
  offsetMs: number;
  updatedAt: number | null;
}

export interface FetchedLyricsResult {
  syncedLyrics?: string;
  plainLyrics?: string;
  source: "lrclib";
  matchedTitle?: string;
  matchedArtist?: string;
  isInstrumental?: boolean;
}