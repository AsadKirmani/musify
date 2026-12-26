<template>
  <template v-if="player.currentSong">
    <div class="mini-player">
      <p v-if="player.errorMessage" class="player-error">
        {{ player.errorMessage }}
      </p>

      <div class="seek-row">
        <ion-text color="medium" class="time-label">
          {{ formatTime(displayTime) }}
        </ion-text>

        <input type="range" class="seek-bar" aria-label="Seek audio position" :min="0"
          :max="sliderMax > 0 ? sliderMax : 1" :step="0.1" :value="displayTime" :disabled="sliderMax <= 0"
          :style="{ '--progress': `${displayPercent}%` }" @input="onSeekInput" @change="onSeekCommit"
          @pointercancel="cancelSeeking" @blur="cancelSeeking" />

        <ion-text color="medium" class="time-label">
          {{ formatTime(sliderMax) }}
        </ion-text>
      </div>

      <div class="controls-row">
        <button type="button" class="track-trigger" aria-label="Open full player" @click="isSheetOpen = true">
          <ion-thumbnail class="mini-thumb">
            <img v-if="player.currentSong.coverUrl && !hasCoverError" :src="player.currentSong.coverUrl"
              :alt="player.currentSong.title" @error="hasCoverError = true" />
            <div v-else class="cover-fallback" aria-hidden="true">
              <ion-icon :icon="musicalNotes" />
            </div>
          </ion-thumbnail>

          <div class="track-meta">
            <div class="track-title">{{ player.currentSong.title }}</div>
            <div class="track-artist">{{ player.currentSong.artist }}</div>
          </div>
        </button>

        <div class="buttons">
          <ion-button fill="clear" size="small" aria-label="Previous song" @click="player.prev()">
            <ion-icon slot="icon-only" :icon="playSkipBack" />
          </ion-button>

          <ion-button fill="clear" aria-label="Play or pause" @click="player.togglePlay()">
            <ion-icon slot="icon-only" :icon="player.isPlaying ? pause : play" />
          </ion-button>

          <ion-button fill="clear" size="small" aria-label="Next song" @click="player.next()">
            <ion-icon slot="icon-only" :icon="playSkipForward" />
          </ion-button>
        </div>
      </div>
    </div>

    <NowPlayingModal :is-open="isSheetOpen" @close="isSheetOpen = false" />
  </template>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { IonButton, IonIcon, IonThumbnail, IonText } from '@ionic/vue'
import {
  play,
  pause,
  playSkipBack,
  playSkipForward,
  musicalNotes,
} from 'ionicons/icons'
import { usePlayerStore } from '../stores/player'
import { formatTime } from '../utils/format'
import NowPlayingModal from './NowPlayingModal.vue'

const player = usePlayerStore()
const isSeeking = ref(false)
const seekPreview = ref(0)
const hasCoverError = ref(false)
const isSheetOpen = ref(false)

const sliderMax = computed(() =>
  player.duration > 0 && Number.isFinite(player.duration) ? player.duration : 0
)

const displayTime = computed(() =>
  isSeeking.value ? seekPreview.value : player.currentTime
)

const displayPercent = computed(() => {
  if (sliderMax.value <= 0) return 0
  return Math.min(100, Math.max(0, (displayTime.value / sliderMax.value) * 100))
})

watch(
  () => player.currentSong?.coverUrl,
  () => {
    hasCoverError.value = false
  }
)

watch(
  () => player.currentSong?.id,
  (id) => {
    isSeeking.value = false
    seekPreview.value = 0
    if (!id) {
      isSheetOpen.value = false
    }
  }
)

function onSeekInput(event: Event) {
  const value = Number((event.target as HTMLInputElement).value)
  if (Number.isFinite(value)) {
    isSeeking.value = true
    seekPreview.value = value
  }
}

function onSeekCommit(event: Event) {
  const value = Number((event.target as HTMLInputElement).value)
  isSeeking.value = false
  if (Number.isFinite(value)) {
    player.seek(value)
  }
}

function cancelSeeking() {
  isSeeking.value = false
}
</script>

<style scoped>
.mini-player {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 100;
  padding: 6px 12px calc(10px + env(safe-area-inset-bottom));
  background: var(--ion-toolbar-background, var(--ion-background-color));
  border-top: 1px solid var(--ion-border-color, rgba(128, 128, 128, 0.25));
}

.player-error {
  margin: 0 0 4px;
  font-size: 12px;
  color: var(--ion-color-danger);
}

.seek-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}

.seek-bar {
  flex: 1;
  min-width: 0;
  width: 100%;
  height: 20px;
  margin: 0;
  appearance: none;
  -webkit-appearance: none;
  background: transparent;
  cursor: pointer;
}

.seek-bar:disabled {
  opacity: 0.5;
  cursor: default;
}

.seek-bar::-webkit-slider-runnable-track {
  height: 4px;
  border-radius: 999px;
  background: linear-gradient(to right,
      var(--ion-color-primary) var(--progress, 0%),
      var(--ion-color-step-200, rgba(128, 128, 128, 0.35)) var(--progress, 0%));
}

.seek-bar::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: var(--ion-color-primary);
  margin-top: -4px;
}

.seek-bar::-moz-range-track {
  height: 4px;
  border-radius: 999px;
  background: var(--ion-color-step-200, rgba(128, 128, 128, 0.35));
}

.seek-bar::-moz-range-progress {
  height: 4px;
  border-radius: 999px;
  background: var(--ion-color-primary);
}

.seek-bar::-moz-range-thumb {
  width: 12px;
  height: 12px;
  border: none;
  border-radius: 50%;
  background: var(--ion-color-primary);
}

.time-label {
  font-size: 11px;
  min-width: 34px;
  text-align: center;
  font-variant-numeric: tabular-nums;
}

.controls-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.track-trigger {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0;
  border: none;
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
}

.mini-thumb {
  width: 44px;
  height: 44px;
  flex-shrink: 0;
  --border-radius: 6px;
}

.cover-fallback {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  background: var(--ion-color-step-100, rgba(128, 128, 128, 0.16));
  color: var(--ion-color-medium);
  font-size: 20px;
}

.track-meta {
  flex: 1;
  min-width: 0;
}

.track-title {
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.track-artist {
  font-size: 12px;
  color: var(--ion-color-medium);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.buttons {
  display: flex;
  align-items: center;
  flex-shrink: 0;
}
</style>