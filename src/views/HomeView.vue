<template>
  <ion-page>
    <ion-header class="ion-no-border glass-header">
      <ion-toolbar>
        <div class="topbar">
          <div class="mobile-brand">
            <img src="/musify-logo.svg" alt="" class="mobile-logo" />
            <span class="brand-text">Musify</span>
          </div>

          <h1 class="desktop-heading">Library</h1>

          <div class="search-slot desktop-search">
            <ion-searchbar v-model="searchQuery" class="musify-search" placeholder="Search song, artist, or album" />
          </div>

          <div class="topbar-actions">
            <button v-if="canInstall" type="button" class="icon-btn icon-btn--tinted" aria-label="Install app"
              title="Install app" @click="installApp">
              <ion-icon :icon="downloadOutline" />
            </button>

            <button type="button" class="icon-btn icon-btn--tinted mobile-only-action" aria-label="Library"
              title="Library" @click="router.push('/library')">
              <ion-icon :icon="albumsOutline" />
            </button>

            <button type="button" class="icon-btn icon-btn--tinted mobile-only-action" aria-label="Upload song"
              title="Upload song" @click="router.push('/upload')">
              <ion-icon :icon="cloudUploadOutline" />
            </button>

            <button v-if="authStore.isAuthenticated" type="button" class="icon-btn icon-btn--tinted mobile-only-action"
              aria-label="Logout" title="Logout" @click="authStore.logout()">
              <ion-icon :icon="logOutOutline" />
            </button>

            <button v-else type="button" class="icon-btn icon-btn--tinted mobile-only-action" aria-label="Login"
              title="Login" @click="router.push('/login')">
              <ion-icon :icon="logInOutline" />
            </button>
          </div>
        </div>
      </ion-toolbar>

      <div class="mobile-search">
        <ion-searchbar v-model="searchQuery" class="musify-search" placeholder="Search song, artist, or album" />
      </div>
    </ion-header>

    <ion-content>
      <ion-refresher slot="fixed" @ionRefresh="handleRefresh">
        <ion-refresher-content />
      </ion-refresher>

      <div class="page-container">
        <div class="pills-row" role="tablist" aria-label="Filter songs">
          <button type="button" class="filter-pill" :class="{ 'is-active': activeFilter === 'all' }"
            @click="activeFilter = 'all'">
            <span>All</span>
            <span class="pill-count">{{ songs.length }}</span>
          </button>

          <button type="button" class="filter-pill" :class="{ 'is-liked': activeFilter === 'liked' }"
            @click="onLikedChipClick">
            <ion-icon :icon="activeFilter === 'liked' ? heart : heartOutline" />
            <span>Liked</span>
            <span class="pill-count">{{ libraryStore.likedCount }}</span>
          </button>

          <button type="button" class="filter-pill" @click="router.push('/library')">
            <ion-icon :icon="albumsOutline" />
            <span>Playlists</span>
            <span class="pill-count">{{ libraryStore.playlists.length }}</span>
          </button>
        </div>

        <div v-if="isLoading" class="state-box">
          <ion-spinner name="crescent" />
          <p>Loading songs...</p>
        </div>

        <div v-else-if="loadError" class="state-box">
          <ion-text color="danger">
            <p>{{ loadError }}</p>
          </ion-text>
          <ion-button fill="outline" size="small" @click="loadSongs()">
            Retry
          </ion-button>
        </div>

        <div v-else-if="songs.length === 0" class="state-box">
          <p>No songs have been uploaded yet.</p>
          <ion-button router-link="/upload" size="small">
            Upload First Song
          </ion-button>
        </div>

        <div v-else-if="filteredSongs.length > 0" class="songs-table">
          <div class="table-header" aria-hidden="true">
            <span class="th-index">#</span>
            <span>Title</span>
            <span>Album</span>
            <span class="th-duration">Time</span>
            <span class="th-actions" />
          </div>

          <SongItem v-for="(song, idx) in filteredSongs" :key="song.id" :song="song" :index="idx + 1"
            :is-active="player.currentSong?.id === song.id" :is-playing="player.isPlaying"
            :is-liked="libraryStore.isLiked(song.id)" :show-like="true" @select="handleSelect"
            @toggle-like="handleToggleLike" @manage="openSongActions" />
        </div>

        <div v-else class="state-box">
          <p>
            {{
              activeFilter === "liked" && !searchQuery.trim()
                ? "No liked songs yet. Tap the heart icon on any song."
                : "No matching songs found."
            }}
          </p>
        </div>
      </div>

      <EditSongModal :is-open="editingSong !== null" :song="editingSong" @close="editingSong = null"
        @saved="handleSongSaved" />

      <AddToPlaylistModal :is-open="playlistTargetSong !== null" :song="playlistTargetSong"
        @close="playlistTargetSong = null" />
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { ref, computed, watch } from "vue";
import { useRouter } from "vue-router";
import {
  IonPage,
  IonHeader,
  IonToolbar,
  IonContent,
  IonSearchbar,
  IonIcon,
  IonSpinner,
  IonRefresher,
  IonRefresherContent,
  IonText,
  IonButton,
  actionSheetController,
  alertController,
  toastController,
  onIonViewWillEnter,
  type ActionSheetButton,
} from "@ionic/vue";
import {
  createOutline,
  trashOutline,
  closeOutline,
  playForwardOutline,
  addCircleOutline,
  albumsOutline,
  cloudUploadOutline,
  downloadOutline,
  logInOutline,
  logOutOutline,
  heart,
  heartOutline,
  musicalNotes,
} from "ionicons/icons";
import { useAuthStore } from "../stores/auth";
import { useLibraryStore } from "../stores/library";
import { usePlayerStore } from "../stores/player";
import { usePwaInstall } from "../composables/usePwaInstall";
import { deleteSong, fetchSongs } from "../services/songs";
import type { Song } from "../types/song";
import SongItem from "../components/SongItem.vue";
import EditSongModal from "../components/EditSongModal.vue";
import AddToPlaylistModal from "../components/AddToPlaylistModal.vue";

