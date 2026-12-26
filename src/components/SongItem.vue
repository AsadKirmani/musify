<template>
  <ion-item button :detail="false" @click="emit('select', song)">
    <ion-thumbnail slot="start" class="song-thumb">
      <img v-if="song.coverUrl && !hasCoverError" :src="song.coverUrl" :alt="song.title"
        @error="hasCoverError = true" />
      <div v-else class="cover-fallback" aria-hidden="true">
        <ion-icon :icon="musicalNotes" />
      </div>
    </ion-thumbnail>

    <ion-label>
      <h2 :class="{ 'active-title': isActive }">{{ song.title }}</h2>
      <p>{{ song.artist }}</p>
    </ion-label>

    <ion-icon v-if="isActive && isPlaying" slot="end" :icon="volumeHigh" color="primary" aria-label="Playing" />
    <ion-note v-else slot="end">
      {{ song.durationSeconds > 0 ? formatTime(song.durationSeconds) : '--:--' }}
    </ion-note>

    <ion-button v-if="canManage" slot="end" fill="clear" size="small" color="medium" aria-label="Song options"
      @click.stop="emit('manage', song)">
      <ion-icon slot="icon-only" :icon="ellipsisVertical" />
    </ion-button>
  </ion-item>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import {
  IonItem,
  IonThumbnail,
  IonLabel,
  IonIcon,
  IonNote,
  IonButton,
} from '@ionic/vue'
import { volumeHigh, musicalNotes, ellipsisVertical } from 'ionicons/icons'
import type { Song } from '../types/song'
import { formatTime } from '../utils/format'

const props = defineProps<{
  song: Song
  isActive: boolean
  isPlaying: boolean
  canManage?: boolean
}>()

const emit = defineEmits<{
  (e: 'select', song: Song): void
  (e: 'manage', song: Song): void
}>()

const hasCoverError = ref(false)

watch(
  () => props.song.coverUrl,
  () => {
    hasCoverError.value = false
  }
)
</script>

<style scoped>
.song-thumb {
  --border-radius: 8px;
}

.cover-fallback {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  background: var(--ion-color-step-100, rgba(128, 128, 128, 0.16));
  color: var(--ion-color-medium);
  font-size: 24px;
}

.active-title {
  color: var(--ion-color-primary);
  font-weight: 600;
}
</style>