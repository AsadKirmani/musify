<template>
  <template v-if="player.currentSong">
    <footer class="mini-dock-shell">
      <p v-if="player.errorMessage" class="player-error">
        {{ player.errorMessage }}
      </p>

      <div
        class="liquid-dock"
        :style="{
          '--dock-tint-a': coverPalette.cardBg,
          '--dock-tint-b': coverPalette.cardBgEnd,
        }"
      >
        <!-- Dynamic Background Layers -->
        <div
          v-if="coverBgStyle"
          class="dock-cover-bg"
          :style="coverBgStyle"
          aria-hidden="true"
        />
        <div class="dock-palette-bg" aria-hidden="true" />
        <div class="dock-scrim" aria-hidden="true" />
        <div class="dock-sheen" aria-hidden="true" />

        <div class="dock-grid">
          <!-- Left: Cover + Title + Artist + Like -->
          <div class="zone-left">
            <button
              type="button"
              class="track-trigger"
              aria-label="Open Now Playing"
              @click="openPlayer('artwork')"
            >
              <div class="dock-thumb">
                <img
                  v-if="player.currentSong.coverUrl && !hasCoverError"
                  :src="player.currentSong.coverUrl"
                  :alt="player.currentSong.title"
                  @error="hasCoverError = true"
                />
                <div v-else class="cover-fallback" aria-hidden="true">
                  <ion-icon :icon="musicalNotes" />
                </div>
              </div>

              <div class="track-meta">
                <div class="track-title">{{ player.currentSong.title }}</div>
                <div class="track-artist">{{ player.currentSong.artist }}</div>
              </div>
            </button>

            <button
              type="button"
              class="icon-btn"
              :class="{ 'icon-btn--danger': isCurrentLiked }"
              :aria-label="isCurrentLiked ? 'Unlike song' : 'Like song'"
              :title="isCurrentLiked ? 'Unlike' : 'Like'"
              @click="handleToggleLike"
            >
              <ion-icon :icon="isCurrentLiked ? heart : heartOutline" />
            </button>
          </div>

          <!-- Center: Transport & Desktop Seekbar -->
          <div class="zone-center">
            <div class="transport-row">
              <button
                type="button"
                class="icon-btn desktop-only"
                :class="{ 'icon-btn--active': player.isShuffle }"
                aria-label="Toggle shuffle"
                title="Shuffle"
                @click="player.toggleShuffle()"
              >
                <ion-icon :icon="shuffle" />
              </button>

              <button
                type="button"
                class="icon-btn desktop-only"
                aria-label="Previous song"
                title="Previous"
                @click="player.prev()"
              >
                <ion-icon :icon="playSkipBack" />
              </button>

              <button
                type="button"
                class="mono-play-btn"
                aria-label="Play or pause"
                :title="player.isPlaying ? 'Pause' : 'Play'"
                @click="player.togglePlay()"
              >
                <ion-icon :icon="player.isPlaying ? pause : play" />
              </button>

              <button
                type="button"
                class="icon-btn desktop-only"
                aria-label="Next song"
                title="Next"
                @click="player.next()"
              >
                <ion-icon :icon="playSkipForward" />
              </button>

              <button
                type="button"
                class="icon-btn repeat-btn desktop-only"
                :class="{ 'icon-btn--active': player.repeatMode !== 'off' }"
                :aria-label="`Repeat mode: ${player.repeatMode}`"
                :title="`Repeat: ${player.repeatMode}`"
                @click="player.cycleRepeat()"
              >
                <ion-icon :icon="repeat" />
                <span v-if="player.repeatMode === 'one'" class="repeat-one">1</span>
              </button>
            </div>

            <div class="seek-row desktop-only-flex">
              <span class="time-label">{{ formatTime(displayTime) }}</span>
              <input
                type="range"
                class="lg-range"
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
              <span class="time-label right">{{ formatTime(sliderMax) }}</span>
            </div>
          </div>

          <!-- Right: Desktop Tools & Volume -->
          <div class="zone-right desktop-only-flex">
            <button
              type="button"
              class="speed-pill"
              :class="{ active: player.playbackRate !== 1 }"
              aria-label="Playback speed"
              title="Playback speed"
              @click="openSpeedPicker"
            >
              <span>{{ player.playbackRate }}x</span>
            </button>

            <button
              type="button"
              class="icon-btn"
              aria-label="Show lyrics"
              title="Lyrics"
              @click="openPlayer('lyrics')"
            >
              <ion-icon :icon="readerOutline" />
            </button>

            <button
              type="button"
              class="icon-btn"
              aria-label="Open queue"
              title="Up Next"
              @click="isQueueOpen = true"
            >
              <ion-icon :icon="listOutline" />
            </button>

            <div class="volume-wrap">
              <button
                type="button"
                class="icon-btn"
                :aria-label="player.isMuted || player.volume === 0 ? 'Unmute' : 'Mute'"
                title="Mute / Unmute"
                @click="player.toggleMute()"
              >
                <ion-icon :icon="volumeIcon" />
              </button>
              <input
                type="range"
                class="lg-range volume-range"
                aria-label="Volume"
                :min="0"
                :max="1"
                :step="0.01"
                :value="effectiveVolume"
                :style="{ '--pct': `${Math.round(effectiveVolume * 100)}%` }"
                @input="onVolumeInput"
              />
            </div>

            <button
              type="button"
              class="icon-btn icon-btn--tinted"
              aria-label="Expand player"
              title="Open full player"
              @click="openPlayer('artwork')"
            >
              <ion-icon :icon="expandOutline" />
            </button>
          </div>
        </div>

        <!-- Mobile Interactive Hairline Progress Bar -->
        <div class="mobile-progress-track" aria-hidden="true">
          <div
            class="mobile-progress-fill"
            :style="{ width: `${displayPercent}%` }"
          />
        </div>
        <input
          type="range"
          class="mobile-seek-input"
          aria-label="Seek audio position"
          :min="0"
          :max="sliderMax > 0 ? sliderMax : 1"
          :step="0.1"
          :value="displayTime"
          :disabled="sliderMax <= 0"
          @input="onSeekInput"
          @change="onSeekCommit"
          @pointerup="commitIfSeeking"
          @touchend="commitIfSeeking"
          @pointercancel="cancelSeeking"
          @blur="cancelSeeking"
          @click.stop
          @pointerdown.stop
          @touchstart.stop
          @keydown.stop
        />
      </div>
    </footer>

    <NowPlayingModal
      :is-open="isSheetOpen"
      :initial-view="sheetInitialView"
      @close="isSheetOpen = false"
    />
    <QueueModal :is-open="isQueueOpen" @close="isQueueOpen = false" />
  </template>
