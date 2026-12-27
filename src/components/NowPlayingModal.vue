<template>
  <ion-modal
    :is-open="isOpen"
    css-class="now-playing-fullscreen-modal"
    @didDismiss="emit('close')"
  >
    <div
      v-if="player.currentSong"
      class="np-root"
      :style="{
        '--np-top': coverPalette.bgTop,
        '--np-mid': coverPalette.bgMid,
        '--np-accent': coverPalette.cardBg,
      }"
    >
      <!-- Seamless Cover-Tinted Ambient Backdrop -->
      <div
        v-if="coverBgStyle"
        class="np-ambient-blur"
        :style="coverBgStyle"
        aria-hidden="true"
      />
      <div class="np-ambient-gradient" aria-hidden="true" />

      <!-- Minimal Floating Top Bar -->
      <header class="np-topbar">
        <button
          type="button"
          class="lg-circle-btn"
          aria-label="Close player"
          @click="emit('close')"
        >
          <ion-icon :icon="chevronDown" />
        </button>

        <button
          type="button"
          class="lg-circle-btn"
          :class="{ 'is-active': player.sleepTimerMode !== 'off' }"
          aria-label="Sleep timer"
          :title="sleepTimerLabel ? `Sleep timer: ${sleepTimerLabel}` : 'Sleep timer'"
          @click="openSleepTimerPicker"
        >
          <ion-icon :icon="moonOutline" />
        </button>
      </header>

      <!-- Responsive Main Layout -->
      <main class="np-layout">
        <!-- Upper Stage (Desktop: Left Column Artwork | Mobile: Switches between Art / Lyrics / Details) -->
        <section class="np-visual-stage">
          <!-- Cover Artwork (always shown on desktop, toggled on mobile) -->
          <div
            class="artwork-container"
            :class="{ 'mobile-hidden': activePanel !== 'art' }"
          >
            <div class="artwork-frame">
              <img
                v-if="player.currentSong.coverUrl && !hasCoverError"
                :src="player.currentSong.coverUrl"
                :alt="player.currentSong.title"
                @error="hasCoverError = true"
              />
              <div v-else class="artwork-fallback" aria-hidden="true">
                <ion-icon :icon="musicalNotes" />
              </div>
            </div>
          </div>

          <!-- Centered Synced Lyrics (Mobile slot) -->
          <div v-if="activePanel === 'lyrics'" class="mobile-panel-slot">
            <LyricsView
              :song-id="player.currentSong.id"
              :lyrics="currentSavedLyrics"
              :preview-lyrics="previewLyrics"
              :current-time="displayTime"
              :is-loading="isLoadingLyrics"
              :is-fetching-online="isFetchingOnline"
              :error-message="lyricsError"
              :info-message="lyricsInfo"
              :can-edit="canEditLyrics"
              :offset-ms="localOffsetMs"
              @seek="player.seek"
            />
          </div>

          <!-- Track Details / Credits (Mobile slot) -->
          <div v-if="activePanel === 'details'" class="mobile-panel-slot details-slot">
            <div class="details-list">
              <div class="detail-row">
                <span class="detail-label">Track</span>
                <span class="detail-val">{{ player.currentSong.title }}</span>
              </div>
              <div class="detail-row">
                <span class="detail-label">Artist</span>
                <span class="detail-val">{{ player.currentSong.artist }}</span>
              </div>
              <div v-if="player.currentSong.album" class="detail-row">
                <span class="detail-label">Album</span>
                <span class="detail-val">{{ player.currentSong.album }}</span>
              </div>
              <div v-if="player.currentSong.year" class="detail-row">
                <span class="detail-label">Year</span>
                <span class="detail-val">{{ player.currentSong.year }}</span>
              </div>
              <div v-if="player.currentSong.trackNumber !== undefined" class="detail-row">
                <span class="detail-label">Track No.</span>
                <span class="detail-val">#{{ player.currentSong.trackNumber }}</span>
              </div>
              <div class="detail-row">
                <span class="detail-label">Duration</span>
                <span class="detail-val">
                  {{ formatTime(sliderMax || player.currentSong.durationSeconds) }}
                </span>
              </div>
              <div v-if="sleepTimerLabel" class="detail-row">
                <span class="detail-label">Sleep Timer</span>
                <span class="detail-val">{{ sleepTimerLabel }}</span>
              </div>
            </div>
          </div>
        </section>

        <!-- Controls Column (Seamless on background — no box card) -->
        <section class="np-controls-col">
          <!-- Desktop-only inline Lyrics / Details stage above controls -->
          <div class="desktop-panel-stage">
            <LyricsView
              v-if="activePanel !== 'details'"
              :song-id="player.currentSong.id"
              :lyrics="currentSavedLyrics"
              :preview-lyrics="previewLyrics"
              :current-time="displayTime"
              :is-loading="isLoadingLyrics"
              :is-fetching-online="isFetchingOnline"
              :error-message="lyricsError"
              :info-message="lyricsInfo"
              :can-edit="canEditLyrics"
              :offset-ms="localOffsetMs"
              @seek="player.seek"
            />
            <div v-else class="details-list desktop-details">
              <div class="detail-row">
                <span class="detail-label">Track</span>
                <span class="detail-val">{{ player.currentSong.title }}</span>
              </div>
              <div class="detail-row">
                <span class="detail-label">Artist</span>
                <span class="detail-val">{{ player.currentSong.artist }}</span>
              </div>
              <div v-if="player.currentSong.album" class="detail-row">
                <span class="detail-label">Album</span>
                <span class="detail-val">{{ player.currentSong.album }}</span>
              </div>
              <div v-if="player.currentSong.year" class="detail-row">
                <span class="detail-label">Year</span>
                <span class="detail-val">{{ player.currentSong.year }}</span>
              </div>
              <div class="detail-row">
                <span class="detail-label">Duration</span>
                <span class="detail-val">
                  {{ formatTime(sliderMax || player.currentSong.durationSeconds) }}
                </span>
              </div>
            </div>
          </div>

          <!-- Pill Toggles Row (Lyrics / Details) -->
          <div class="pills-row">
            <button
              type="button"
              class="mode-pill"
              :class="{ active: activePanel === 'lyrics' }"
              @click="togglePanel('lyrics')"
            >
              Lyrics
            </button>
            <button
              type="button"
              class="mode-pill"
              :class="{ active: activePanel === 'details' }"
              @click="togglePanel('details')"
            >
              Details
            </button>
          </div>

          <!-- Track Title + Artist + Heart -->
          <div class="track-row">
            <div class="track-meta">
              <h2 class="track-title">{{ player.currentSong.title }}</h2>
              <p class="track-artist">{{ player.currentSong.artist }}</p>
            </div>

            <button
              type="button"
              class="heart-btn"
              :class="{ liked: isCurrentLiked }"
              :aria-label="isCurrentLiked ? 'Unlike song' : 'Like song'"
              @click="handleToggleCurrentLike"
            >
              <ion-icon :icon="isCurrentLiked ? heart : heartOutline" />
            </button>
          </div>

          <p v-if="player.errorMessage" class="np-error">
            {{ player.errorMessage }}
          </p>

          <!-- Sleek Seekbar + Timestamps + Speed Badge -->
          <div class="seek-block" @touchstart.stop @pointerdown.stop>
            <input
              type="range"
              class="np-range"
              aria-label="Seek audio position"
              :min="0"
              :max="sliderMax > 0 ? sliderMax : 1"
              :step="0.1"
              :value="displayTime"
              :disabled="sliderMax <= 0"
              :style="{ '--pct': `${displayPercent}%` }"
              @input="onSeekInput"
              @change="onSeekCommit"
              @pointerup="commitIfSeeking"
              @touchend="commitIfSeeking"
              @pointercancel="cancelSeeking"
              @blur="cancelSeeking"
            />
            <div class="time-row">
              <span>{{ formatTime(displayTime) }}</span>
              <button
                type="button"
                class="center-badge-btn"
                title="Change playback speed"
                @click="openSpeedPicker"
              >
                {{ player.playbackRate === 1 ? "HQ" : `${player.playbackRate}x` }}
              </button>
              <button
                type="button"
                class="time-toggle-btn"
                title="Toggle remaining / total time"
                @click="showRemaining = !showRemaining"
              >
                {{ rightTimeLabel }}
              </button>
            </div>
          </div>

          <!-- Transport Controls (Large Frosted Glass Circle Play/Pause) -->
          <div class="transport-row">
            <button
              type="button"
              class="transport-btn"
              :class="{ active: player.isShuffle }"
              aria-label="Toggle shuffle"
              @click="player.toggleShuffle()"
            >
              <ion-icon :icon="shuffle" />
              <span v-if="player.isShuffle" class="active-dot" aria-hidden="true" />
            </button>

            <button
              type="button"
              class="transport-btn skip-btn"
              aria-label="Previous song"
              @click="player.prev()"
            >
              <ion-icon :icon="playSkipBack" />
            </button>

            <button
              type="button"
              class="glass-play-circle"
              aria-label="Play or pause"
              @click="player.togglePlay()"
            >
              <ion-icon :icon="player.isPlaying ? pause : play" />
            </button>

            <button
              type="button"
              class="transport-btn skip-btn"
              aria-label="Next song"
              @click="player.next()"
            >
              <ion-icon :icon="playSkipForward" />
            </button>

            <button
              type="button"
              class="transport-btn repeat-btn"
              :class="{ active: player.repeatMode !== 'off' }"
              :aria-label="`Repeat mode: ${player.repeatMode}`"
              @click="player.cycleRepeat()"
            >
              <ion-icon :icon="repeat" />
              <span v-if="player.repeatMode === 'one'" class="repeat-one">1</span>
              <span
                v-if="player.repeatMode !== 'off'"
                class="active-dot"
                aria-hidden="true"
              />
            </button>
          </div>

          <!-- Bottom 4 Liquid Glass Utility Circles -->
          <div class="bottom-actions-row">
            <button
              type="button"
              class="lg-circle-btn"
              aria-label="Share song"
              title="Share"
              @click="handleShareSong"
            >
              <ion-icon :icon="shareSocialOutline" />
            </button>

            <button
              type="button"
              class="lg-circle-btn"
              aria-label="Add to playlist"
              title="Add to playlist"
              @click="openAddToPlaylist"
            >
              <ion-icon :icon="addCircleOutline" />
            </button>

            <button
              type="button"
              class="lg-circle-btn"
              aria-label="Open queue"
              title="Queue"
              @click="isQueueOpen = true"
            >
              <ion-icon :icon="listOutline" />
            </button>

            <button
              type="button"
              class="lg-circle-btn"
              aria-label="More options"
              title="More options"
              @click="openMoreMenu"
            >
              <ion-icon :icon="ellipsisHorizontal" />
            </button>
          </div>

          <!-- Desktop-only Volume Row -->
          <div class="desktop-volume">
            <button
              type="button"
              class="transport-btn"
              :aria-label="player.isMuted || player.volume === 0 ? 'Unmute' : 'Mute'"
              @click="player.toggleMute()"
            >
              <ion-icon :icon="volumeIcon" />
            </button>
            <input
              type="range"
              class="np-range"
              aria-label="Volume"
              :min="0"
              :max="1"
              :step="0.01"
              :value="effectiveVolume"
              :style="{ '--pct': `${Math.round(effectiveVolume * 100)}%` }"
              @input="onVolumeInput"
            />
          </div>
        </section>
      </main>
    </div>
  </ion-modal>

  <QueueModal :is-open="isQueueOpen" @close="isQueueOpen = false" />

  <LyricsEditorModal
    v-if="player.currentSong"
    :is-open="isLyricsEditorOpen"
    :song="player.currentSong"
    :existing-lyrics="currentSavedLyrics"
    :initial-text="editorInitialText"
    @close="isLyricsEditorOpen = false"
    @saved="handleLyricsSaved"
    @deleted="handleLyricsDeleted"
  />

  <AddToPlaylistModal
    :is-open="isAddToPlaylistOpen"
    :song="player.currentSong"
    @close="isAddToPlaylistOpen = false"
  />
