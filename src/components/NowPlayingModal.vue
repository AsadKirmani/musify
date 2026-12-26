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
      <!-- Layer 0: Always-on dynamic palette background -->
      <div class="np-dynamic-bg" aria-hidden="true" />

      <!-- Layer 1: Full-bleed blurred artwork wash (corners match cover colors) -->
      <div
        v-if="coverBgStyle"
        class="np-ambient-blur"
        :style="coverBgStyle"
        aria-hidden="true"
      />

      <!-- Layer 2: Cover artwork faded from all 4 sides & corners -->
      <div
        v-if="coverBgStyle"
        class="np-cover-bg"
        :style="coverBgStyle"
        aria-hidden="true"
      />

      <!-- Layer 3: Progressive blur behind lower lyrics + dock -->
      <div class="np-lower-blur" aria-hidden="true" />

      <!-- Layer 4: Subtle readability scrim -->
      <div class="np-scrim" aria-hidden="true" />

      <!-- Minimal Floating Top Bar -->
      <header class="np-topbar">
        <button
          type="button"
          class="np-glass-btn"
          aria-label="Close player"
          @click="emit('close')"
        >
          <ion-icon :icon="chevronDown" />
        </button>

        <div class="np-context-label">
          {{ player.currentSong.album || "" }}
        </div>

        <button
          type="button"
          class="np-glass-btn"
          aria-label="More options"
          @click="openMoreMenu"
        >
          <ion-icon :icon="ellipsisHorizontal" />
        </button>
      </header>

      <!-- Responsive Unified Stage -->
      <main class="np-stage">
        <!-- Desktop uncropped artwork card (hidden on mobile because cover is faded in background) -->
        <section class="desktop-art-col" aria-hidden="true">
          <div class="desktop-art-frame">
            <img
              v-if="player.currentSong.coverUrl && !hasCoverError"
              :src="player.currentSong.coverUrl"
              :alt="player.currentSong.title"
              @error="hasCoverError = true"
            />
            <div v-else class="desktop-art-fallback">
              <ion-icon :icon="musicalNotes" />
            </div>
          </div>
        </section>

        <!-- Main Column: Open Cover Showcase + 1/3 Lyrics + Compact Glass Player -->
        <section class="np-main-col">
          <!-- Flexible spacer lets the faded cover background breathe on mobile -->
          <div class="cover-spacer" aria-hidden="true" />

          <!-- ~1/3 Screen Pure Lyrics Area -->
          <div class="lyrics-zone">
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

          <!-- Ultra-Compact Floating Liquid Glass Player Capsule -->
          <div class="compact-dock">
            <div class="dock-sheen" aria-hidden="true" />

            <div class="track-row">
              <div class="track-text">
                <h2 class="track-title">{{ player.currentSong.title }}</h2>
                <p class="track-artist">{{ player.currentSong.artist }}</p>
              </div>

              <button
                type="button"
                class="np-dock-icon"
                :class="{ 'is-liked': isCurrentLiked }"
                :aria-label="isCurrentLiked ? 'Unlike song' : 'Like song'"
                @click="handleToggleCurrentLike"
              >
                <ion-icon :icon="isCurrentLiked ? heart : heartOutline" />
              </button>
            </div>

            <p v-if="player.errorMessage" class="np-error">
              {{ player.errorMessage }}
            </p>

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
                <span>{{ formatTime(sliderMax) }}</span>
              </div>
            </div>

            <div class="transport-row">
              <button
                type="button"
                class="np-dock-icon"
                :class="{ 'is-active': player.isShuffle }"
                aria-label="Toggle shuffle"
                @click="player.toggleShuffle()"
              >
                <ion-icon :icon="shuffle" />
              </button>

              <button
                type="button"
                class="np-dock-icon skip-btn"
                aria-label="Previous song"
                @click="player.prev()"
              >
                <ion-icon :icon="playSkipBack" />
              </button>

              <button
                type="button"
                class="main-play-btn"
                aria-label="Play or pause"
                @click="player.togglePlay()"
              >
                <ion-icon :icon="player.isPlaying ? pause : play" />
              </button>

              <button
                type="button"
                class="np-dock-icon skip-btn"
                aria-label="Next song"
                @click="player.next()"
              >
                <ion-icon :icon="playSkipForward" />
              </button>

              <button
                type="button"
                class="np-dock-icon repeat-btn"
                :class="{ 'is-active': player.repeatMode !== 'off' }"
                :aria-label="`Repeat mode: ${player.repeatMode}`"
                @click="player.cycleRepeat()"
              >
                <ion-icon :icon="repeat" />
                <span v-if="player.repeatMode === 'one'" class="repeat-one">1</span>
              </button>
            </div>

            <!-- Desktop-only inline volume slider -->
            <div class="desktop-volume">
              <button
                type="button"
                class="np-dock-icon"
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
    return "End";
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
      text: currentSavedLyrics.value ? "Edit / Upload .lrc lyrics" : "Add / Upload .lrc lyrics",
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
      text: "Open queue",
      icon: listOutline,
      handler: () => {
        runAfterSheet(() => {
          isQueueOpen.value = true;
        });
      },
    },
    {
      text: "Add to playlist",
      icon: addCircleOutline,
      handler: () => {
        runAfterSheet(openAddToPlaylist);
      },
    },
    {
      text: "Share song",
      icon: shareSocialOutline,
      handler: () => {
        void handleShareSong();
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
/* Smoked Liquid Glass palette inside photo-backed Now Playing */
.np-root {
  position: relative;
  width: 100%;
  height: 100%;
  max-height: 100dvh;
  display: flex;
  flex-direction: column;
  background: #0b0b0d;
  color: #f5f5f7;
  overflow: hidden;
  isolation: isolate;
}

/* Layer 0: Always-on dynamic palette gradient */
.np-dynamic-bg {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(
      ellipse 85% 60% at 50% 24%,
      var(--np-accent, #3b3538) 0%,
      transparent 72%
    ),
    linear-gradient(
      180deg,
      var(--np-top, #27272e) 0%,
      var(--np-mid, #141418) 58%,
      #0b0b0d 100%
    );
  pointer-events: none;
  z-index: 0;
  transition: background 0.5s ease;
}

/* Layer 1: Soft blurred cover wash behind all 4 edges & corners */
.np-ambient-blur {
  position: absolute;
  inset: -48px;
  background-size: cover;
  background-position: center;
  filter: blur(58px) saturate(1.75) brightness(0.76);
  transform: scale(1.22);
  opacity: 0.78;
  pointer-events: none;
  z-index: 0;
}

/* Layer 2: Upper cover faded seamlessly on all 4 sides and corners */
.np-cover-bg {
  position: absolute;
  top: 0;
  left: 50%;
  transform: translateX(-50%);
  width: min(100%, 560px);
  height: clamp(320px, 66dvh, 540px);
  background-size: cover;
  background-position: center 22%;
  pointer-events: none;
  z-index: 0;
  -webkit-mask-image:
    radial-gradient(
      ellipse 64% 60% at 50% 42%,
      #000 32%,
      rgba(0, 0, 0, 0.76) 55%,
      rgba(0, 0, 0, 0.22) 78%,
      transparent 98%
    ),
    linear-gradient(
      to right,
      transparent 0%,
      #000 18%,
      #000 82%,
      transparent 100%
    ),
    linear-gradient(
      to bottom,
      transparent 0%,
      #000 14%,
      #000 56%,
      transparent 100%
    );
  -webkit-mask-composite: source-in;
  mask-image:
    radial-gradient(
      ellipse 64% 60% at 50% 42%,
      #000 32%,
      rgba(0, 0, 0, 0.76) 55%,
      rgba(0, 0, 0, 0.22) 78%,
      transparent 98%
    ),
    linear-gradient(
      to right,
      transparent 0%,
      #000 18%,
      #000 82%,
      transparent 100%
    ),
    linear-gradient(
      to bottom,
      transparent 0%,
      #000 14%,
      #000 56%,
      transparent 100%
    );
  mask-composite: intersect;
}

/* Layer 3: Progressive blur behind lower lyrics + dock */
.np-lower-blur {
  position: absolute;
  inset: 0;
  backdrop-filter: blur(18px) saturate(140%);
  -webkit-backdrop-filter: blur(18px) saturate(140%);
  -webkit-mask-image: linear-gradient(
    to bottom,
    transparent 0%,
    transparent 38%,
    rgba(0, 0, 0, 0.72) 64%,
    #000 84%
  );
  mask-image: linear-gradient(
    to bottom,
    transparent 0%,
    transparent 38%,
    rgba(0, 0, 0, 0.72) 64%,
    #000 84%
  );
  pointer-events: none;
  z-index: 0;
}

/* Layer 4: Lighter scrim so lower corners keep their dynamic color tint */
.np-scrim {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    180deg,
    rgba(8, 8, 12, 0.22) 0%,
    rgba(8, 8, 12, 0.06) 26%,
    rgba(8, 8, 12, 0.32) 54%,
    rgba(8, 8, 12, 0.56) 80%,
    rgba(8, 8, 12, 0.72) 100%
  );
  pointer-events: none;
  z-index: 0;
}

/* Top bar */
.np-topbar {
  position: relative;
  z-index: 2;
  flex-shrink: 0;
  padding: calc(10px + env(safe-area-inset-top)) 14px 4px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.np-glass-btn {
  width: 36px;
  height: 36px;
  padding: 0;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.22);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: rgba(18, 18, 22, 0.36);
  color: #ffffff;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.28),
    0 4px 12px rgba(0, 0, 0, 0.22);
  backdrop-filter: blur(22px) saturate(180%);
  -webkit-backdrop-filter: blur(22px) saturate(180%);
  cursor: pointer;
  flex-shrink: 0;
  transition: transform 0.16s cubic-bezier(0.22, 1, 0.36, 1), background 0.16s ease;
}

.np-glass-btn ion-icon {
  font-size: 19px;
  pointer-events: none;
}

.np-glass-btn:active {
  transform: scale(0.92);
}

.np-context-label {
  flex: 1;
  min-width: 0;
  text-align: center;
  font-size: 12.5px;
  font-weight: 600;
  color: rgba(255, 255, 255, 0.88);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  text-shadow: 0 1px 8px rgba(0, 0, 0, 0.45);
}

/* Main Responsive Stage */
.np-stage {
  position: relative;
  z-index: 1;
  flex: 1;
  min-height: 0;
  width: 100%;
  max-width: 1080px;
  margin: 0 auto;
  padding: 0 14px calc(12px + env(safe-area-inset-bottom));
  display: flex;
  flex-direction: column;
}

.desktop-art-col {
  display: none;
}

.np-main-col {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  gap: 8px;
}

.cover-spacer {
  flex: 1;
  min-height: 36px;
}

/* Pure Lyrics (~1/3 of screen height) */
.lyrics-zone {
  height: clamp(128px, 31dvh, 260px);
  flex-shrink: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

/* Ultra-Compact Floating Liquid Glass Player Capsule */
.compact-dock {
  position: relative;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 9px;
  padding: 13px 14px 12px;
  border-radius: 26px;
  background: rgba(22, 22, 28, 0.42);
  border: 1px solid rgba(255, 255, 255, 0.16);
  box-shadow:
    0 18px 44px rgba(0, 0, 0, 0.44),
    inset 0 1px 0.5px rgba(255, 255, 255, 0.26),
    inset 0 -0.5px 0 rgba(255, 255, 255, 0.08);
  backdrop-filter: blur(30px) saturate(190%);
  -webkit-backdrop-filter: blur(30px) saturate(190%);
  overflow: hidden;
}

.dock-sheen {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    145deg,
    rgba(255, 255, 255, 0.14) 0%,
    rgba(255, 255, 255, 0.03) 44%,
    rgba(255, 255, 255, 0) 100%
  );
  pointer-events: none;
  z-index: 0;
}

.compact-dock > *:not(.dock-sheen) {
  position: relative;
  z-index: 1;
}

.track-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.track-text {
  min-width: 0;
  flex: 1;
}

.track-title {
  margin: 0;
  font-size: 16.5px;
  font-weight: 700;
  letter-spacing: -0.015em;
  line-height: 1.25;
  color: #ffffff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.track-artist {
  margin: 2px 0 0;
  font-size: 13px;
  color: rgba(255, 255, 255, 0.68);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.np-error {
  margin: 0;
  font-size: 12px;
  color: #fda4af;
}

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
    #f5f5f7 var(--pct, 0%),
    rgba(255, 255, 255, 0.24) var(--pct, 0%)
  );
}

.np-range::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 13px;
  height: 13px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.96);
  border: 0.5px solid rgba(0, 0, 0, 0.12);
  box-shadow:
    0 2px 6px rgba(0, 0, 0, 0.3),
    inset 0 1px 1px #ffffff;
  margin-top: -4.75px;
  transition: transform 0.16s cubic-bezier(0.22, 1, 0.36, 1), background 0.16s ease;
}

.np-range:active::-webkit-slider-thumb {
  transform: scale(1.36);
  background: rgba(255, 255, 255, 0.38);
  backdrop-filter: blur(8px);
}

.np-range::-moz-range-track {
  height: 3.5px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.24);
}