const router = useRouter();
const { canInstall, installApp } = usePwaInstall();
const authStore = useAuthStore();
const libraryStore = useLibraryStore();
const player = usePlayerStore();

const songs = ref<Song[]>([]);
const searchQuery = ref("");
const activeFilter = ref<"all" | "liked">("all");
const isLoading = ref(false);
const loadError = ref("");
const editingSong = ref<Song | null>(null);
const playlistTargetSong = ref<Song | null>(null);

const filteredSongs = computed(() => {
  let base = songs.value;
  if (activeFilter.value === "liked") {
    base = base.filter((song) => libraryStore.isLiked(song.id));
  }

  const q = searchQuery.value.trim().toLowerCase();
  if (!q) return base;

  return base.filter(
    (song) =>
      song.title.toLowerCase().includes(q) ||
      song.artist.toLowerCase().includes(q) ||
      song.album.toLowerCase().includes(q),
  );
});

watch(
  () => authStore.isAuthenticated,
  (isAuth) => {
    if (!isAuth && activeFilter.value === "liked") {
      activeFilter.value = "all";
    }
  },
);

function canManageSong(song: Song): boolean {
  return Boolean(
    authStore.isAuthenticated &&
    authStore.user?.uid &&
    song.ownerId === authStore.user.uid,
  );
}

async function showToast(
  message: string,
  color: "success" | "danger" | "medium",
) {
  const toast = await toastController.create({
    message,
    duration: 2400,
    color,
  });
  await toast.present();
}

async function requireLogin(reason: string): Promise<boolean> {
  if (authStore.isAuthenticated) return true;
  await showToast(reason, "medium");
  await router.push({ name: "login", query: { redirect: "/" } });
  return false;
}

async function onLikedChipClick() {
  if (!(await requireLogin("Please log in to view liked songs."))) return;
  activeFilter.value = "liked";
}