</template>

<script setup lang="ts">
import { ref, computed, watch, onBeforeUnmount } from "vue";
import { useRouter } from "vue-router";
import {
  IonModal,
  IonIcon,
  actionSheetController,
  toastController,
  type ActionSheetButton,
} from "@ionic/vue";
import {
  chevronDown,
  ellipsisHorizontal,
  musicalNotes,
  play,
  pause,
  playSkipBack,
  playSkipForward,
  shuffle,
  repeat,
  listOutline,
  moonOutline,
  heart,
  heartOutline,
  addCircleOutline,
  shareSocialOutline,
  speedometerOutline,
  cloudDownloadOutline,
  createOutline,
  checkmarkOutline,
  closeOutline,
  timerOutline,
  volumeHigh,
  volumeMedium,
  volumeLow,
  volumeMute,
} from "ionicons/icons";
import { useAuthStore } from "../stores/auth";
import { useLibraryStore } from "../stores/library";
import { PLAYBACK_RATES, usePlayerStore } from "../stores/player";
import type { FetchedLyricsResult, SongLyrics } from "../types/lyrics";
import {
  fetchLyricsFromLrclib,
  fetchSongLyrics,
  saveSongLyrics,
} from "../services/lyrics";
import { clampOffsetMs, formatOffsetSeconds, parseLrc } from "../utils/lrc";
import { formatTime } from "../utils/format";
import {
  DEFAULT_COVER_PALETTE,
  extractCoverPalette,
  type CoverPalette,
} from "../utils/color";
import QueueModal from "./QueueModal.vue";
import LyricsView from "./LyricsView.vue";
import LyricsEditorModal from "./LyricsEditorModal.vue";
import AddToPlaylistModal from "./AddToPlaylistModal.vue";

