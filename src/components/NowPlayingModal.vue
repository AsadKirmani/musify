<template>
    <ion-modal :is-open="isOpen" @didDismiss="emit('close')">
        <ion-header class="ion-no-border">
            <ion-toolbar class="transparent-toolbar">
                <ion-buttons slot="start">
                    <ion-button aria-label="Close player" @click="emit('close')">
                        <ion-icon slot="icon-only" :icon="chevronDown" />
                    </ion-button>
                </ion-buttons>
                <ion-title class="sheet-title">
                    {{ showLyrics ? "Lyrics" : "Now Playing" }}
                </ion-title>
                <ion-buttons slot="end">
                    <ion-button :color="showLyrics ? 'primary' : undefined"
                        :aria-label="showLyrics ? 'Show artwork' : 'Show lyrics'" @click="showLyrics = !showLyrics">
                        <ion-icon slot="icon-only" :icon="readerOutline" />
                    </ion-button>
                    <ion-button aria-label="Open queue" @click="isQueueOpen = true">
                        <ion-icon slot="icon-only" :icon="listOutline" />
                    </ion-button>
                </ion-buttons>
            </ion-toolbar>
        </ion-header>

        <ion-content v-if="player.currentSong" class="now-playing-content" :scroll-y="!showLyrics">
            <div class="player-shell" :class="{ 'lyrics-mode': showLyrics }">
                <div v-if="player.currentSong.coverUrl && !hasCoverError" class="ambient-bg"
                    :style="{ backgroundImage: `url(${player.currentSong.coverUrl})` }" aria-hidden="true" />

                <!-- Artwork mode -->
                <template v-if="!showLyrics">
                    <div class="artwork-wrap">
                        <img v-if="player.currentSong.coverUrl && !hasCoverError" :src="player.currentSong.coverUrl"
                            :alt="player.currentSong.title" class="artwork-img" @error="hasCoverError = true" />
                        <div v-else class="artwork-fallback" aria-hidden="true">
                            <ion-icon :icon="musicalNotes" />
                        </div>
                    </div>

                    <div class="track-header">
                        <h2 class="track-title">{{ player.currentSong.title }}</h2>
                        <p class="track-subtitle">
                            {{ player.currentSong.artist }}
                            <span v-if="player.currentSong.album">
                                • {{ player.currentSong.album }}
                            </span>
                        </p>
                    </div>
                </template>

                <!-- Lyrics mode -->
                <template v-else>
                    <div class="track-header compact-header">
                        <h2 class="track-title compact-title">
                            {{ player.currentSong.title }}
                        </h2>
                        <p class="track-subtitle compact-subtitle">
                            {{ player.currentSong.artist }}
                        </p>
                    </div>

                    <div class="lyrics-stage">
                        <LyricsView :song-id="player.currentSong.id" :lyrics="currentSavedLyrics"
                            :preview-lyrics="previewLyrics" :current-time="displayTime" :is-loading="isLoadingLyrics"
                            :is-fetching-online="isFetchingOnline" :is-saving="isSavingLyrics"
                            :error-message="lyricsError" :info-message="lyricsInfo" :can-edit="canEditLyrics"
                            :offset-ms="localOffsetMs" @seek="player.seek" @fetch-online="handleFetchOnlineLyrics"
                            @open-editor="isLyricsEditorOpen = true" @adjust-offset="handleAdjustOffset"
                            @save-preview="handleSavePreview" @discard-preview="discardPreview" />
                    </div>
                </template>

                <p v-if="player.errorMessage" class="player-error">
                    {{ player.errorMessage }}
                </p>

                <div class="controls-group">
                    <div class="seek-section" @touchstart.stop @pointerdown.stop>
                        <input type="range" class="seek-bar" aria-label="Seek audio position" :min="0"
                            :max="sliderMax > 0 ? sliderMax : 1" :step="0.1" :value="displayTime"
                            :disabled="sliderMax <= 0" :style="{ '--progress': `${displayPercent}%` }"
                            @input="onSeekInput" @change="onSeekCommit" @pointercancel="cancelSeeking"
                            @blur="cancelSeeking" />

                        <div class="time-row">
                            <span>{{ formatTime(displayTime) }}</span>
                            <span>{{ formatTime(sliderMax) }}</span>
                        </div>
                    </div>

                    <div class="transport-row">
                        <ion-button fill="clear" :color="player.isShuffle ? 'primary' : 'medium'"
                            aria-label="Toggle shuffle" @click="player.toggleShuffle()">
                            <ion-icon slot="icon-only" :icon="shuffle" />
                        </ion-button>

                        <ion-button fill="clear" color="dark" aria-label="Previous song" @click="player.prev()">
                            <ion-icon slot="icon-only" :icon="playSkipBack" class="skip-icon" />
                        </ion-button>

                        <ion-button shape="round" class="play-circle" aria-label="Play or pause"
                            @click="player.togglePlay()">
                            <ion-icon slot="icon-only" :icon="player.isPlaying ? pause : play" class="play-icon" />
                        </ion-button>

                        <ion-button fill="clear" color="dark" aria-label="Next song" @click="player.next()">
                            <ion-icon slot="icon-only" :icon="playSkipForward" class="skip-icon" />
                        </ion-button>

                        <ion-button fill="clear" class="repeat-btn"
                            :color="player.repeatMode !== 'off' ? 'primary' : 'medium'"
                            :aria-label="`Repeat mode: ${player.repeatMode}`" @click="player.cycleRepeat()">
                            <ion-icon slot="icon-only" :icon="repeat" />
                            <span v-if="player.repeatMode === 'one'" class="repeat-one-badge">
                                1
                            </span>
                        </ion-button>
                    </div>

                    <div class="extra-row">
                        <ion-button fill="clear" size="small" :color="player.playbackRate !== 1 ? 'primary' : 'medium'"
                            @click="openSpeedPicker">
                            <ion-icon slot="start" :icon="speedometerOutline" />
                            {{ player.playbackRate }}x
                        </ion-button>

                        <ion-button fill="clear" size="small"
                            :color="player.sleepTimerMode !== 'off' ? 'primary' : 'medium'"
                            @click="openSleepTimerPicker">
                            <ion-icon slot="start" :icon="moonOutline" />
                            {{ sleepTimerLabel }}
                        </ion-button>
                    </div>
                </div>
            </div>
        </ion-content>
    </ion-modal>

    <QueueModal :is-open="isQueueOpen" @close="isQueueOpen = false" />

    <LyricsEditorModal v-if="player.currentSong" :is-open="isLyricsEditorOpen" :song="player.currentSong"
        :existing-lyrics="currentSavedLyrics" :initial-text="editorInitialText" @close="isLyricsEditorOpen = false"
        @saved="handleLyricsSaved" @deleted="handleLyricsDeleted" />