async function loadSongs(silent = false) {
  if (!silent) {
    isLoading.value = true;
  }
  loadError.value = "";

  try {
    songs.value = await fetchSongs();
  } catch (err) {
    loadError.value =
      err instanceof Error ? err.message : "Failed to load songs.";
  } finally {
    isLoading.value = false;
  }
}

async function handleRefresh(event: CustomEvent) {
  const tasks: Promise<unknown>[] = [loadSongs(true)];
  if (authStore.user?.uid) {
    tasks.push(libraryStore.loadLibrary(authStore.user.uid, true));
  }
  await Promise.all(tasks);
  const target = event.target as { complete?: () => Promise<void> } | null;
  await target?.complete?.();
}

function handleSelect(song: Song) {
  player.playSong(song, filteredSongs.value);
}

async function handleToggleLike(song: Song) {
  if (!(await requireLogin("Please log in to like songs."))) return;

  try {
    const nowLiked = await libraryStore.toggleLike(song.id);
    await showToast(
      nowLiked ? "Added to Liked Songs." : "Removed from Liked Songs.",
      "medium",
    );
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Failed to update like status.";
    await showToast(msg, "danger");
  }
}

async function openSongActions(song: Song) {
  const liked = libraryStore.isLiked(song.id);
  const buttons: ActionSheetButton[] = [
    {
      text: "Play next",
      icon: playForwardOutline,
      handler: () => {
        const result = player.playNext(song);
        if (result === "current") {
          void showToast("This song is already playing.", "medium");
        } else if (result === "playing") {
          void showToast(`Playing "${song.title}".`, "success");
        } else {
          void showToast(`"${song.title}" will play next.`, "success");
        }
      },
    },
    {
      text: "Add to queue",
      icon: addCircleOutline,
      handler: () => {
        const result = player.addToQueue(song);
        if (result === "exists") {
          void showToast("This song is already in the queue.", "medium");
        } else if (result === "playing") {
          void showToast(`Playing "${song.title}".`, "success");
        } else {
          void showToast(`Added "${song.title}" to queue.`, "success");
        }
      },
    },
    {
      text: liked ? "Remove from Liked Songs" : "Like song",
      icon: liked ? heart : heartOutline,
      handler: () => {
        void handleToggleLike(song);
      },
    },
    {
      text: "Add to playlist",
      icon: musicalNotes,
      handler: () => {
        void (async () => {
          if (!(await requireLogin("Please log in to use playlists."))) return;
          playlistTargetSong.value = song;
        })();
      },
    },
  ];

  if (canManageSong(song)) {
    buttons.push(
      {
        text: "Edit details",
        icon: createOutline,
        handler: () => {
          editingSong.value = song;
        },
      },
      {
        text: "Delete song",
        role: "destructive",
        icon: trashOutline,
        handler: () => {
          void confirmDelete(song);
        },
      },
    );
  }

  buttons.push({
    text: "Cancel",
    role: "cancel",
    icon: closeOutline,
  });

  const sheet = await actionSheetController.create({
    header: song.title,
    buttons,
  });
  await sheet.present();
}

async function confirmDelete(song: Song) {
  const alert = await alertController.create({
    header: "Delete song?",
    message: `"${song.title}" will be removed from your Musify library.`,
    buttons: [
      { text: "Cancel", role: "cancel" },
      {
        text: "Delete",
        role: "destructive",
        handler: () => {
          void performDelete(song);
        },
      },
    ],
  });
  await alert.present();
}

async function performDelete(song: Song) {
  try {
    await deleteSong(song.id);
    songs.value = songs.value.filter((item) => item.id !== song.id);
    await player.removeSongFromQueue(song.id);
    await libraryStore.cleanupDeletedSong(song.id);
    await showToast(`"${song.title}" deleted.`, "success");
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to delete song.";
    await showToast(msg, "danger");
  }
}