const props = defineProps<{
  isOpen: boolean;
}>();

const emit = defineEmits<{
  (e: "close"): void;
}>();

const router = useRouter();
const authStore = useAuthStore();
const libraryStore = useLibraryStore();
const player = usePlayerStore();

const activePanel = ref<"art" | "lyrics" | "details">("art");
const showRemaining = ref(true);
const isSeeking = ref(false);
const seekPreview = ref(0);
const hasCoverError = ref(false);
const isQueueOpen = ref(false);
const isAddToPlaylistOpen = ref(false);
const coverPalette = ref<CoverPalette>(DEFAULT_COVER_PALETTE);

// Lyrics state
const isLyricsEditorOpen = ref(false);
const lyricsCache = ref<Record<string, SongLyrics | null>>({});
const previewLyrics = ref<FetchedLyricsResult | null>(null);
const isLoadingLyrics = ref(false);
const isFetchingOnline = ref(false);
const isSavingLyrics = ref(false);
const lyricsError = ref("");
const lyricsInfo = ref("");
const localOffsetMs = ref(0);
let offsetSaveTimer: number | null = null;

const coverBgStyle = computed(() => {
  const url = player.currentSong?.coverUrl;
  if (!url || hasCoverError.value) return null;
  return { backgroundImage: `url(${JSON.stringify(url)})` };
});

const sliderMax = computed(() =>
  player.duration > 0 && Number.isFinite(player.duration) ? player.duration : 0,
);

const displayTime = computed(() =>
  isSeeking.value ? seekPreview.value : player.currentTime,
);

const displayPercent = computed(() => {
  if (sliderMax.value <= 0) return 0;
  return Math.min(100, Math.max(0, (displayTime.value / sliderMax.value) * 100));
});

const rightTimeLabel = computed(() => {
  if (sliderMax.value <= 0) return "00:00";
  if (showRemaining.value) {
    const remaining = Math.max(0, sliderMax.value - displayTime.value);
    return formatTime(remaining);
  }
  return formatTime(sliderMax.value);
});

const effectiveVolume = computed(() => (player.isMuted ? 0 : player.volume));

const volumeIcon = computed(() => {
  if (effectiveVolume.value <= 0) return volumeMute;
  if (effectiveVolume.value < 0.35) return volumeLow;
  if (effectiveVolume.value < 0.7) return volumeMedium;
  return volumeHigh;
});

const sleepTimerLabel = computed(() => {
  if (player.sleepTimerMode === "timer") {
    return formatTime(player.sleepTimerRemainingSec);
  }
  if (player.sleepTimerMode === "end-of-track") {
    return "End of track";
  }
  return "";
});