</template>

<script setup lang="ts">
import { ref, computed, watch, onBeforeUnmount } from "vue";
import {
    IonModal,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonButton,
    IonContent,
    IonIcon,
    actionSheetController,
    toastController,
    type ActionSheetButton,
} from "@ionic/vue";
import {
    chevronDown,
    musicalNotes,
    play,
    pause,
    playSkipBack,
    playSkipForward,
    shuffle,
    repeat,
    listOutline,
    readerOutline,
    speedometerOutline,
    moonOutline,
} from "ionicons/icons";
import { useAuthStore } from "../stores/auth";
import { PLAYBACK_RATES, usePlayerStore } from "../stores/player";
import type { FetchedLyricsResult, SongLyrics } from "../types/lyrics";
import {
    fetchLyricsFromLrclib,
    fetchSongLyrics,
    saveSongLyrics,
} from "../services/lyrics";
import { clampOffsetMs, parseLrc } from "../utils/lrc";
import { formatTime } from "../utils/format";
import QueueModal from "./QueueModal.vue";
import LyricsView from "./LyricsView.vue";
import LyricsEditorModal from "./LyricsEditorModal.vue";

const props = defineProps<{
    isOpen: boolean;
}>();

const emit = defineEmits<{
    (e: "close"): void;
}>();