</template>

<script setup lang="ts">
import { ref, computed, watch } from "vue";
import { useRouter } from "vue-router";
import {
  IonIcon,
  actionSheetController,
  toastController,
  type ActionSheetButton,
} from "@ionic/vue";
import {
  play,
  pause,
  playSkipBack,
  playSkipForward,
  musicalNotes,
  shuffle,
  repeat,
  heart,
  heartOutline,
  readerOutline,
  listOutline,
  volumeHigh,
  volumeMedium,
  volumeLow,
  volumeMute,
  expandOutline,
} from "ionicons/icons";
import { useAuthStore } from "../stores/auth";
import { useLibraryStore } from "../stores/library";
import { PLAYBACK_RATES, usePlayerStore } from "../stores/player";
import { formatTime } from "../utils/format";
import {
  DEFAULT_COVER_PALETTE,
  extractCoverPalette,
  type CoverPalette,
} from "../utils/color";
import NowPlayingModal from "./NowPlayingModal.vue";
import QueueModal from "./QueueModal.vue";

const router = useRouter();
const authStore = useAuthStore();
const libraryStore = useLibraryStore();
const player = usePlayerStore();

const isSeeking = ref(false);
const seekPreview = ref(0);
const hasCoverError = ref(false);
const isSheetOpen = ref(false);
const sheetInitialView = ref<"artwork" | "lyrics">("artwork");
const isQueueOpen = ref(false);
const coverPalette = ref<CoverPalette>(DEFAULT_COVER_PALETTE);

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

const isCurrentLiked = computed(() =>
  player.currentSong ? libraryStore.isLiked(player.currentSong.id) : false,
);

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
  () => player.currentSong?.id,
  (id) => {
    isSeeking.value = false;
    seekPreview.value = 0;
    if (!id) {
      isSheetOpen.value = false;
      isQueueOpen.value = false;
    }
  },
);