const isCurrentLiked = computed(() =>
  player.currentSong ? libraryStore.isLiked(player.currentSong.id) : false,
);

const canEditLyrics = computed(() => {
  const song = player.currentSong;
  return Boolean(
    song &&
      authStore.isAuthenticated &&
      authStore.user?.uid &&
      song.ownerId === authStore.user.uid,
  );
});

const currentSavedLyrics = computed<SongLyrics | null>(() => {
  const id = player.currentSong?.id;
  if (!id) return null;
  return lyricsCache.value[id] ?? null;
});

const hasSyncedLyrics = computed(() => {
  const synced = (previewLyrics.value ?? currentSavedLyrics.value)?.syncedLyrics;
  return Boolean(synced && parseLrc(synced).lines.length > 0);
});

const editorInitialText = computed<string | undefined>(() => {
  if (previewLyrics.value) {
    return (
      previewLyrics.value.syncedLyrics ?? previewLyrics.value.plainLyrics ?? ""
    );
  }
  return undefined;
});

function togglePanel(panel: "lyrics" | "details") {
  activePanel.value = activePanel.value === panel ? "art" : panel;
  if (activePanel.value === "lyrics" && player.currentSong?.id) {
    void ensureLyricsLoaded(player.currentSong.id);
  }
}

function runAfterSheet(action: () => void | Promise<void>) {
  window.setTimeout(() => {
    void action();
  }, 90);
}

function clearOffsetSaveTimer() {
  if (offsetSaveTimer !== null) {
    window.clearTimeout(offsetSaveTimer);
    offsetSaveTimer = null;
  }
}

function resetTransientLyricsState() {
  previewLyrics.value = null;
  lyricsError.value = "";
  lyricsInfo.value = "";
  isFetchingOnline.value = false;
  clearOffsetSaveTimer();
  const saved = currentSavedLyrics.value;
  localOffsetMs.value = saved?.offsetMs ?? 0;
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

async function ensureLyricsLoaded(songId: string) {
  if (songId in lyricsCache.value) {
    localOffsetMs.value = lyricsCache.value[songId]?.offsetMs ?? 0;
    return;
  }

  isLoadingLyrics.value = true;
  lyricsError.value = "";
  lyricsInfo.value = "";

  try {
    const result = await fetchSongLyrics(songId);
    if (player.currentSong?.id !== songId) return;
    lyricsCache.value[songId] = result;
    localOffsetMs.value = result?.offsetMs ?? 0;
  } catch (err) {
    if (player.currentSong?.id !== songId) return;
    lyricsError.value =
      err instanceof Error ? err.message : "Failed to load lyrics.";
  } finally {
    if (player.currentSong?.id === songId) {
      isLoadingLyrics.value = false;
    }
  }
}

async function handleFetchOnlineLyrics() {
  const song = player.currentSong;
  if (!song || isFetchingOnline.value) return;

  activePanel.value = "lyrics";
  const targetSongId = song.id;
  isFetchingOnline.value = true;
  lyricsError.value = "";
  lyricsInfo.value = "";

  try {
    const fetched = await fetchLyricsFromLrclib(song);
    if (player.currentSong?.id !== targetSongId) return;

    if (!fetched) {
      lyricsInfo.value = canEditLyrics.value
        ? "No match online. Open ••• to add .lrc lyrics manually."
        : "No matching lyrics found online.";
      await showToast("No matching lyrics found online.", "medium");
      return;
    }

    if (fetched.isInstrumental) {
      lyricsInfo.value = "This track is listed as instrumental.";
      await showToast("Track is listed as instrumental.", "medium");
      return;
    }

    previewLyrics.value = fetched;
    const embeddedOffset = fetched.syncedLyrics
      ? parseLrc(fetched.syncedLyrics).offsetMs
      : 0;
    localOffsetMs.value = embeddedOffset;

    await showToast(
      canEditLyrics.value
        ? "Lyrics loaded. Open ••• to save them."
        : "Previewing lyrics from LRCLIB.",
      "success",
    );
  } catch (err) {
    if (player.currentSong?.id !== targetSongId) return;
    const msg =
      err instanceof Error ? err.message : "Failed to fetch lyrics online.";
    lyricsError.value = msg;
    await showToast(msg, "danger");
  } finally {
    if (player.currentSong?.id === targetSongId) {
      isFetchingOnline.value = false;
    }
  }
}

async function handleSavePreview() {
  const song = player.currentSong;
  const preview = previewLyrics.value;
  if (!song || !preview || !canEditLyrics.value || isSavingLyrics.value) return;

  isSavingLyrics.value = true;
  lyricsError.value = "";

  try {
    const saved = await saveSongLyrics({
      songId: song.id,
      ownerId: song.ownerId,
      syncedLyrics: preview.syncedLyrics,
      plainLyrics: preview.plainLyrics,
      source: "lrclib",
      offsetMs: localOffsetMs.value,
    });
    lyricsCache.value[song.id] = saved;
    previewLyrics.value = null;
    lyricsInfo.value = "";
    await showToast("Lyrics saved to library.", "success");
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to save lyrics.";
    lyricsError.value = msg;
    await showToast(msg, "danger");
  } finally {
    isSavingLyrics.value = false;
  }
}

function discardPreview() {
  previewLyrics.value = null;
  lyricsError.value = "";
  lyricsInfo.value = "";
  localOffsetMs.value = currentSavedLyrics.value?.offsetMs ?? 0;
}

function applyOffset(nextOffsetRaw: number) {
  const nextOffset = clampOffsetMs(nextOffsetRaw);
  localOffsetMs.value = nextOffset;

  const song = player.currentSong;
  const saved = currentSavedLyrics.value;
  if (!song || !saved || previewLyrics.value || !canEditLyrics.value) return;

  const snapshot = {
    songId: song.id,
    ownerId: song.ownerId,
    syncedLyrics: saved.syncedLyrics,
    plainLyrics: saved.plainLyrics,
    source: saved.source,
    offsetMs: nextOffset,
  };

  clearOffsetSaveTimer();
  offsetSaveTimer = window.setTimeout(async () => {
    try {
      const updated = await saveSongLyrics(snapshot);
      lyricsCache.value[snapshot.songId] = updated;
    } catch {
      // Keep local offset active even if background save fails
    }
  }, 500);
}

async function handleLyricsSaved(saved: SongLyrics) {
  lyricsCache.value[saved.songId] = saved;
  previewLyrics.value = null;
  lyricsError.value = "";
  lyricsInfo.value = "";
  localOffsetMs.value = saved.offsetMs;
  isLyricsEditorOpen.value = false;
  activePanel.value = "lyrics";
  await showToast("Lyrics saved.", "success");
}

async function handleLyricsDeleted(songId: string) {
  lyricsCache.value[songId] = null;
  previewLyrics.value = null;
  lyricsError.value = "";
  lyricsInfo.value = "";
  localOffsetMs.value = 0;
  isLyricsEditorOpen.value = false;
  await showToast("Lyrics removed.", "success");
}

async function handleToggleCurrentLike() {
  const song = player.currentSong;
  if (!song) return;

  if (!authStore.isAuthenticated) {
    emit("close");
    await showToast("Please log in to like songs.", "danger");
    await router.push({ name: "login", query: { redirect: "/" } });
    return;
  }

  try {
    const nowLiked = await libraryStore.toggleLike(song.id);
    await showToast(
      nowLiked ? "Added to Liked Songs." : "Removed from Liked Songs.",
      "medium",
    );
  } catch (err) {
    await showToast(
      err instanceof Error ? err.message : "Failed to update like status.",
      "danger",
    );
  }
}

async function openAddToPlaylist() {
  if (!player.currentSong) return;

  if (!authStore.isAuthenticated) {
    emit("close");
    await showToast("Please log in to use playlists.", "danger");
    await router.push({ name: "login", query: { redirect: "/" } });
    return;
  }

  isAddToPlaylistOpen.value = true;
}

async function handleShareSong() {
  const song = player.currentSong;
  if (!song) return;

  const shareText = `${song.title} — ${song.artist}`;
  const shareUrl = window.location.origin;

  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share({
        title: song.title,
        text: shareText,
        url: shareUrl,
      });
      return;
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return;
      }
    }
  }

  try {
    await navigator.clipboard.writeText(`${shareText} (${shareUrl})`);
    await showToast("Track info copied to clipboard.", "success");
  } catch {
    await showToast("Could not share track.", "danger");
  }
}

