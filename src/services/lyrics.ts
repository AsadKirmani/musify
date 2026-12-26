import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  Timestamp,
} from "firebase/firestore";
import { db } from "../lib/firebase";
import type { Song } from "../types/song";
import type {
  FetchedLyricsResult,
  LyricsSource,
  SongLyrics,
} from "../types/lyrics";
import { clampOffsetMs } from "../utils/lrc";

export const MAX_LYRICS_CHARS = 100_000;

const LRCLIB_BASE_URL = "https://lrclib.net/api";
const LRCLIB_TIMEOUT_MS = 10_000;

interface LrclibTrackResponse {
  trackName?: string;
  artistName?: string;
  albumName?: string;
  duration?: number;
  instrumental?: boolean;
  syncedLyrics?: string | null;
  plainLyrics?: string | null;
}

export interface SaveLyricsInput {
  songId: string;
  ownerId: string;
  syncedLyrics?: string;
  plainLyrics?: string;
  source: LyricsSource;
  offsetMs?: number;
}

export async function fetchSongLyrics(
  songId: string,
): Promise<SongLyrics | null> {
  const snap = await getDoc(doc(db, "lyrics", songId));
  if (!snap.exists()) return null;

  const data = snap.data();
  const source: LyricsSource = data.source === "lrclib" ? "lrclib" : "manual";

  const result: SongLyrics = {
    songId: typeof data.songId === "string" ? data.songId : snap.id,
    ownerId: typeof data.ownerId === "string" ? data.ownerId : "",
    source,
    offsetMs:
      typeof data.offsetMs === "number" ? clampOffsetMs(data.offsetMs) : 0,
    updatedAt:
      data.updatedAt instanceof Timestamp ? data.updatedAt.toMillis() : null,
  };

  if (typeof data.syncedLyrics === "string" && data.syncedLyrics.trim()) {
    result.syncedLyrics = data.syncedLyrics;
  }
  if (typeof data.plainLyrics === "string" && data.plainLyrics.trim()) {
    result.plainLyrics = data.plainLyrics;
  }

  return result;
}

export async function saveSongLyrics(
  input: SaveLyricsInput,
): Promise<SongLyrics> {
  const songId = input.songId.trim();
  const ownerId = input.ownerId.trim();
  const syncedLyrics = input.syncedLyrics?.trim() ?? "";
  const plainLyrics = input.plainLyrics?.trim() ?? "";
  const offsetMs = clampOffsetMs(input.offsetMs ?? 0);

  if (!songId || !ownerId) {
    throw new Error("Please log in as the song owner to save lyrics.");
  }
  if (!syncedLyrics && !plainLyrics) {
    throw new Error("Lyrics cannot be empty.");
  }
  if (
    syncedLyrics.length > MAX_LYRICS_CHARS ||
    plainLyrics.length > MAX_LYRICS_CHARS
  ) {
    throw new Error(
      `Lyrics must be ${MAX_LYRICS_CHARS.toLocaleString()} characters or fewer.`,
    );
  }

  const payload: Record<string, unknown> = {
    songId,
    ownerId,
    source: input.source,
    offsetMs,
    updatedAt: serverTimestamp(),
  };

  if (syncedLyrics) {
    payload.syncedLyrics = syncedLyrics;
  }
  if (plainLyrics) {
    payload.plainLyrics = plainLyrics;
  }

  await setDoc(doc(db, "lyrics", songId), payload);

  const saved: SongLyrics = {
    songId,
    ownerId,
    source: input.source,
    offsetMs,
    updatedAt: Date.now(),
  };
  if (syncedLyrics) saved.syncedLyrics = syncedLyrics;
  if (plainLyrics) saved.plainLyrics = plainLyrics;

  return saved;
}

export async function deleteSongLyrics(songId: string): Promise<void> {
  await deleteDoc(doc(db, "lyrics", songId));
}