function openPlayer(view: "artwork" | "lyrics") {
  sheetInitialView.value = view;
  isSheetOpen.value = true;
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

async function handleToggleLike() {
  const song = player.currentSong;
  if (!song) return;

  if (!authStore.isAuthenticated) {
    await router.push({ name: "login", query: { redirect: "/" } });
    return;
  }

  try {
    await libraryStore.toggleLike(song.id);
  } catch (err) {
    const toast = await toastController.create({
      message: err instanceof Error ? err.message : "Failed to update like.",
      duration: 2200,
      color: "danger",
    });
    await toast.present();
  }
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
</script>

<style scoped>
.mini-dock-shell {
  flex-shrink: 0;
  z-index: 50;
  padding: 6px 10px calc(10px + env(safe-area-inset-bottom));
  background: transparent;
}

.player-error {
  margin: 0 8px 6px;
  font-size: 12px;
  text-align: center;
  color: var(--musify-danger);
}

.liquid-dock {
  position: relative;
  border-radius: 24px;
  padding: 9px 10px 13px 9px;
  background: var(--lg-bg);
  border: 1px solid var(--musify-border);
  box-shadow:
    var(--lg-shadow),
    inset 0 1px 0.5px var(--lg-rim-top),
    inset 0 -0.5px 0 var(--lg-rim-bottom);
  overflow: hidden;
  isolation: isolate;
}

/* Layer 1: Real blurred album artwork across the entire pill */
.dock-cover-bg {
  position: absolute;
  inset: -24px;
  background-size: cover;
  background-position: center;
  filter: blur(32px) saturate(1.85);
  transform: scale(1.25);
  opacity: var(--lg-dyn-blur-opacity);
  pointer-events: none;
  z-index: 0;
  transition: opacity 0.4s ease;
}

/* Layer 2: Extracted cover-palette harmonic gradient */
.dock-palette-bg {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    125deg,
    var(--dock-tint-a, transparent) 0%,
    var(--dock-tint-b, transparent) 100%
  );
  opacity: var(--lg-dyn-tint-opacity);
  pointer-events: none;
  z-index: 0;
  transition: background 0.5s ease;
}

/* Layer 3: Adaptive Liquid Glass frosted scrim for crisp contrast */
.dock-scrim {
  position: absolute;
  inset: 0;
  background: var(--lg-dyn-dock-scrim);
  backdrop-filter: var(--lg-blur);
  -webkit-backdrop-filter: var(--lg-blur);
  pointer-events: none;
  z-index: 0;
}

/* Layer 4: Optical specular sheen */
.dock-sheen {
  position: absolute;
  inset: 0;
  background: var(--lg-sheen);
  pointer-events: none;
  z-index: 1;
}

.dock-grid {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.zone-left {
  display: flex;
  align-items: center;
  gap: 4px;
  flex: 1;
  min-width: 0;
}

.track-trigger {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 0;
  border: none;
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
}

.dock-thumb {
  width: 44px;
  height: 44px;
  border-radius: 15px;
  overflow: hidden;
  flex-shrink: 0;
  background: var(--musify-surface-hover);
  box-shadow: 0 3px 10px rgba(0, 0, 0, 0.16);
}

.dock-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.cover-fallback {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--musify-text-muted);
  font-size: 19px;
}

.track-meta {
  min-width: 0;
  flex: 1;
}

.track-title {
  font-size: 14px;
  font-weight: 600;
  letter-spacing: -0.01em;
  color: var(--musify-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.track-artist {
  margin-top: 1px;
  font-size: 12px;
  color: var(--musify-text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.zone-center {
  flex-shrink: 0;
}

.transport-row {
  display: flex;
  align-items: center;
  gap: 4px;
}

.mono-play-btn {
  width: 38px;
  height: 38px;
  padding: 0;
  border: none;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: var(--musify-text);
  color: var(--musify-contrast-ink);
  cursor: pointer;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.18);
  transition: transform 0.16s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.15s ease;
}

.mono-play-btn ion-icon {
  font-size: 18px;
}

.mono-play-btn:hover {
  transform: scale(1.05);
}

.mono-play-btn:active {
  transform: scale(0.92);
}

.repeat-btn {
  position: relative;
}

.repeat-one {
  position: absolute;
  top: 4px;
  right: 4px;
  min-width: 13px;
  height: 13px;
  border-radius: 999px;
  background: var(--musify-text);
  color: var(--musify-contrast-ink);
  font-size: 8.5px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
}

/* Mobile Hairline Progress + Interactive Overlay */
.mobile-progress-track {
  position: absolute;
  left: 20px;
  right: 20px;
  bottom: 4px;
  height: 2.5px;
  border-radius: 999px;
  background: var(--lg-track);
  overflow: hidden;
  z-index: 3;
  pointer-events: none;
}

.mobile-progress-fill {
  height: 100%;
  border-radius: 999px;
  background: var(--lg-fill);
  transition: width 0.15s linear;
}

.mobile-seek-input {
  position: absolute;
  left: 16px;
  right: 16px;
  bottom: 0;
  width: calc(100% - 32px);
  height: 18px;
  margin: 0;
  opacity: 0;
  z-index: 4;
  cursor: pointer;
}

.mobile-seek-input:disabled {
  cursor: default;
}

.desktop-only,
.desktop-only-flex {
  display: none;
}

/* Optical Liquid-Glass Droplet Slider */
.lg-range {
  flex: 1;
  min-width: 0;
  height: 18px;
  margin: 0;
  appearance: none;
  -webkit-appearance: none;
  background: transparent;
  cursor: pointer;
}

.lg-range:disabled {
  opacity: 0.4;
  cursor: default;
}

.lg-range::-webkit-slider-runnable-track {
  height: 3.5px;
  border-radius: 999px;
  background: linear-gradient(
    to right,
    var(--lg-fill) var(--pct, 0%),
    var(--lg-track) var(--pct, 0%)
  );
}

.lg-range::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.92);
  border: 0.5px solid rgba(0, 0, 0, 0.14);
  box-shadow:
    0 2px 6px rgba(0, 0, 0, 0.24),
    inset 0 1px 1px #ffffff;
  margin-top: -4.25px;
  opacity: 0;
  transition: opacity 0.15s ease, transform 0.18s cubic-bezier(0.22, 1, 0.36, 1);
}

.lg-range:hover::-webkit-slider-thumb,
.lg-range:focus-visible::-webkit-slider-thumb,
.lg-range:active::-webkit-slider-thumb {
  opacity: 1;
}

.lg-range:active::-webkit-slider-thumb {
  transform: scale(1.38);
  background: rgba(255, 255, 255, 0.35);
  backdrop-filter: blur(8px);
}

.lg-range::-moz-range-track {
  height: 3.5px;
  border-radius: 999px;
  background: var(--lg-track);
}

.lg-range::-moz-range-progress {
  height: 3.5px;
  border-radius: 999px;
  background: var(--lg-fill);
}

.lg-range::-moz-range-thumb {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.92);
  border: 0.5px solid rgba(0, 0, 0, 0.14);
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.24);
  opacity: 0;
}