async function openMoreMenu() {
  const buttons: ActionSheetButton[] = [];

  if (previewLyrics.value && canEditLyrics.value) {
    buttons.push(
      {
        text: isSavingLyrics.value ? "Saving lyrics..." : "Save fetched lyrics",
        icon: checkmarkOutline,
        handler: () => {
          void handleSavePreview();
        },
      },
      {
        text: "Discard lyrics preview",
        icon: closeOutline,
        role: "destructive",
        handler: () => {
          discardPreview();
        },
      },
    );
  }

  buttons.push({
    text: "Fetch lyrics online",
    icon: cloudDownloadOutline,
    handler: () => {
      void handleFetchOnlineLyrics();
    },
  });

  if (canEditLyrics.value) {
    buttons.push({
      text: currentSavedLyrics.value
        ? "Edit / Upload .lrc lyrics"
        : "Add / Upload .lrc lyrics",
      icon: createOutline,
      handler: () => {
        runAfterSheet(() => {
          isLyricsEditorOpen.value = true;
        });
      },
    });
  }

  if (hasSyncedLyrics.value) {
    buttons.push({
      text: `Lyrics sync offset (${formatOffsetSeconds(localOffsetMs.value)})`,
      icon: timerOutline,
      handler: () => {
        runAfterSheet(openOffsetPicker);
      },
    });
  }

  buttons.push(
    {
      text: `Playback speed (${player.playbackRate}x)`,
      icon: speedometerOutline,
      handler: () => {
        runAfterSheet(openSpeedPicker);
      },
    },
    {
      text: sleepTimerLabel.value
        ? `Sleep timer (${sleepTimerLabel.value})`
        : "Sleep timer",
      icon: moonOutline,
      handler: () => {
        runAfterSheet(openSleepTimerPicker);
      },
    },
    {
      text: "Cancel",
      role: "cancel",
    },
  );

  const sheet = await actionSheetController.create({
    header: player.currentSong?.title ?? "Options",
    buttons,
  });
  await sheet.present();
}

