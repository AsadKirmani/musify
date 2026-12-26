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
  setDoc,
  Timestamp,
  updateDoc,
} from "firebase/firestore";
import { db } from "../lib/firebase";
import type { Playlist, PlaylistFormInput } from "../types/library";

export const MAX_PLAYLIST_NAME_LENGTH = 100;
export const MAX_PLAYLIST_DESCRIPTION_LENGTH = 300;
export const MAX_PLAYLIST_SONGS = 500;

function normalizePlaylistInput(input: PlaylistFormInput): {
  name: string;
  description: string;
} {
  const name = input.name.trim();
  const description = (input.description ?? "").trim();

  if (!name || name.length > MAX_PLAYLIST_NAME_LENGTH) {
    throw new Error(
      `Playlist name must be between 1 and ${MAX_PLAYLIST_NAME_LENGTH} characters.`,
    );
  }
  if (description.length > MAX_PLAYLIST_DESCRIPTION_LENGTH) {
    throw new Error(
      `Description must be ${MAX_PLAYLIST_DESCRIPTION_LENGTH} characters or fewer.`,
    );
  }

  return { name, description };
}

function dedupeSongIds(songIds: string[]): string[] {
  const seen = new Set<string>();
  const cleaned: string[] = [];

  for (const id of songIds) {
    const trimmed = id.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    cleaned.push(trimmed);
  }

  if (cleaned.length > MAX_PLAYLIST_SONGS) {
    throw new Error(`A playlist can hold up to ${MAX_PLAYLIST_SONGS} songs.`);
  }

  return cleaned;
}

// ---------- Likes ----------

export async function fetchLikedSongIds(userId: string): Promise<string[]> {
  const likesQuery = query(
    collection(db, "users", userId, "likes"),
    orderBy("createdAt", "desc"),
  );
  const snapshot = await getDocs(likesQuery);
  const ids: string[] = [];

  for (const docSnap of snapshot.docs) {
    const data = docSnap.data();
    const songId = typeof data.songId === "string" ? data.songId : docSnap.id;
    if (songId) {
      ids.push(songId);
    }
  }

  return ids;
}

export async function addLike(userId: string, songId: string): Promise<void> {
  await setDoc(doc(db, "users", userId, "likes", songId), {
    songId,
    createdAt: serverTimestamp(),
  });
}

export async function removeLike(
  userId: string,
  songId: string,
): Promise<void> {
  await deleteDoc(doc(db, "users", userId, "likes", songId));
}

// ---------- Playlists ----------

export async function fetchPlaylists(userId: string): Promise<Playlist[]> {
  const playlistsQuery = query(
    collection(db, "users", userId, "playlists"),
    orderBy("createdAt", "desc"),
  );
  const snapshot = await getDocs(playlistsQuery);
  const playlists: Playlist[] = [];

  for (const docSnap of snapshot.docs) {
    const data = docSnap.data();
    const name =
      typeof data.name === "string" ? data.name : "Untitled Playlist";
    const songIds = Array.isArray(data.songIds)
      ? data.songIds.filter(
          (item): item is string => typeof item === "string" && item.length > 0,
        )
      : [];

    const playlist: Playlist = {
      id: docSnap.id,
      name,
      songIds,
      ownerId: typeof data.ownerId === "string" ? data.ownerId : userId,
      createdAt:
        data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : null,
      updatedAt:
        data.updatedAt instanceof Timestamp ? data.updatedAt.toMillis() : null,
    };

    if (typeof data.description === "string" && data.description.trim()) {
      playlist.description = data.description.trim();
    }

    playlists.push(playlist);
  }

  return playlists;
}

export async function createPlaylistDoc(
  userId: string,
  input: PlaylistFormInput,
): Promise<Playlist> {
  const { name, description } = normalizePlaylistInput(input);

  const payload: Record<string, unknown> = {
    name,
    songIds: [],
    ownerId: userId,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (description) {
    payload.description = description;
  }

  const ref = await addDoc(
    collection(db, "users", userId, "playlists"),
    payload,
  );
  const now = Date.now();

  const created: Playlist = {
    id: ref.id,
    name,
    songIds: [],
    ownerId: userId,
    createdAt: now,
    updatedAt: now,
  };
  if (description) {
    created.description = description;
  }

  return created;
}

export async function updatePlaylistDoc(
  userId: string,
  playlistId: string,
  input: PlaylistFormInput,
): Promise<{ name: string; description: string }> {
  const { name, description } = normalizePlaylistInput(input);

  await updateDoc(doc(db, "users", userId, "playlists", playlistId), {
    name,
    description: description ? description : deleteField(),
    updatedAt: serverTimestamp(),
  });

  return { name, description };
}

export async function setPlaylistSongs(
  userId: string,
  playlistId: string,
  songIds: string[],
): Promise<string[]> {
  const cleaned = dedupeSongIds(songIds);

  await updateDoc(doc(db, "users", userId, "playlists", playlistId), {
    songIds: cleaned,
    updatedAt: serverTimestamp(),
  });

  return cleaned;
}

export async function deletePlaylistDoc(
  userId: string,
  playlistId: string,
): Promise<void> {
  await deleteDoc(doc(db, "users", userId, "playlists", playlistId));
}
