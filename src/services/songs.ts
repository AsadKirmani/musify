import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
} from "firebase/firestore";
import { auth, db } from "../lib/firebase";
import { uploadToCloudinary } from "./cloudinary";
import type { Song } from "../types/song";

export const MAX_AUDIO_BYTES = 20 * 1024 * 1024;
export const MAX_COVER_BYTES = 5 * 1024 * 1024;

export interface UploadSongInput {
  audioFile: File;
  coverFile: Blob | File | null;
  title: string;
  artist: string;
  album: string;
  year: string;
  trackNumber?: number;
  durationSeconds: number;
  ownerId: string;
}

export type UploadProgressCallback = (status: string, percent: number) => void;

export async function fetchSongs(): Promise<Song[]> {
  const songsQuery = query(
    collection(db, "songs"),
    orderBy("createdAt", "desc"),
  );
  const snapshot = await getDocs(songsQuery);
  const songs: Song[] = [];

  for (const docSnap of snapshot.docs) {
    const data = docSnap.data();
    const audioUrl = typeof data.audioUrl === "string" ? data.audioUrl : "";
    if (!audioUrl) continue;

    const song: Song = {
      id: docSnap.id,
      title: typeof data.title === "string" ? data.title : "Untitled",
      artist:
        typeof data.artist === "string" && data.artist
          ? data.artist
          : "Unknown Artist",
      album: typeof data.album === "string" ? data.album : "",
      durationSeconds:
        typeof data.durationSeconds === "number" &&
        Number.isFinite(data.durationSeconds)
          ? data.durationSeconds
          : 0,
      audioUrl,
      audioPublicId:
        typeof data.audioPublicId === "string" ? data.audioPublicId : "",
      ownerId: typeof data.ownerId === "string" ? data.ownerId : "",
      createdAt:
        data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : null,
    };

    if (typeof data.year === "string" && data.year) {
      song.year = data.year;
    }
    if (
      typeof data.trackNumber === "number" &&
      Number.isFinite(data.trackNumber)
    ) {
      song.trackNumber = data.trackNumber;
    }
    if (typeof data.coverUrl === "string" && data.coverUrl) {
      song.coverUrl = data.coverUrl;
    }
    if (typeof data.coverPublicId === "string" && data.coverPublicId) {
      song.coverPublicId = data.coverPublicId;
    }

    songs.push(song);
  }

  return songs;
}

