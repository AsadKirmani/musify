<template>
  <ion-item button :detail="false" @click="emit('select', song)">
    <ion-thumbnail slot="start" class="song-thumb">
      <img
        :src="song.coverUrl || '/default-cover.svg'"
        :alt="song.title"
        @error="onImageError"
      />
    </ion-thumbnail>

    <ion-label>
      <h2 :class="{ 'active-title': isActive }">{{ song.title }}</h2>
      <p>{{ song.artist }}</p>
    </ion-label>

    <ion-icon
      v-if="isActive && isPlaying"
      slot="end"
      :icon="volumeHigh"
      color="primary"
      aria-label="Playing"
    />
    <ion-note v-else slot="end">
      {{ song.durationSeconds > 0 ? formatTime(song.durationSeconds) : '--:--' }}
    </ion-note>
  </ion-item>
</template>

<script setup lang="ts">
import {
  IonItem,
  IonThumbnail,
  IonLabel,
  IonIcon,
  IonNote,
} from '@ionic/vue'
import { volumeHigh } from 'ionicons/icons'
import type { Song } from '../types/song'
import { formatTime } from '../utils/format'

defineProps<{
  song: Song
  isActive: boolean
  isPlaying: boolean
}>()

const emit = defineEmits<{
  (e: 'select', song: Song): void
}>()

function onImageError(event: Event) {
  const img = event.target as HTMLImageElement
  if (!img.src.endsWith('/default-cover.svg')) {
    img.src = '/default-cover.svg'
  }
}
</script>

<style scoped>
.song-thumb {
  --border-radius: 8px;
}

.active-title {
  color: var(--ion-color-primary);
  font-weight: 600;
}
</style>
