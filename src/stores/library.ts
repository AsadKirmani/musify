import { ref, computed } from "vue";
import { defineStore } from "pinia";
import { useAuthStore } from "./auth";
import {
  addLike,
  createPlaylistDoc,
  deletePlaylistDoc,
  fetchLikedSongIds,
  fetchPlaylists,
  MAX_PLAYLIST_SONGS,
  removeLike,
  setPlaylistSongs,
  updatePlaylistDoc,
} from "../services/library";
import type { Playlist, PlaylistFormInput } from "../types/library";

export const useLibraryStore = defineStore("library", () => {
  const authStore = useAuthStore();

  // Ordered newest-liked first (matches Firestore createdAt desc query)
  const likedIds = ref<string[]>([]);
  const playlists = ref<Playlist[]>([]);
  const isLoading = ref(false);
  const errorMessage = ref("");
  const loadedForUid = ref<string | null>(null);

  let inFlightPromise: Promise<void> | null = null;
  let inFlightUid: string | null = null;

  const likedIdSet = computed(() => new Set(likedIds.value));
  const likedCount = computed(() => likedIds.value.length);

  function requireUid(): string {
    const uid = authStore.user?.uid;
    if (!uid) {
      throw new Error("Please log in to manage your library.");
    }
    return uid;
  }

  function clearLibrary() {
    likedIds.value = [];
    playlists.value = [];
    errorMessage.value = "";
    loadedForUid.value = null;
    isLoading.value = false;
  }

  async function loadLibrary(uid: string, force = false): Promise<void> {
    if (!uid) {
      clearLibrary();
      return;
    }

    if (!force && loadedForUid.value === uid) {
      return;
    }

    if (inFlightPromise && inFlightUid === uid && !force) {
      return inFlightPromise;
    }

    isLoading.value = true;
    errorMessage.value = "";
    inFlightUid = uid;

    const promise = (async () => {
      try {
        const [fetchedLikes, fetchedPlaylists] = await Promise.all([
          fetchLikedSongIds(uid),
          fetchPlaylists(uid),
        ]);

        // Discard stale response if user switched accounts mid-flight
        if (authStore.user?.uid !== uid) return;

        likedIds.value = fetchedLikes;
        playlists.value = fetchedPlaylists;
        loadedForUid.value = uid;
      } catch (err) {
        if (authStore.user?.uid !== uid) return;
        errorMessage.value =
          err instanceof Error ? err.message : "Failed to load library.";
      } finally {
        if (inFlightUid === uid) {
          inFlightPromise = null;
          inFlightUid = null;
          isLoading.value = false;
        }
      }
    })();

    inFlightPromise = promise;
    return promise;
  }

  function isLiked(songId: string): boolean {
    return likedIdSet.value.has(songId);
  }

  async function toggleLike(songId: string): Promise<boolean> {
    const uid = requireUid();
    const wasLiked = isLiked(songId);
    const previous = likedIds.value;

    // Optimistic update for snappy UI
    if (wasLiked) {
      likedIds.value = previous.filter((id) => id !== songId);
    } else {
      likedIds.value = [songId, ...previous.filter((id) => id !== songId)];
    }

    try {
      if (wasLiked) {
        await removeLike(uid, songId);
      } else {
        await addLike(uid, songId);
      }
      return !wasLiked;
    } catch (err) {
      // Roll back if Firestore request fails
      likedIds.value = previous;
      throw err;
    }
  }

  function getPlaylistById(playlistId: string): Playlist | null {
    return playlists.value.find((pl) => pl.id === playlistId) ?? null;
  }

  async function createPlaylist(input: PlaylistFormInput): Promise<Playlist> {
    const uid = requireUid();
    const created = await createPlaylistDoc(uid, input);
    playlists.value = [created, ...playlists.value];
    return created;
  }

  async function updatePlaylist(
    playlistId: string,
    input: PlaylistFormInput,
  ): Promise<Playlist> {
    const uid = requireUid();
    const existing = getPlaylistById(playlistId);
    if (!existing) {
      throw new Error("Playlist not found.");
    }

    const { name, description } = await updatePlaylistDoc(
      uid,
      playlistId,
      input,
    );
    const updated: Playlist = {
      id: existing.id,
      name,
      songIds: [...existing.songIds],
      ownerId: existing.ownerId,
      createdAt: existing.createdAt,
      updatedAt: Date.now(),
    };
    if (description) {
      updated.description = description;
    }

    playlists.value = playlists.value.map((pl) =>
      pl.id === playlistId ? updated : pl,
    );
    return updated;
  }

  async function deletePlaylist(playlistId: string): Promise<void> {
    const uid = requireUid();
    await deletePlaylistDoc(uid, playlistId);
    playlists.value = playlists.value.filter((pl) => pl.id !== playlistId);
  }

  async function addSongToPlaylist(
    playlistId: string,
    songId: string,
  ): Promise<"added" | "exists"> {
    const uid = requireUid();
    const playlist = getPlaylistById(playlistId);
    if (!playlist) {
      throw new Error("Playlist not found.");
    }

    if (playlist.songIds.includes(songId)) {
      return "exists";
    }
    if (playlist.songIds.length >= MAX_PLAYLIST_SONGS) {
      throw new Error(`A playlist can hold up to ${MAX_PLAYLIST_SONGS} songs.`);
    }

    const nextIds = [...playlist.songIds, songId];
    const savedIds = await setPlaylistSongs(uid, playlistId, nextIds);
    playlists.value = playlists.value.map((pl) =>
      pl.id === playlistId
        ? { ...pl, songIds: savedIds, updatedAt: Date.now() }
        : pl,
    );
    return "added";
  }

  async function removeSongFromPlaylist(
    playlistId: string,
    songId: string,
  ): Promise<void> {
    const uid = requireUid();
    const playlist = getPlaylistById(playlistId);
    if (!playlist) return;

    const nextIds = playlist.songIds.filter((id) => id !== songId);
    const savedIds = await setPlaylistSongs(uid, playlistId, nextIds);
    playlists.value = playlists.value.map((pl) =>
      pl.id === playlistId
        ? { ...pl, songIds: savedIds, updatedAt: Date.now() }
        : pl,
    );
  }

  async function replacePlaylistSongs(
    playlistId: string,
    nextSongIds: string[],
  ): Promise<void> {
    const uid = requireUid();
    const playlist = getPlaylistById(playlistId);
    if (!playlist) return;

    const previousIds = playlist.songIds;
    playlists.value = playlists.value.map((pl) =>
      pl.id === playlistId ? { ...pl, songIds: nextSongIds } : pl,
    );

    try {
      const savedIds = await setPlaylistSongs(uid, playlistId, nextSongIds);
      playlists.value = playlists.value.map((pl) =>
        pl.id === playlistId
          ? { ...pl, songIds: savedIds, updatedAt: Date.now() }
          : pl,
      );
    } catch (err) {
      playlists.value = playlists.value.map((pl) =>
        pl.id === playlistId ? { ...pl, songIds: previousIds } : pl,
      );
      throw err;
    }
  }

  async function moveSongInPlaylist(
    playlistId: string,
    fromIndex: number,
    toIndex: number,
  ): Promise<void> {
    const playlist = getPlaylistById(playlistId);
    if (!playlist) return;
    if (
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= playlist.songIds.length ||
      toIndex >= playlist.songIds.length ||
      fromIndex === toIndex
    ) {
      return;
    }

    const nextIds = [...playlist.songIds];
    const [moved] = nextIds.splice(fromIndex, 1);
    if (!moved) return;
    nextIds.splice(toIndex, 0, moved);

    await replacePlaylistSongs(playlistId, nextIds);
  }

  // Best-effort cleanup for the current user's own likes and playlists after deleting a song
  async function cleanupDeletedSong(songId: string): Promise<void> {
    const uid = authStore.user?.uid;
    if (!uid) return;

    if (isLiked(songId)) {
      likedIds.value = likedIds.value.filter((id) => id !== songId);
      try {
        await removeLike(uid, songId);
      } catch {
        // Non-critical cleanup; ignore errors
      }
    }

    const affected = playlists.value.filter((pl) =>
      pl.songIds.includes(songId),
    );
    for (const pl of affected) {
      const nextIds = pl.songIds.filter((id) => id !== songId);
      playlists.value = playlists.value.map((item) =>
        item.id === pl.id ? { ...item, songIds: nextIds } : item,
      );
      try {
        await setPlaylistSongs(uid, pl.id, nextIds);
      } catch {
        // Non-critical cleanup; ignore errors
      }
    }
  }

  return {
    likedIds,
    playlists,
    isLoading,
    errorMessage,
    likedCount,
    loadLibrary,
    clearLibrary,
    isLiked,
    toggleLike,
    getPlaylistById,
    createPlaylist,
    updatePlaylist,
    deletePlaylist,
    addSongToPlaylist,
    removeSongFromPlaylist,
    replacePlaylistSongs,
    moveSongInPlaylist,
    cleanupDeletedSong,
  };
});
