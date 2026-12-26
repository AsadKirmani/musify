<template>
    <div class="lyrics-root">
        <!-- Optional LRCLIB preview confirmation bar -->
        <div v-if="previewLyrics" class="preview-bar">
            <span class="preview-label">
                Preview from LRCLIB
                <template v-if="previewLyrics.matchedTitle">
                    • {{ previewLyrics.matchedTitle }}
                </template>
            </span>
            <div class="preview-actions">
                <ion-button v-if="canEdit" size="small" fill="solid" :disabled="isSaving" @click="emit('savePreview')">
                    <ion-icon slot="start" :icon="checkmarkOutline" />
                    Save
                </ion-button>
                <ion-button size="small" fill="clear" color="medium" :disabled="isSaving"
                    @click="emit('discardPreview')">
                    <ion-icon slot="icon-only" :icon="closeOutline" aria-label="Discard preview" />
                </ion-button>
            </div>
        </div>

        <p v-if="errorMessage" class="feedback-text error-text">
            {{ errorMessage }}
        </p>
        <p v-else-if="infoMessage" class="feedback-text info-text">
            {{ infoMessage }}
        </p>

        <!-- Loading state -->
        <div v-if="isLoading" class="lyrics-state">
            <ion-spinner name="crescent" />
            <p>Loading lyrics...</p>
        </div>

        <!-- Synced scrolling lyrics -->
        <div v-else-if="hasSyncedLines" ref="scrollRef" class="lyrics-scroll" @wheel="onUserScrollIntent"
            @touchmove="onUserScrollIntent">
            <div class="lyrics-list">
                <button v-for="(line, index) in parsedLines" :key="line.id" :ref="(el) => setLineRef(index, el)"
                    type="button" class="lyric-line" :class="{
                        active: index === activeIndex,
                        past: activeIndex !== -1 && index < activeIndex,
                    }" @click="onLineTap(line.timeSec)">
                    {{ line.text }}
                </button>
            </div>
        </div>

        <!-- Plain (unsynced) lyrics -->
        <div v-else-if="plainText" class="lyrics-scroll">
            <div class="unsynced-badge">Unsynced lyrics</div>
            <p class="plain-lyrics">{{ plainText }}</p>
        </div>

        <!-- Empty state -->
        <div v-else class="lyrics-state">
            <p>No lyrics available for this song yet.</p>
            <div class="empty-actions">
                <ion-button size="small" fill="outline" :disabled="isFetchingOnline" @click="emit('fetchOnline')">
                    <ion-spinner v-if="isFetchingOnline" name="crescent" />
                    <template v-else>
                        <ion-icon slot="start" :icon="cloudDownloadOutline" />
                        Fetch Online
                    </template>
                </ion-button>

                <ion-button v-if="canEdit" size="small" @click="emit('openEditor')">
                    <ion-icon slot="start" :icon="createOutline" />
                    Add / Upload .lrc
                </ion-button>
            </div>
        </div>

        <!-- Re-sync button when user scrolls manually -->
        <ion-button v-if="hasSyncedLines && isUserScrolling && activeIndex >= 0" size="small" shape="round"
            class="sync-fab" @click="resumeAutoScroll">
            <ion-icon slot="start" :icon="locateOutline" />
            Sync
        </ion-button>

        <!-- Bottom controls bar when lyrics are loaded -->
        <div v-if="!isLoading && (hasSyncedLines || plainText)" class="lyrics-toolbar">
            <div v-if="hasSyncedLines" class="offset-group" aria-label="Lyrics sync offset">
                <ion-button fill="clear" size="small" color="medium" aria-label="Shift lyrics 0.5 seconds later"
                    @click="emit('adjustOffset', -500)">
                    <ion-icon slot="icon-only" :icon="removeOutline" />
                </ion-button>
                <span class="offset-label">{{ formatOffsetSeconds(offsetMs) }}</span>
                <ion-button fill="clear" size="small" color="medium" aria-label="Shift lyrics 0.5 seconds earlier"
                    @click="emit('adjustOffset', 500)">
                    <ion-icon slot="icon-only" :icon="addOutline" />
                </ion-button>
            </div>
            <div v-else />

            <div class="toolbar-actions">
                <ion-button v-if="!previewLyrics" fill="clear" size="small" color="medium" :disabled="isFetchingOnline"
                    @click="emit('fetchOnline')">
                    <ion-spinner v-if="isFetchingOnline" name="crescent" />
                    <template v-else>
                        <ion-icon slot="start" :icon="cloudDownloadOutline" />
                        Fetch
                    </template>
                </ion-button>

                <ion-button v-if="canEdit" fill="clear" size="small" color="medium" @click="emit('openEditor')">
                    <ion-icon slot="start" :icon="createOutline" />
                    Edit
                </ion-button>
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick, onBeforeUnmount } from "vue";
import { IonButton, IonIcon, IonSpinner } from "@ionic/vue";
import {
    cloudDownloadOutline,
    createOutline,
    locateOutline,
    removeOutline,
    addOutline,
    checkmarkOutline,
    closeOutline,
} from "ionicons/icons";
import type { FetchedLyricsResult, SongLyrics } from "../types/lyrics";
import {
    findActiveLyricIndex,
    formatOffsetSeconds,
    parseLrc,
} from "../utils/lrc";