export async function uploadSong(
  input: UploadSongInput,
  onProgress?: UploadProgressCallback,
): Promise<string> {
  const title = input.title.trim();
  const artist = input.artist.trim() || "Unknown Artist";
  const album = input.album.trim();
  const year = input.year.trim().slice(0, 10);

  if (!input.ownerId) {
    throw new Error("Song upload karne ke liye pehle login karo.");
  }
  if (!title || title.length > 150) {
    throw new Error("Title 1 se 150 characters ke beech hona chahiye.");
  }
  if (artist.length > 150) {
    throw new Error("Artist name max 150 characters ho sakta hai.");
  }
  if (album.length > 150) {
    throw new Error("Album name max 150 characters ho sakta hai.");
  }
  if (input.audioFile.size > MAX_AUDIO_BYTES) {
    throw new Error("Audio file 20 MB se chhoti honi chahiye.");
  }
  if (input.coverFile && input.coverFile.size > MAX_COVER_BYTES) {
    throw new Error("Cover image 5 MB se chhoti honi chahiye.");
  }

  const hasCover = Boolean(input.coverFile);

  // 1. Audio upload (Cloudinary MP3/M4A ko 'video' resource type mein rakhta hai)
  onProgress?.("Uploading audio...", 0);
  const audioResult = await uploadToCloudinary(
    input.audioFile,
    "video",
    (pct) => {
      const scaled = hasCover ? Math.round(pct * 0.85) : pct;
      onProgress?.(`Uploading audio... ${pct}%`, scaled);
    },
  );

  // 2. Optional cover image upload
  let coverResult: { url: string; publicId: string } | null = null;
  if (input.coverFile) {
    onProgress?.("Uploading cover...", 85);
    coverResult = await uploadToCloudinary(input.coverFile, "image", (pct) => {
      const scaled = 85 + Math.round(pct * 0.15);
      onProgress?.(`Uploading cover... ${pct}%`, Math.min(scaled, 99));
    });
  }

  // Local duration fail hua ho to Cloudinary ke returned duration ko fallback banate hain
  const rawDuration =
    input.durationSeconds > 0
      ? input.durationSeconds
      : (audioResult.duration ?? 0);
  const safeDuration =
    Number.isFinite(rawDuration) && rawDuration > 0
      ? Math.min(Math.round(rawDuration), 86400)
      : 0;

  // 3. Firestore document payload (strictly matches firestore.rules)
  onProgress?.("Saving song...", 100);
  const payload: Record<string, unknown> = {
    title,
    artist,
    album,
    durationSeconds: safeDuration,
    audioUrl: audioResult.url,
    audioPublicId: audioResult.publicId,
    ownerId: input.ownerId,
    createdAt: serverTimestamp(),
  };

  if (year) {
    payload.year = year;
  }
  if (
    typeof input.trackNumber === "number" &&
    Number.isInteger(input.trackNumber) &&
    input.trackNumber >= 0 &&
    input.trackNumber <= 9999
  ) {
    payload.trackNumber = input.trackNumber;
  }
  if (coverResult) {
    payload.coverUrl = coverResult.url;
    payload.coverPublicId = coverResult.publicId;
  }

  const docRef = await addDoc(collection(db, "songs"), payload);
  return docRef.id;
}

export interface UpdateSongInput {
  title: string;
  artist: string;
  album: string;
  year: string;
  trackNumber?: number;
}

export async function updateSong(
  songId: string,
  input: UpdateSongInput,
): Promise<void> {
  const title = input.title.trim();
  const artist = input.artist.trim() || "Unknown Artist";
  const album = input.album.trim();
  const year = input.year.trim().slice(0, 10);

  if (!title || title.length > 150) {
    throw new Error("Title 1 se 150 characters ke beech hona chahiye.");
  }
  if (artist.length > 150) {
    throw new Error("Artist name max 150 characters ho sakta hai.");
  }
  if (album.length > 150) {
    throw new Error("Album name max 150 characters ho sakta hai.");
  }

  const updates: Record<string, unknown> = {
    title,
    artist,
    album,
    year: year ? year : deleteField(),
  };

  if (input.trackNumber !== undefined) {
    if (
      !Number.isInteger(input.trackNumber) ||
      input.trackNumber < 0 ||
      input.trackNumber > 9999
    ) {
      throw new Error("Track number 0 se 9999 ke beech integer hona chahiye.");
    }
    updates.trackNumber = input.trackNumber;
  } else {
    updates.trackNumber = deleteField();
  }

  await updateDoc(doc(db, "songs", songId), updates);
}

export async function deleteSong(songId: string): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error("Song delete karne ke liye pehle login karo.");
  }

  const apiBaseUrl = String(import.meta.env.VITE_DELETE_API_URL ?? "")
    .trim()
    .replace(/\/+$/, "");

  if (!apiBaseUrl) {
    throw new Error("Delete API URL configured nahi hai.");
  }

  const idToken = await currentUser.getIdToken();
  const response = await fetch(`${apiBaseUrl}/delete-song`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ songId }),
  });

  let data: { ok?: boolean; error?: string } = {};
  try {
    data = (await response.json()) as { ok?: boolean; error?: string };
  } catch {
    // Non-JSON error fallback
  }

  if (!response.ok || !data.ok) {
    throw new Error(
      data.error || `Delete fail ho gaya (HTTP ${response.status}).`,
    );
  }
}