.np-range::-moz-range-progress {
  height: 3.5px;
  border-radius: 999px;
  background: #f5f5f7;
}

.np-range::-moz-range-thumb {
  width: 13px;
  height: 13px;
  border: none;
  border-radius: 50%;
  background: #ffffff;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.3);
}

.time-row {
  display: flex;
  justify-content: space-between;
  margin-top: 1px;
  font-size: 11px;
  color: rgba(255, 255, 255, 0.65);
  font-variant-numeric: tabular-nums;
}

.transport-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 6px;
}

.np-dock-icon {
  position: relative;
  width: 34px;
  height: 34px;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  color: rgba(255, 255, 255, 0.72);
  cursor: pointer;
  flex-shrink: 0;
  transition: transform 0.14s ease, color 0.14s ease, background 0.14s ease;
}

.np-dock-icon ion-icon {
  font-size: 19px;
  pointer-events: none;
}

.np-dock-icon:hover {
  color: #ffffff;
  background: rgba(255, 255, 255, 0.08);
}

.np-dock-icon:active {
  transform: scale(0.92);
}

.np-dock-icon.is-active {
  color: #ffffff;
  background: rgba(255, 255, 255, 0.16);
  border-color: rgba(255, 255, 255, 0.2);
}

.np-dock-icon.is-liked {
  color: #ff607c;
}