const MANUAL_SCROLL_PAUSE_MS = 4000;

const props = defineProps<{
    songId: string;
    lyrics: SongLyrics | null;
    previewLyrics: FetchedLyricsResult | null;
    currentTime: number;
    isLoading: boolean;
    isFetchingOnline: boolean;
    isSaving: boolean;
    errorMessage: string;
    infoMessage: string;
    canEdit: boolean;
    offsetMs: number;
}>();

const emit = defineEmits<{
    (e: "seek", seconds: number): void;
    (e: "fetchOnline"): void;
    (e: "openEditor"): void;
    (e: "adjustOffset", deltaMs: number): void;
    (e: "savePreview"): void;
    (e: "discardPreview"): void;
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

function resumeAutoScroll() {
    isUserScrolling.value = false;
    clearResumeTimer();
    if (activeIndex.value >= 0) {
        scrollToLine(activeIndex.value);
    }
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

onBeforeUnmount(() => {
    clearResumeTimer();
    lineElements.clear();
});
</script>

<style scoped>
.lyrics-root {
    position: relative;
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;
    border-radius: 16px;
    background: var(--ion-color-step-50, rgba(128, 128, 128, 0.08));
    overflow: hidden;
}

.preview-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 6px 8px 6px 12px;
    background: rgba(var(--ion-color-primary-rgb), 0.14);
    border-bottom: 1px solid rgba(var(--ion-color-primary-rgb), 0.25);
}

.preview-label {
    font-size: 12px;
    font-weight: 600;
    color: var(--ion-color-primary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.preview-actions {
    display: flex;
    align-items: center;
    flex-shrink: 0;
}

.feedback-text {
    margin: 0;
    padding: 8px 14px 0;
    font-size: 12px;
    text-align: center;
}

.error-text {
    color: var(--ion-color-danger);
}

.info-text {
    color: var(--ion-color-medium);
}

.lyrics-state {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 10px;
    padding: 24px;
    text-align: center;
    color: var(--ion-color-medium);
    font-size: 14px;
}

.empty-actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 8px;
    margin-top: 4px;
}

.lyrics-scroll {
    position: relative;
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 24px 18px;
    scroll-behavior: smooth;
}

.lyrics-list {
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 36% 0;
}

.lyric-line {
    width: 100%;
    padding: 4px 2px;
    border: none;
    background: transparent;
    color: var(--ion-color-medium);
    font-size: 17px;
    font-weight: 500;
    line-height: 1.4;
    text-align: left;
    cursor: pointer;
    transition: color 0.2s ease, transform 0.2s ease, opacity 0.2s ease;
    opacity: 0.72;
}

.lyric-line.past {
    opacity: 0.5;
}

.lyric-line.active {
    color: var(--ion-text-color);
    font-size: 20px;
    font-weight: 700;
    opacity: 1;
    transform: translateX(2px);
}

.unsynced-badge {
    display: inline-block;
    margin-bottom: 12px;
    padding: 3px 10px;
    border-radius: 999px;
    background: var(--ion-color-step-150, rgba(128, 128, 128, 0.2));
    color: var(--ion-color-medium);
    font-size: 11px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.04em;
}

.plain-lyrics {
    margin: 0;
    font-size: 15px;
    line-height: 1.75;
    white-space: pre-wrap;
    color: var(--ion-text-color);
}

.sync-fab {
    position: absolute;
    right: 12px;
    bottom: 50px;
    z-index: 2;
}

.lyrics-toolbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 2px 8px;
    border-top: 1px solid var(--ion-border-color, rgba(128, 128, 128, 0.18));
    background: var(--ion-background-color);
    flex-shrink: 0;
}

.offset-group {
    display: flex;
    align-items: center;
}

.offset-label {
    min-width: 42px;
    text-align: center;
    font-size: 11px;
    color: var(--ion-color-medium);
    font-variant-numeric: tabular-nums;
}

.toolbar-actions {
    display: flex;
    align-items: center;
}
</style>