async function openOffsetPicker() {
  const buttons: ActionSheetButton[] = [
    {
      text: "Show earlier (+0.5s)",
      handler: () => applyOffset(localOffsetMs.value + 500),
    },
    {
      text: "Show later (-0.5s)",
      handler: () => applyOffset(localOffsetMs.value - 500),
    },
    {
      text: "Show much earlier (+1.0s)",
      handler: () => applyOffset(localOffsetMs.value + 1000),
    },
    {
      text: "Show much later (-1.0s)",
      handler: () => applyOffset(localOffsetMs.value - 1000),
    },
    {
      text: "Reset offset (0.0s)",
      handler: () => applyOffset(0),
    },
    { text: "Cancel", role: "cancel" },
  ];

  const sheet = await actionSheetController.create({
    header: `Lyrics Sync (${formatOffsetSeconds(localOffsetMs.value)})`,
    buttons,
  });
  await sheet.present();
}

async function openSpeedPicker() {
  const buttons: ActionSheetButton[] = PLAYBACK_RATES.map((rate) => ({
    text: rate === player.playbackRate ? `${rate}x (Active)` : `${rate}x`,
    handler: () => {
      player.setPlaybackRate(rate);
    },
  }));
  buttons.push({ text: "Cancel", role: "cancel" });

  const sheet = await actionSheetController.create({
    header: "Playback Speed",
    buttons,
  });
  await sheet.present();
}

async function openSleepTimerPicker() {
  const minutePresets = [5, 15, 30, 45, 60];
  const buttons: ActionSheetButton[] = minutePresets.map((mins) => ({
    text: `${mins} minutes`,
    handler: () => {
      player.setSleepTimerMinutes(mins);
    },
  }));

  buttons.push({
    text: "End of current track",
    handler: () => {
      player.setSleepTimerEndOfTrack();
    },
  });

  if (player.sleepTimerMode !== "off") {
    buttons.push({
      text: "Turn off timer",
      role: "destructive",
      handler: () => {
        player.clearSleepTimer();
      },
    });
  }

  buttons.push({ text: "Cancel", role: "cancel" });

  const sheet = await actionSheetController.create({
    header: "Sleep Timer",
    buttons,
  });
  await sheet.present();
}

function onSeekInput(event: Event) {
  const value = Number((event.target as HTMLInputElement).value);
  if (Number.isFinite(value)) {
    isSeeking.value = true;
    seekPreview.value = value;
  }
}

function onSeekCommit(event: Event) {
  const value = Number((event.target as HTMLInputElement).value);
  isSeeking.value = false;
  if (Number.isFinite(value)) {
    player.seek(value);
  }
}

function commitIfSeeking() {
  if (!isSeeking.value) return;
  const value = seekPreview.value;
  isSeeking.value = false;
  if (Number.isFinite(value)) {
    player.seek(value);
  }
}

function cancelSeeking() {
  isSeeking.value = false;
}

function onVolumeInput(event: Event) {
  const value = Number((event.target as HTMLInputElement).value);
  if (Number.isFinite(value)) {
    player.setVolume(value);
  }
}

watch(
  () => player.currentSong?.coverUrl,
  async (url) => {
    hasCoverError.value = false;
    const palette = await extractCoverPalette(url);
    if (player.currentSong?.coverUrl === url) {
      coverPalette.value = palette;
    }
  },
  { immediate: true },
);

watch(
  () => [props.isOpen, player.currentSong?.id] as const,
  ([open, id], prev) => {
    const prevId = prev?.[1];
    if (id !== prevId) {
      isSeeking.value = false;
      seekPreview.value = 0;
      resetTransientLyricsState();
    }
    if (!id) {
      isQueueOpen.value = false;
      isLyricsEditorOpen.value = false;
      isAddToPlaylistOpen.value = false;
      activePanel.value = "art";
      return;
    }
    if (open) {
      void ensureLyricsLoaded(id);
    }
  },
  { immediate: true },
);

onBeforeUnmount(() => {
  clearOffsetSaveTimer();
});
</script>

<style scoped>
.np-root {
  position: relative;
  width: 100%;
  height: 100%;
  max-height: 100dvh;
  display: flex;
  flex-direction: column;
  background: #040508;
  color: #ffffff;
  overflow: hidden;
  isolation: isolate;
}

/* Deep cover-colored ambient glow (matches deep black top -> cover tint mid -> deep dark bottom) */
.np-ambient-blur {
  position: absolute;
  inset: -60px;
  background-size: cover;
  background-position: center;
  filter: blur(76px) saturate(1.75) brightness(0.68);
  transform: scale(1.22);
  opacity: 0.65;
  pointer-events: none;
  z-index: 0;
}

.np-ambient-gradient {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(
      ellipse 95% 52% at 50% 62%,
      var(--np-accent, #162447) 0%,
      transparent 72%
    ),
    linear-gradient(
      180deg,
      rgba(2, 3, 6, 0.94) 0%,
      rgba(2, 3, 6, 0.82) 30%,
      rgba(6, 10, 18, 0.34) 56%,
      rgba(4, 7, 14, 0.72) 82%,
      rgba(3, 5, 10, 0.94) 100%
    );
  pointer-events: none;
  z-index: 0;
  transition: background 0.55s ease;
}

/* Top Bar */
.np-topbar {
  position: relative;
  z-index: 2;
  flex-shrink: 0;
  padding: calc(12px + env(safe-area-inset-top)) 18px 6px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

/* Shared Liquid Glass Circular Button (Topbar & Bottom Utility Row) */
.lg-circle-btn {
  width: 42px;
  height: 42px;
  padding: 0;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.14);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.09);
  color: rgba(255, 255, 255, 0.9);
  box-shadow:
    inset 0 1px 0.5px rgba(255, 255, 255, 0.22),
    inset 0 -0.5px 0 rgba(255, 255, 255, 0.05),
    0 4px 14px rgba(0, 0, 0, 0.25);
  backdrop-filter: blur(22px) saturate(170%);
  -webkit-backdrop-filter: blur(22px) saturate(170%);
  cursor: pointer;
  flex-shrink: 0;
  transition:
    transform 0.16s cubic-bezier(0.22, 1, 0.36, 1),
    background 0.16s ease,
    border-color 0.16s ease;
}