async function handleSongSaved(updated: Song) {
  const idx = songs.value.findIndex((item) => item.id === updated.id);
  if (idx !== -1) {
    songs.value[idx] = updated;
  }
  player.updateSongInQueue(updated);
  editingSong.value = null;
  await showToast(`"${updated.title}" updated.`, "success");
}

onIonViewWillEnter(() => {
  void loadSongs(songs.value.length > 0);
});
</script>

<style scoped>
.glass-header {
  border-bottom: 1px solid var(--musify-border);
}

.topbar {
  max-width: 1200px;
  margin: 0 auto;
  padding: 6px 14px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.mobile-brand {
  display: flex;
  align-items: center;
  gap: 8px;
}

.mobile-logo {
  width: 26px;
  height: 26px;
  border-radius: 7px;
  display: block;
}

.brand-text {
  font-size: 19px;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--musify-text);
}

.desktop-heading,
.desktop-search {
  display: none;
}

.topbar-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.mobile-search {
  padding: 0 12px 10px;
  background: var(--musify-surface-elevated);
}

.musify-search {
  --background: var(--musify-surface);
  --border-radius: 12px;
  --box-shadow: none;
  --color: var(--musify-text);
  --placeholder-color: var(--musify-text-muted);
  --icon-color: var(--musify-text-muted);
  padding: 0;
  height: 40px;
}

.pills-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 14px 0 10px;
  overflow-x: auto;
  scrollbar-width: none;
}

.pills-row::-webkit-scrollbar {
  display: none;
}

.filter-pill {
  height: 34px;
  padding: 0 14px;
  border-radius: 999px;
  border: 1px solid var(--musify-border);
  background: var(--musify-surface);
  color: var(--musify-text-muted);
  font-size: 13px;
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
  flex-shrink: 0;
  cursor: pointer;
  transition: background-color 0.16s ease, color 0.16s ease, border-color 0.16s ease;
}

.filter-pill ion-icon {
  font-size: 15px;
  flex-shrink: 0;
}

.filter-pill:hover {
  background: var(--musify-surface-hover);
  color: var(--musify-text);
}

.filter-pill.is-active {
  background: var(--musify-accent-soft);
  border-color: var(--musify-border-strong);
  color: var(--musify-text);
  font-weight: 600;
}

.filter-pill.is-liked {
  background: var(--musify-danger-soft);
  border-color: rgba(251, 113, 133, 0.35);
  color: var(--musify-danger);
  font-weight: 600;
}

.pill-count {
  font-size: 12px;
  opacity: 0.78;
  font-variant-numeric: tabular-nums;
}

.songs-table {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.table-header {
  display: none;
}

.state-box {
  min-height: 220px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 24px;
  text-align: center;
  color: var(--musify-text-muted);
  font-size: 14px;
}

@media (min-width: 640px) {
  .table-header {
    display: grid;
    grid-template-columns: minmax(0, 1.8fr) minmax(0, 1fr) 60px 72px;
    gap: 14px;
    padding: 6px 14px 10px;
    margin-bottom: 4px;
    border-bottom: 1px solid var(--musify-border);
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--musify-text-muted);
  }

  .th-index {
    display: none;
  }

  .th-duration {
    text-align: right;
  }
}

@media (min-width: 960px) {

  .mobile-brand,
  .mobile-search,
  .mobile-only-action {
    display: none;
  }

  .topbar {
    padding: 12px 28px;
    justify-content: flex-start;
    gap: 24px;
  }

  .desktop-heading {
    display: block;
    margin: 0;
    font-size: 20px;
    font-weight: 700;
    letter-spacing: -0.02em;
    color: var(--musify-text);
  }

  .desktop-search {
    display: block;
    flex: 1;
    max-width: 420px;
  }

  .topbar-actions {
    margin-left: auto;
  }

  .table-header {
    grid-template-columns: 32px minmax(0, 2fr) minmax(0, 1.2fr) 60px 72px;
    padding: 6px 16px 10px;
  }

  .th-index {
    display: block;
    text-align: center;
  }
}
</style>