const authStore = useAuthStore();
const player = usePlayerStore();

const isSeeking = ref(false);
const seekPreview = ref(0);
const hasCoverError = ref(false);
const isQueueOpen = ref(false);

// Lyrics state
const showLyrics = ref(false);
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

const sleepTimerLabel = computed(() => {
    if (player.sleepTimerMode === "timer") {
        return formatTime(player.sleepTimerRemainingSec);
    }
    if (player.sleepTimerMode === "end-of-track") {
        return "End of track";
    }
    return "Sleep";
});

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

const editorInitialText = computed<string | undefined>(() => {
    if (previewLyrics.value) {
        return (
            previewLyrics.value.syncedLyrics ?? previewLyrics.value.plainLyrics ?? ""
        );
    }
    return undefined;
});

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

async function showToast(message: string, color: "success" | "danger") {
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
    if (!song) return;

    const targetSongId = song.id;
    isFetchingOnline.value = true;
    lyricsError.value = "";
    lyricsInfo.value = "";

    try {
        const fetched = await fetchLyricsFromLrclib(song);
        if (player.currentSong?.id !== targetSongId) return;

        if (!fetched) {
            lyricsInfo.value =
                "No matching lyrics found online. You can add or upload .lrc lyrics manually.";
            return;
        }

        if (fetched.isInstrumental) {
            lyricsInfo.value = "This track is listed as instrumental.";
            return;
        }

        previewLyrics.value = fetched;
        const embeddedOffset = fetched.syncedLyrics
            ? parseLrc(fetched.syncedLyrics).offsetMs
            : 0;
        localOffsetMs.value = embeddedOffset;
    } catch (err) {
        if (player.currentSong?.id !== targetSongId) return;
        lyricsError.value =
            err instanceof Error ? err.message : "Failed to fetch lyrics online.";
    } finally {
        if (player.currentSong?.id === targetSongId) {
            isFetchingOnline.value = false;
        }
    }
}

async function handleSavePreview() {
    const song = player.currentSong;
    const preview = previewLyrics.value;
    if (!song || !preview || !canEditLyrics.value) return;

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
        lyricsError.value =
            err instanceof Error ? err.message : "Failed to save lyrics.";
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

function handleAdjustOffset(deltaMs: number) {
    const nextOffset = clampOffsetMs(localOffsetMs.value + deltaMs);
    localOffsetMs.value = nextOffset;

    // Persist automatically when owner tweaks saved lyrics (debounced)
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
    }, 700);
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

watch(
    () => player.currentSong?.coverUrl,
    () => {
        hasCoverError.value = false;
    },
);

watch(
    () => player.currentSong?.id,
    (id) => {
        isSeeking.value = false;
        seekPreview.value = 0;
        resetTransientLyricsState();
        if (!id) {
            isQueueOpen.value = false;
            isLyricsEditorOpen.value = false;
            showLyrics.value = false;
            return;
        }
        if (props.isOpen && showLyrics.value) {
            void ensureLyricsLoaded(id);
        }
    },
);

watch(
    () => [props.isOpen, showLyrics.value] as const,
    ([open, lyricsVisible]) => {
        const id = player.currentSong?.id;
        if (open && lyricsVisible && id) {
            void ensureLyricsLoaded(id);
        }
    },
);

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