.lg-circle-btn ion-icon {
  font-size: 19px;
  pointer-events: none;
}

.lg-circle-btn:hover {
  background: rgba(255, 255, 255, 0.15);
}

.lg-circle-btn:active {
  transform: scale(0.92);
}

.lg-circle-btn.is-active {
  background: rgba(255, 255, 255, 0.24);
  border-color: rgba(255, 255, 255, 0.34);
  color: #ffffff;
}

/* Main Seamless Layout */
.np-layout {
  position: relative;
  z-index: 1;
  flex: 1;
  min-height: 0;
  width: 100%;
  max-width: 1080px;
  margin: 0 auto;
  padding: 0 22px calc(18px + env(safe-area-inset-bottom));
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 14px;
}

/* Upper Visual Stage (Artwork or Lyrics or Details) */
.np-visual-stage {
  flex: 1;
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
}

.artwork-container {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.mobile-hidden {
  display: none;
}

.artwork-frame {
  width: min(78vw, 39dvh, 330px);
  aspect-ratio: 1 / 1;
  border-radius: 14px;
  overflow: hidden;
  background: rgba(255, 255, 255, 0.05);
  box-shadow: 0 24px 56px rgba(0, 0, 0, 0.55);
}

.artwork-frame img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.artwork-fallback {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: rgba(255, 255, 255, 0.45);
  font-size: 72px;
}

.mobile-panel-slot {
  width: 100%;
  height: 100%;
  max-height: 44dvh;
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.details-slot {
  padding: 8px 4px;
  overflow-y: auto;
}

.details-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
  max-width: 360px;
  margin: 0 auto;
}

.detail-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16px;
  padding-bottom: 10px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.09);
}

.detail-row:last-child {
  border-bottom: none;
}

.detail-label {
  font-size: 12.5px;
  color: rgba(255, 255, 255, 0.54);
  flex-shrink: 0;
}

.detail-val {
  font-size: 13.5px;
  font-weight: 600;
  color: #ffffff;
  text-align: right;
  word-break: break-word;
}

/* Lower Controls Column (Seamless — zero box container) */
.np-controls-col {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.desktop-panel-stage {
  display: none;
}

/* Mode Pills (Lyrics / Details) */
.pills-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.mode-pill {
  height: 34px;
  min-width: 96px;
  padding: 0 18px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(255, 255, 255, 0.11);
  color: rgba(255, 255, 255, 0.92);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.18);
  backdrop-filter: blur(20px) saturate(160%);
  -webkit-backdrop-filter: blur(20px) saturate(160%);
  transition:
    background 0.18s ease,
    color 0.18s ease,
    border-color 0.18s ease,
    transform 0.14s ease;
}

.mode-pill:active {
  transform: scale(0.95);
}

.mode-pill.active {
  background: #ffffff;
  border-color: #ffffff;
  color: #0b0b0d;
  box-shadow: 0 4px 16px rgba(255, 255, 255, 0.22);
}

/* Title + Artist + Heart */
.track-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.track-meta {
  min-width: 0;
  flex: 1;
}

.track-title {
  margin: 0;
  font-size: 21px;
  font-weight: 700;
  letter-spacing: -0.02em;
  line-height: 1.25;
  color: #ffffff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.track-artist {
  margin: 3px 0 0;
  font-size: 14px;
  color: rgba(255, 255, 255, 0.68);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.heart-btn {
  width: 36px;
  height: 36px;
  padding: 0;
  border: none;
  background: transparent;
  color: rgba(255, 255, 255, 0.85);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
  transition: transform 0.14s ease, color 0.15s ease;
}

.heart-btn ion-icon {
  font-size: 23px;
}

.heart-btn:active {
  transform: scale(0.88);
}

.heart-btn.liked {
  color: #ff5c7c;
}

.np-error {
  margin: -6px 0 0;
  font-size: 12px;
  color: #fda4af;
}

/* Seekbar */
.seek-block {
  width: 100%;
}

.np-range {
  width: 100%;
  height: 18px;
  margin: 0;
  appearance: none;
  -webkit-appearance: none;
  background: transparent;
  cursor: pointer;
}

.np-range:disabled {
  opacity: 0.4;
  cursor: default;
}

.np-range::-webkit-slider-runnable-track {
  height: 3.5px;
  border-radius: 999px;
  background: linear-gradient(
    to right,
    #ffffff var(--pct, 0%),
    rgba(255, 255, 255, 0.24) var(--pct, 0%)
  );
}

.np-range::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 13px;
  height: 13px;
  border-radius: 50%;
  background: #ffffff;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.35);
  margin-top: -4.75px;
  transition: transform 0.16s cubic-bezier(0.22, 1, 0.36, 1);
}

.np-range:active::-webkit-slider-thumb {
  transform: scale(1.3);
}

.np-range::-moz-range-track {
  height: 3.5px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.24);
}

.np-range::-moz-range-progress {
  height: 3.5px;
  border-radius: 999px;
  background: #ffffff;
}

.np-range::-moz-range-thumb {
  width: 13px;
  height: 13px;
  border: none;
  border-radius: 50%;
  background: #ffffff;
}

.time-row {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  margin-top: 3px;
  font-size: 11.5px;
  color: rgba(255, 255, 255, 0.62);
  font-variant-numeric: tabular-nums;
}