async function fetchJsonWithTimeout<T>(url: string): Promise<T | null> {
  const controller = new AbortController();
  const timerId = window.setTimeout(() => controller.abort(), LRCLIB_TIMEOUT_MS);

  try {
    const response = await fetch(url, { signal: controller.signal });
    if (response.status === 404) {
      return null;
    }
    if (!response.ok) {
      throw new Error(`Lyrics service returned HTTP ${response.status}.`);
    }
    return (await response.json()) as T;
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new Error("Lyrics request timed out. Please try again.");
    }
    throw err;
  } finally {
    window.clearTimeout(timerId);
  }
}

function toFetchedResult(
  candidate: LrclibTrackResponse,
): FetchedLyricsResult | null {
  const synced = candidate.syncedLyrics?.trim() ?? "";
  const plain = candidate.plainLyrics?.trim() ?? "";

  if (!synced && !plain) {
    if (candidate.instrumental) {
      return {
        source: "lrclib",
        matchedTitle: candidate.trackName,
        matchedArtist: candidate.artistName,
        isInstrumental: true,
      };
    }
    return null;
  }

  const result: FetchedLyricsResult = {
    source: "lrclib",
    matchedTitle: candidate.trackName,
    matchedArtist: candidate.artistName,
  };
  if (synced) result.syncedLyrics = synced;
  if (plain) result.plainLyrics = plain;

  return result;
}

function pickBestCandidate(
  candidates: LrclibTrackResponse[],
  targetDurationSec: number,
): FetchedLyricsResult | null {
  let best: LrclibTrackResponse | null = null;
  let bestScore = Number.NEGATIVE_INFINITY;

  for (const item of candidates) {
    const hasSynced = Boolean(item.syncedLyrics?.trim());
    const hasPlain = Boolean(item.plainLyrics?.trim());
    if (!hasSynced && !hasPlain) continue;

    let score = hasSynced ? 1000 : 100;

    if (
      targetDurationSec > 0 &&
      typeof item.duration === "number" &&
      Number.isFinite(item.duration)
    ) {
      const diff = Math.abs(item.duration - targetDurationSec);
      if (diff <= 2) {
        score += 200;
      } else if (diff <= 5) {
        score += 100;
      } else if (diff <= 15) {
        score += 40;
      } else {
        score -= Math.min(diff, 120);
      }
    }

    if (score > bestScore) {
      bestScore = score;
      best = item;
    }
  }

  if (best) {
    return toFetchedResult(best);
  }

  const instrumental = candidates.find((item) => item.instrumental);
  return instrumental ? toFetchedResult(instrumental) : null;
}

export async function fetchLyricsFromLrclib(
  song: Song,
): Promise<FetchedLyricsResult | null> {
  const trackName = song.title.trim();
  if (!trackName) {
    throw new Error("Song title is required to search for lyrics.");
  }

  const rawArtist = song.artist.trim();
  const hasRealArtist =
    rawArtist.length > 0 && rawArtist.toLowerCase() !== "unknown artist";

  // 1. Try exact match when artist is known
  if (hasRealArtist) {
    const getParams = new URLSearchParams({
      track_name: trackName,
      artist_name: rawArtist,
    });
    if (song.album.trim()) {
      getParams.set("album_name", song.album.trim());
    }
    if (song.durationSeconds > 0 && Number.isFinite(song.durationSeconds)) {
      getParams.set("duration", String(Math.round(song.durationSeconds)));
    }

    const exact = await fetchJsonWithTimeout<LrclibTrackResponse>(
      `${LRCLIB_BASE_URL}/get?${getParams.toString()}`,
    );
    if (exact) {
      const converted = toFetchedResult(exact);
      if (converted) return converted;
    }
  }

  // 2. Fall back to search query
  const searchParams = new URLSearchParams();
  if (hasRealArtist) {
    searchParams.set("track_name", trackName);
    searchParams.set("artist_name", rawArtist);
  } else {
    searchParams.set("q", trackName);
  }

  const matches = await fetchJsonWithTimeout<LrclibTrackResponse[]>(
    `${LRCLIB_BASE_URL}/search?${searchParams.toString()}`,
  );
  if (Array.isArray(matches) && matches.length > 0) {
    return pickBestCandidate(matches, song.durationSeconds);
  }

  return null;
}