<template>
  <div class="song-row" :class="{ 'is-active': isActive }" role="button" tabindex="0" @click="emit('select', song)"
    @keydown.enter="emit('select', song)" @keydown.space.prevent="emit('select', song)">
    <div class="col-index" aria-hidden="true">
      <ion-icon v-if="isActive && isPlaying" :icon="volumeHigh" class="playing-icon" />
      <span v-else>{{ index ?? "" }}</span>
    </div>

    <div class="col-track">
      <div class="song-thumb">
        <img v-if="song.coverUrl && !hasCoverError" :src="song.coverUrl" :alt="song.title"
          @error="hasCoverError = true" />
        <div v-else class="cover-fallback" aria-hidden="true">
          <ion-icon :icon="musicalNotes" />
        </div>
      </div>

      <div class="song-meta">
        <div class="song-title" :class="{ 'active-title': isActive }">
          {{ song.title }}
        </div>
        <div class="song-subtitle">
          <span class="song-artist">{{ song.artist }}</span>
          <span class="mobile-duration">
            • {{ song.durationSeconds > 0 ? formatTime(song.durationSeconds) : "--:--" }}
          </span>
        </div>
      </div>
    </div>

    <div class="col-album">{{ song.album || "Single" }}</div>

    <div class="col-duration">
      <ion-icon v-if="isActive && isPlaying" :icon="volumeHigh" class="playing-icon tablet-playing-icon"
        aria-label="Playing" />
      <span v-else>
        {{ song.durationSeconds > 0 ? formatTime(song.durationSeconds) : "--:--" }}
      </span>
    </div>

    <div class="col-actions" @click.stop @keydown.stop>
      <button v-if="showLike" type="button" class="icon-btn row-btn" :class="{ 'icon-btn--danger': isLiked }"
        :aria-label="isLiked ? 'Unlike song' : 'Like song'" :title="isLiked ? 'Unlike' : 'Like'"
        @click="emit('toggleLike', song)">
        <ion-icon :icon="isLiked ? heart : heartOutline" />
      </button>

      <button type="button" class="icon-btn row-btn" aria-label="Song options" title="More options"
        @click="emit('manage', song)">
        <ion-icon :icon="ellipsisVertical" />
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from "vue";
import { IonIcon } from "@ionic/vue";
import {
  volumeHigh,
  musicalNotes,
  ellipsisVertical,
  heart,
  heartOutline,
} from "ionicons/icons";
import type { Song } from "../types/song";
import { formatTime } from "../utils/format";

const props = defineProps<{
  song: Song;
  index?: number;
  isActive: boolean;
  isPlaying: boolean;
  isLiked?: boolean;
  showLike?: boolean;
}>();

const emit = defineEmits<{
  (e: "select", song: Song): void;
  (e: "toggleLike", song: Song): void;
  (e: "manage", song: Song): void;
}>();

const hasCoverError = ref(false);

watch(
  () => props.song.coverUrl,
  () => {
    hasCoverError.value = false;
  },
);
</script>

<style scoped>
.song-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border-radius: 12px;
  cursor: pointer;
  transition: background-color 0.16s ease;
}

.song-row:hover {
  background: var(--musify-surface-hover);
}

.song-row.is-active {
  background: var(--musify-accent-soft);
}

.song-row:focus-visible {
  outline: 2px solid var(--musify-accent);
  outline-offset: -2px;
}

.col-index,
.col-album,
.col-duration {
  display: none;
}

.col-track {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.song-thumb {
  width: 48px;
  height: 48px;
  border-radius: 10px;
  overflow: hidden;
  flex-shrink: 0;
  background: var(--musify-surface);
}

.song-thumb img {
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
  background: var(--musify-surface-hover);
  color: var(--musify-text-muted);
  font-size: 20px;
}

.song-meta {
  min-width: 0;
  flex: 1;
}

.song-title {
  font-size: 15px;
  font-weight: 600;
  line-height: 1.3;
  color: var(--musify-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.active-title {
  color: var(--musify-accent);
}

.song-subtitle {
  margin-top: 2px;
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 13px;
  color: var(--musify-text-muted);
  min-width: 0;
}

.song-artist {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.mobile-duration {
  flex-shrink: 0;
  font-variant-numeric: tabular-nums;
}

.col-actions {
  display: flex;
  align-items: center;
  gap: 2px;
  flex-shrink: 0;
}

.row-btn {
  width: 34px;
  height: 34px;
}

.row-btn ion-icon {
  font-size: 18px;
}

.playing-icon {
  font-size: 18px;
  color: var(--musify-accent);
}

/* Tablet */
@media (min-width: 640px) {
  .song-row {
    grid-template-columns: minmax(0, 1.8fr) minmax(0, 1fr) 60px auto;
    gap: 14px;
    padding: 8px 14px;
  }

  .mobile-duration {
    display: none;
  }

  .col-album {
    display: block;
    font-size: 13px;
    color: var(--musify-text-muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .col-duration {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    font-size: 13px;
    color: var(--musify-text-muted);
    font-variant-numeric: tabular-nums;
  }
}

/* Desktop */
@media (min-width: 960px) {
  .song-row {
    grid-template-columns: 32px minmax(0, 2fr) minmax(0, 1.2fr) 60px auto;
    padding: 10px 16px;
  }

  .col-index {
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 13px;
    color: var(--musify-text-muted);
    font-variant-numeric: tabular-nums;
  }

  .tablet-playing-icon {
    display: none;
  }

  .song-thumb {
    width: 44px;
    height: 44px;
    border-radius: 8px;
  }
}
</style>