.center-badge-btn,
.time-toggle-btn {
  border: none;
  background: transparent;
  color: rgba(255, 255, 255, 0.68);
  font-size: 11px;
  font-weight: 600;
  padding: 2px 6px;
  cursor: pointer;
}

.center-badge-btn {
  letter-spacing: 0.04em;
}

.time-toggle-btn {
  justify-self: end;
  padding-right: 0;
  font-weight: 400;
}

/* Transport Controls */
.transport-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 2px 4px;
}

.transport-btn {
  position: relative;
  width: 38px;
  height: 38px;
  padding: 0;
  border: none;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  color: rgba(255, 255, 255, 0.78);
  cursor: pointer;
  transition: transform 0.14s ease, color 0.15s ease;
}

.transport-btn ion-icon {
  font-size: 21px;
  pointer-events: none;
}

.transport-btn:active {
  transform: scale(0.9);
}

.transport-btn.active {
  color: #ffffff;
}

.skip-btn {
  color: #ffffff;
}

.skip-btn ion-icon {
  font-size: 26px;
}

/* Large Frosted Dark-Glass Play/Pause Circle (matches reference) */
.glass-play-circle {
  width: 66px;
  height: 66px;
  padding: 0;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.18);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.14);
  color: #ffffff;
  box-shadow:
    inset 0 1px 1px rgba(255, 255, 255, 0.28),
    inset 0 -1px 0 rgba(255, 255, 255, 0.06),
    0 10px 28px rgba(0, 0, 0, 0.38);
  backdrop-filter: blur(26px) saturate(180%);
  -webkit-backdrop-filter: blur(26px) saturate(180%);
  cursor: pointer;
  transition:
    transform 0.16s cubic-bezier(0.22, 1, 0.36, 1),
    background 0.16s ease;
}

.glass-play-circle ion-icon {
  font-size: 29px;
}

.glass-play-circle:hover {
  background: rgba(255, 255, 255, 0.2);
}

.glass-play-circle:active {
  transform: scale(0.93);
}

.active-dot {
  position: absolute;
  bottom: 2px;
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: #ffffff;
}

.repeat-one {
  position: absolute;
  top: 4px;
  right: 4px;
  min-width: 13px;
  height: 13px;
  border-radius: 999px;
  background: #ffffff;
  color: #040508;
  font-size: 8.5px;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
}

/* Bottom 4 Glass Circles */
.bottom-actions-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 2px 10px 0;
}

.desktop-volume {
  display: none;
}

/* Short Portrait Phones (zero clipping even at 600px height) */
@media (max-height: 650px) {
  .np-topbar {
    padding: calc(8px + env(safe-area-inset-top)) 16px 2px;
  }

  .np-layout {
    padding: 0 18px calc(12px + env(safe-area-inset-bottom));
    gap: 10px;
  }

  .artwork-frame {
    width: min(64vw, 31dvh, 230px);
  }

  .np-controls-col {
    gap: 10px;
  }

  .mode-pill {
    height: 30px;
    min-width: 84px;
    font-size: 12px;
  }

  .track-title {
    font-size: 18px;
  }

  .track-artist {
    font-size: 13px;
  }

  .glass-play-circle {
    width: 56px;
    height: 56px;
  }

  .glass-play-circle ion-icon {
    font-size: 25px;
  }

  .lg-circle-btn {
    width: 38px;
    height: 38px;
  }
}

/* Landscape Mobile */
@media (orientation: landscape) and (max-height: 520px) and (min-width: 560px) {
  .np-layout {
    display: grid;
    grid-template-columns: minmax(180px, 42%) minmax(0, 1fr);
    align-items: center;
    gap: 24px;
    padding: 0 24px calc(12px + env(safe-area-inset-bottom));
  }

  .artwork-frame {
    width: min(62dvh, 240px);
  }

  .mobile-panel-slot {
    max-height: 68dvh;
  }

  .np-controls-col {
    gap: 8px;
  }

  .glass-play-circle {
    width: 52px;
    height: 52px;
  }
}

/* Tablets */
@media (min-width: 640px) and (max-width: 959px) {
  .np-layout {
    max-width: 500px;
    padding-bottom: calc(24px + env(safe-area-inset-bottom));
  }
}

/* Desktop Two-Column Seamless Stage */
@media (min-width: 960px) {
  .np-topbar {
    padding: 18px 28px 8px;
  }

  .np-layout {
    display: grid;
    grid-template-columns: minmax(300px, 420px) minmax(380px, 1fr);
    align-items: center;
    gap: 52px;
    padding: 8px 40px 32px;
  }

  .artwork-container {
    display: flex !important;
  }

  .artwork-frame {
    width: 100%;
    max-width: 400px;
    border-radius: 18px;
  }

  .mobile-panel-slot {
    display: none;
  }

  .desktop-panel-stage {
    display: flex;
    flex-direction: column;
    height: clamp(160px, 30dvh, 260px);
    min-height: 0;
  }

  .desktop-details {
    margin: auto 0;
    max-width: 100%;
  }

  .np-controls-col {
    gap: 16px;
  }

  .track-title {
    font-size: 26px;
  }

  .track-artist {
    font-size: 15.5px;
  }

  .bottom-actions-row {
    justify-content: flex-start;
    gap: 14px;
    padding: 2px 0 0;
  }

  .desktop-volume {
    display: flex;
    align-items: center;
    gap: 8px;
    max-width: 240px;
  }
}
</style>