function cancelSeeking() {
    isSeeking.value = false;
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

onBeforeUnmount(() => {
    clearOffsetSaveTimer();
});
</script>

<style scoped>
.transparent-toolbar {
    --background: var(--ion-background-color);
}

.sheet-title {
    font-size: 15px;
    font-weight: 600;
}

.player-shell {
    position: relative;
    min-height: 100%;
    padding: 20px 24px calc(28px + env(safe-area-inset-bottom));
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 20px;
    overflow: hidden;
    max-width: 480px;
    margin: 0 auto;
}

.player-shell.lyrics-mode {
    height: 100%;
    padding-top: 8px;
    gap: 12px;
}

.ambient-bg {
    position: absolute;
    inset: -40px;
    background-size: cover;
    background-position: center;
    filter: blur(56px);
    opacity: 0.24;
    transform: scale(1.2);
    pointer-events: none;
    z-index: 0;
}

.artwork-wrap,
.track-header,
.lyrics-stage,
.player-error,
.controls-group {
    position: relative;
    z-index: 1;
}

.artwork-wrap {
    width: min(300px, 76vw);
    aspect-ratio: 1 / 1;
    margin: 8px auto 0;
    border-radius: 18px;
    overflow: hidden;
    box-shadow: 0 18px 40px rgba(0, 0, 0, 0.28);
}

.artwork-img {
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
    background: var(--ion-color-step-100, rgba(128, 128, 128, 0.16));
    color: var(--ion-color-medium);
    font-size: 84px;
}

.track-header {
    text-align: center;
}

.compact-header {
    text-align: left;
    padding: 0 2px;
}

.track-title {
    margin: 0;
    font-size: 22px;
    font-weight: 700;
    line-height: 1.25;
}

.compact-title {
    font-size: 16px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.track-subtitle {
    margin: 6px 0 0;
    font-size: 14px;
    color: var(--ion-color-medium);
}

.compact-subtitle {
    margin-top: 2px;
    font-size: 12px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.lyrics-stage {
    flex: 1;
    min-height: 0;
}

.player-error {
    margin: 0;
    font-size: 13px;
    text-align: center;
    color: var(--ion-color-danger);
}

.controls-group {
    display: flex;
    flex-direction: column;
    gap: 16px;
    flex-shrink: 0;
}

.seek-section {
    width: 100%;
}

.seek-bar {
    width: 100%;
    height: 24px;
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
            var(--ion-color-step-250, rgba(128, 128, 128, 0.35)) var(--progress, 0%));
}

.seek-bar::-webkit-slider-thumb {
    -webkit-appearance: none;
    appearance: none;
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background: var(--ion-color-primary);
    margin-top: -5px;
}

.seek-bar::-moz-range-track {
    height: 4px;
    border-radius: 999px;
    background: var(--ion-color-step-250, rgba(128, 128, 128, 0.35));
}

.seek-bar::-moz-range-progress {
    height: 4px;
    border-radius: 999px;
    background: var(--ion-color-primary);
}

.seek-bar::-moz-range-thumb {
    width: 14px;
    height: 14px;
    border: none;
    border-radius: 50%;
    background: var(--ion-color-primary);
}

.time-row {
    display: flex;
    justify-content: space-between;
    margin-top: 2px;
    font-size: 12px;
    color: var(--ion-color-medium);
    font-variant-numeric: tabular-nums;
}

.transport-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 4px;
}

.skip-icon {
    font-size: 26px;
}

.play-circle {
    width: 64px;
    height: 64px;
    --padding-start: 0;
    --padding-end: 0;
}

.play-icon {
    font-size: 30px;
}

.repeat-btn {
    position: relative;
}

.repeat-one-badge {
    position: absolute;
    top: 4px;
    right: 4px;
    min-width: 14px;
    height: 14px;
    border-radius: 999px;
    background: var(--ion-color-primary);
    color: var(--ion-color-primary-contrast);
    font-size: 9px;
    font-weight: 700;
    display: flex;
    align-items: center;
    justify-content: center;
    pointer-events: none;
}

.extra-row {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 20px;
}
</style>