<template>
  <div v-if="player.currentSong" class="mini-player">
    <p v-if="player.errorMessage" class="player-error">
      {{ player.errorMessage }}
    </p>

    <div class="seek-row">
      <ion-text color="medium" class="time-label">
        {{ formatTime(isSeeking ? seekPreview : player.currentTime) }}
      </ion-text>

      <ion-range
        class="seek-bar"
        :min="0"
        :max="player.duration > 0 ? player.duration : 1"
        :value="isSeeking ? seekPreview : player.currentTime"
        @ionInput="onSeekInput"
        @ionChange="onSeekChange"
      />

      <ion-text color="medium" class="time-label">
        {{ formatTime(player.duration) }}
      </ion-text>
    </div>

    <div class="controls-row">
      <ion-thumbnail class="mini-thumb">
        <img
          v-if="player.currentSong.coverUrl && !hasCoverError"
          :src="player.currentSong.coverUrl"
          :alt="player.currentSong.title"
          @error="hasCoverError = true"
        />
        <div v-else class="cover-fallback" aria-hidden="true">
          <ion-icon :icon="musicalNotes" />
        </div>
      </ion-thumbnail>

      <div class="track-meta">
        <div class="track-title">{{ player.currentSong.title }}</div>
        <div class="track-artist">{{ player.currentSong.artist }}</div>
      </div>

      <div class="buttons">
        <ion-button
          fill="clear"
          size="small"
          :color="player.isShuffle ? 'primary' : 'medium'"
          aria-label="Toggle shuffle"
          @click="player.toggleShuffle()"
        >
          <ion-icon slot="icon-only" :icon="shuffle" />
        </ion-button>

        <ion-button
          fill="clear"
          size="small"
          aria-label="Previous song"
          @click="player.prev()"
        >
          <ion-icon slot="icon-only" :icon="playSkipBack" />
        </ion-button>

        <ion-button
          fill="clear"
          aria-label="Play or pause"
          @click="player.togglePlay()"
        >
          <ion-icon
            slot="icon-only"
            :icon="player.isPlaying ? pause : play"
          />
        </ion-button>

        <ion-button
          fill="clear"
          size="small"
          aria-label="Next song"
          @click="player.next()"
        >
          <ion-icon slot="icon-only" :icon="playSkipForward" />
        </ion-button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import {
  IonButton,
  IonIcon,
  IonRange,
  IonThumbnail,
  IonText,
} from '@ionic/vue'
import {
  play,
  pause,
  playSkipBack,
  playSkipForward,
  shuffle,
  musicalNotes,
} from 'ionicons/icons'
import { usePlayerStore } from '../stores/player'
import { formatTime } from '../utils/format'

const player = usePlayerStore()
const isSeeking = ref(false)
const seekPreview = ref(0)
const hasCoverError = ref(false)

watch(
  () => player.currentSong?.coverUrl,
  () => {
    hasCoverError.value = false
  }
)

function onSeekInput(event: CustomEvent) {
  const val = event.detail.value
  if (typeof val === 'number') {
    isSeeking.value = true
    seekPreview.value = val
  }
}

function onSeekChange(event: CustomEvent) {
  const val = event.detail.value
  isSeeking.value = false
  if (typeof val === 'number') {
    player.seek(val)
  }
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
}

.seek-bar {
  flex: 1;
  padding-top: 0;
  padding-bottom: 0;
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
  gap: 10px;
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