.skip-btn ion-icon {
  font-size: 23px;
  color: #ffffff;
}

.main-play-btn {
  width: 48px;
  height: 48px;
  padding: 0;
  border: none;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: #f5f5f7;
  color: #0b0b0d;
  cursor: pointer;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.28);
  transition: transform 0.16s cubic-bezier(0.22, 1, 0.36, 1);
}

.main-play-btn ion-icon {
  font-size: 23px;
}

.main-play-btn:hover {
  transform: scale(1.04);
}

.main-play-btn:active {
  transform: scale(0.92);
}

.repeat-one {
  position: absolute;
  top: 4px;
  right: 4px;
  min-width: 12px;
  height: 12px;
  border-radius: 999px;
  background: #f5f5f7;
  color: #0b0b0d;
  font-size: 8px;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
}

.desktop-volume {
  display: none;
}

/* Very short portrait screens (small phones with browser bars open) */
@media (max-height: 620px) {
  .np-topbar {
    padding-top: calc(6px + env(safe-area-inset-top));
    padding-bottom: 2px;
  }

  .lyrics-zone {
    height: clamp(92px, 26dvh, 170px);
  }

  .compact-dock {
    padding: 10px 12px 9px;
    gap: 6px;
    border-radius: 22px;
  }

  .track-title {
    font-size: 15px;
  }

  .track-artist {
    font-size: 12px;
  }

  .main-play-btn {
    width: 42px;
    height: 42px;
  }

  .main-play-btn ion-icon {
    font-size: 20px;
  }
}

