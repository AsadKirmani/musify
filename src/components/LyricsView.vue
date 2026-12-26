<template>
  <div class="lyrics-root">
    <!-- Loading / Online fetching -->
    <div v-if="isLoading || isFetchingOnline" class="lyrics-state">
      <ion-spinner name="crescent" class="lyrics-spinner" />
      <p>{{ isFetchingOnline ? "Fetching lyrics..." : "Loading lyrics..." }}</p>
    </div>

    <!-- Synced scrolling lyrics -->
    <div
      v-else-if="hasSyncedLines"
      ref="scrollRef"
      class="lyrics-scroll"
      @wheel="onUserScrollIntent"
      @touchmove="onUserScrollIntent"
    >
      <div class="lyrics-list">
        <button
          v-for="(line, index) in parsedLines"
          :key="line.id"
          :ref="(el) => setLineRef(index, el)"
          type="button"
          class="lyric-line"
          :class="{
            active: index === activeIndex,
            past: activeIndex !== -1 && index < activeIndex,
          }"
          @click="onLineTap(line.timeSec)"
        >
          {{ line.text }}
        </button>
      </div>
    </div>

    <!-- Plain unsynced lyrics -->
    <div v-else-if="plainText" class="lyrics-scroll">
      <p class="plain-lyrics">{{ plainText }}</p>
    </div>

    <!-- Empty / Info / Error text only -->
    <div v-else class="lyrics-state">
      <p v-if="errorMessage" class="info-line error-line">
        {{ errorMessage }}
      </p>
      <p v-else-if="infoMessage" class="info-line">
        {{ infoMessage }}
      </p>
      <p v-else class="info-line">
        {{
          canEdit
            ? "No lyrics yet. Open ••• to fetch or add lyrics."
            : "No lyrics yet. Open ••• to fetch lyrics."
        }}
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick, onBeforeUnmount } from "vue";
import { IonSpinner } from "@ionic/vue";
import type { FetchedLyricsResult, SongLyrics } from "../types/lyrics";
import { findActiveLyricIndex, parseLrc } from "../utils/lrc";

const MANUAL_SCROLL_PAUSE_MS = 4000;

const props = defineProps<{
  songId: string;
  lyrics: SongLyrics | null;
  previewLyrics: FetchedLyricsResult | null;
  currentTime: number;
  isLoading: boolean;
  isFetchingOnline: boolean;
  errorMessage: string;
  infoMessage: string;
  canEdit: boolean;
  offsetMs: number;
}>();

const emit = defineEmits<{
  (e: "seek", seconds: number): void;
}>();

const scrollRef = ref<HTMLElement | null>(null);
const isUserScrolling = ref(false);
const lineElements = new Map<number, HTMLButtonElement>();
let resumeTimerId: number | null = null;

const activeSource = computed(() => props.previewLyrics ?? props.lyrics);

const parsed = computed(() => {
  const synced = activeSource.value?.syncedLyrics;
  return synced ? parseLrc(synced) : null;
});

const parsedLines = computed(() => parsed.value?.lines ?? []);
const hasSyncedLines = computed(() => parsedLines.value.length > 0);

const plainText = computed(() => {
  const plain = activeSource.value?.plainLyrics?.trim();
  return plain || "";
});

const activeIndex = computed(() => {
  if (!hasSyncedLines.value) return -1;
  return findActiveLyricIndex(
    parsedLines.value,
    props.currentTime,
    props.offsetMs,
  );
});

function setLineRef(index: number, el: unknown) {
  if (el instanceof HTMLButtonElement) {
    lineElements.set(index, el);
  } else {
    lineElements.delete(index);
  }
}

function clearResumeTimer() {
  if (resumeTimerId !== null) {
    window.clearTimeout(resumeTimerId);
    resumeTimerId = null;
  }
}

function scrollToLine(index: number, behavior: ScrollBehavior = "smooth") {
  const container = scrollRef.value;
  const lineEl = lineElements.get(index);
  if (!container || !lineEl) return;

  const targetTop =
    lineEl.offsetTop - container.clientHeight / 2 + lineEl.clientHeight / 2;
  container.scrollTo({
    top: Math.max(0, targetTop),
    behavior,
  });
}