.lg-range:hover::-moz-range-thumb,
.lg-range:active::-moz-range-thumb {
  opacity: 1;
}

@media (min-width: 960px) {
  .mini-dock-shell {
    padding: 8px 18px 14px;
  }

  .liquid-dock {
    max-width: 1320px;
    margin: 0 auto;
    border-radius: 26px;
    padding: 10px 18px;
  }

  .mobile-progress-track,
  .mobile-seek-input {
    display: none;
  }

  .desktop-only {
    display: inline-flex;
  }

  .desktop-only-flex {
    display: flex;
  }

  .dock-grid {
    display: grid;
    grid-template-columns: minmax(220px, 1fr) minmax(340px, 1.45fr) minmax(240px, 1fr);
    align-items: center;
    gap: 18px;
  }

  .dock-thumb {
    width: 48px;
    height: 48px;
    border-radius: 14px;
  }

  .zone-center {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 3px;
    width: 100%;
    max-width: 520px;
    margin: 0 auto;
  }

  .transport-row {
    gap: 10px;
  }

  .seek-row {
    width: 100%;
    align-items: center;
    gap: 10px;
  }

  .time-label {
    min-width: 34px;
    font-size: 11px;
    color: var(--musify-text-muted);
    font-variant-numeric: tabular-nums;
  }

  .time-label.right {
    text-align: right;
  }

  .zone-right {
    align-items: center;
    justify-content: flex-end;
    gap: 6px;
  }

  .speed-pill {
    height: 28px;
    padding: 0 10px;
    border-radius: 999px;
    border: 1px solid var(--musify-border);
    background: var(--lg-card);
    color: var(--musify-text-muted);
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    font-variant-numeric: tabular-nums;
    box-shadow: inset 0 1px 0 var(--lg-rim-top);
  }

  .speed-pill.active {
    color: var(--musify-text);
    background: var(--musify-accent-soft);
  }

  .volume-wrap {
    display: flex;
    align-items: center;
    gap: 2px;
    width: 116px;
  }

  .volume-range {
    width: 74px;
  }

  .volume-range::-webkit-slider-thumb {
    opacity: 1;
  }
}
</style>