/* Landscape mobile phones */
@media (orientation: landscape) and (max-height: 520px) and (min-width: 560px) {
  .np-cover-bg {
    display: none;
  }

  .np-stage {
    padding: 0 20px calc(10px + env(safe-area-inset-bottom));
  }

  .np-main-col {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(280px, 380px);
    align-items: center;
    gap: 20px;
  }

  .cover-spacer {
    display: none;
  }

  .lyrics-zone {
    height: calc(100dvh - 76px);
  }
}

/* Tablets (centered generous card) */
@media (min-width: 640px) and (max-width: 959px) {
  .np-main-col {
    max-width: 540px;
    width: 100%;
    margin: 0 auto;
  }

  .compact-dock {
    padding: 16px 20px 14px;
    gap: 11px;
  }

  .main-play-btn {
    width: 52px;
    height: 52px;
  }
}

/* Desktop (blurred dynamic background + crisp uncropped cover left, pure lyrics + compact dock right) */
@media (min-width: 960px) {
  .np-cover-bg {
    display: none;
  }

  .np-lower-blur {
    display: none;
  }

  .np-ambient-blur {
    filter: blur(64px) saturate(1.6) brightness(0.72);
    opacity: 0.72;
  }

  .np-scrim {
    background: linear-gradient(
      145deg,
      rgba(10, 10, 14, 0.36) 0%,
      rgba(10, 10, 14, 0.56) 100%
    );
  }

  .np-topbar {
    padding: 16px 28px 8px;
  }

  .np-stage {
    display: grid;
    grid-template-columns: minmax(280px, 400px) minmax(360px, 1fr);
    align-items: center;
    gap: 44px;
    padding: 12px 36px 28px;
  }

  .desktop-art-col {
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .desktop-art-frame {
    width: 100%;
    max-width: 390px;
    aspect-ratio: 1 / 1;
    border-radius: 26px;
    overflow: hidden;
    box-shadow: 0 28px 64px rgba(0, 0, 0, 0.5);
    border: 1px solid rgba(255, 255, 255, 0.14);
    background: rgba(255, 255, 255, 0.06);
  }

  .desktop-art-frame img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }

  .desktop-art-fallback {
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    color: rgba(255, 255, 255, 0.5);
    font-size: 84px;
  }

  .np-main-col {
    justify-content: center;
    gap: 20px;
  }

  .cover-spacer {
    display: none;
  }

  .lyrics-zone {
    height: clamp(190px, 34dvh, 300px);
  }

  .compact-dock {
    padding: 20px 24px 18px;
    gap: 14px;
    border-radius: 28px;
  }

  .track-title {
    font-size: 22px;
  }

  .track-artist {
    font-size: 14.5px;
  }

  .main-play-btn {
    width: 54px;
    height: 54px;
  }

  .desktop-volume {
    display: flex;
    align-items: center;
    gap: 8px;
    max-width: 220px;
    padding-top: 2px;
  }
}
</style>