function onUserScrollIntent() {
  isUserScrolling.value = true;
  clearResumeTimer();
  resumeTimerId = window.setTimeout(() => {
    isUserScrolling.value = false;
  }, MANUAL_SCROLL_PAUSE_MS);
}

function onLineTap(lineTimeSec: number) {
  const seekTarget = Math.max(0, lineTimeSec - props.offsetMs / 1000);
  emit("seek", seekTarget);
  isUserScrolling.value = false;
  clearResumeTimer();
}

watch(activeIndex, async (newIndex) => {
  if (newIndex < 0 || isUserScrolling.value) return;
  await nextTick();
  scrollToLine(newIndex);
});

watch(
  () => props.songId,
  () => {
    lineElements.clear();
    isUserScrolling.value = false;
    clearResumeTimer();
    if (scrollRef.value) {
      scrollRef.value.scrollTop = 0;
    }
  },
);

watch(
  () => hasSyncedLines.value,
  async (hasLines) => {
    if (hasLines && activeIndex.value >= 0) {
      await nextTick();
      scrollToLine(activeIndex.value, "auto");
    }
  },
);

onBeforeUnmount(() => {
  clearResumeTimer();
  lineElements.clear();
});
</script>

<style scoped>
.lyrics-root {
  position: relative;
  height: 100%;
  width: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  background: transparent;
}

.lyrics-state {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 12px 18px;
  text-align: center;
  color: rgba(255, 255, 255, 0.72);
  font-size: 13.5px;
  line-height: 1.45;
}

.lyrics-spinner {
  --color: rgba(255, 255, 255, 0.85);
}

.info-line {
  margin: 0;
  max-width: 290px;
  color: rgba(255, 255, 255, 0.74);
  text-shadow: 0 1px 8px rgba(0, 0, 0, 0.45);
}

.error-line {
  color: #fda4af;
}

.lyrics-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 18px 4px;
  scroll-behavior: smooth;
  scrollbar-width: none;
  -webkit-mask-image: linear-gradient(
    to bottom,
    transparent 0%,
    #000 18%,
    #000 82%,
    transparent 100%
  );
  mask-image: linear-gradient(
    to bottom,
    transparent 0%,
    #000 18%,
    #000 82%,
    transparent 100%
  );
}

.lyrics-scroll::-webkit-scrollbar {
  display: none;
}

.lyrics-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 20px 0 38%;
}

.lyric-line {
  width: 100%;
  padding: 2px 4px;
  border: none;
  background: transparent;
  color: rgba(255, 255, 255, 0.52);
  font-size: clamp(15px, 4vw, 17px);
  font-weight: 500;
  line-height: 1.38;
  text-align: center;
  cursor: pointer;
  transition:
    color 0.22s ease,
    transform 0.22s ease,
    opacity 0.22s ease;
  text-shadow: 0 1px 10px rgba(0, 0, 0, 0.45);
}

.lyric-line.past {
  color: rgba(255, 255, 255, 0.36);
}

.lyric-line.active {
  color: #ffffff;
  font-size: clamp(17.5px, 4.6vw, 20.5px);
  font-weight: 700;
  transform: scale(1.02);
}

.plain-lyrics {
  margin: 0;
  padding: 10px 6px 28px;
  font-size: 14.5px;
  line-height: 1.7;
  text-align: center;
  white-space: pre-wrap;
  color: rgba(255, 255, 255, 0.88);
  text-shadow: 0 1px 10px rgba(0, 0, 0, 0.45);
}

@media (min-width: 960px) {
  .lyric-line,
  .plain-lyrics {
    text-align: left;
    padding-left: 2px;
  }

  .lyric-line.active {
    transform: translateX(4px);
  }

  .lyrics-state {
    align-items: flex-start;
    text-align: left;
    padding-left: 4px;
  }
}
</style>
