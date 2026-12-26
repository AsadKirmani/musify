<template>
    <ion-modal :is-open="isOpen" css-class="now-playing-fullscreen-modal" @didDismiss="emit('close')">
        <div v-if="player.currentSong" class="np-root" :style="{ '--np-tint': coverPalette.bgTop }">
            <div class="ambient-wash" aria-hidden="true" />

            <!-- Minimal Floating Top Bar -->
            <header class="np-topbar">
                <button type="button" class="icon-btn icon-btn--tinted" aria-label="Close player"
                    @click="emit('close')">
                    <ion-icon :icon="chevronDown" />
                </button>

                <div class="mode-capsule" role="tablist" aria-label="Player view">
                    <button type="button" class="mode-btn" :class="{ active: !showLyrics }" role="tab"
                        :aria-selected="!showLyrics" @click="showLyrics = false">
                        Track
                    </button>
                    <button type="button" class="mode-btn" :class="{ active: showLyrics }" role="tab"
                        :aria-selected="showLyrics" @click="showLyrics = true">
                        Lyrics
                    </button>
                </div>

                <button type="button" class="icon-btn icon-btn--tinted" aria-label="More options" @click="openMoreMenu">
                    <ion-icon :icon="ellipsisHorizontal" />
                </button>
            </header>

            <!-- Responsive Minimal Stage -->
            <main class="np-stage" :class="{ 'lyrics-open': showLyrics }">
                <section class="artwork-col" :class="{ 'mobile-hide': showLyrics }">
                    <div class="art-frame">
                        <img v-if="player.currentSong.coverUrl && !hasCoverError" :src="player.currentSong.coverUrl"
                            :alt="player.currentSong.title" @error="hasCoverError = true" />
                        <div v-else class="art-fallback" aria-hidden="true">
                            <ion-icon :icon="musicalNotes" />
                        </div>
                    </div>

                    <div class="meta-line desktop-only-flex">
                        <span v-if="player.currentSong.album">{{ player.currentSong.album }}</span>
                        <span v-if="player.currentSong.album && player.currentSong.year">•</span>
                        <span v-if="player.currentSong.year">{{ player.currentSong.year }}</span>
                        <span v-if="player.currentSong.year || player.currentSong.album">•</span>
                        <span>{{ formatTime(sliderMax || player.currentSong.durationSeconds) }}</span>
                    </div>
                </section>

                <!-- Liquid Glass Control / Lyrics Panel -->
                <section class="glass-panel" :class="{ 'is-lyrics': showLyrics }">
                    <div class="panel-sheen" aria-hidden="true" />

                    <template v-if="!showLyrics">
                        <div class="track-header">
                            <div class="track-text">
                                <h2 class="track-title">{{ player.currentSong.title }}</h2>
                                <p class="track-artist">
                                    {{ player.currentSong.artist }}
                                    <span v-if="player.currentSong.album" class="mobile-album">
                                        • {{ player.currentSong.album }}
                                    </span>
                                </p>
                            </div>

                            <button type="button" class="icon-btn icon-btn--tinted"
                                :class="{ 'icon-btn--danger': isCurrentLiked }"
                                :aria-label="isCurrentLiked ? 'Unlike song' : 'Like song'"
                                @click="handleToggleCurrentLike">
                                <ion-icon :icon="isCurrentLiked ? heart : heartOutline" />
                            </button>
                        </div>

                        <p v-if="player.errorMessage" class="np-error">
                            {{ player.errorMessage }}
                        </p>

                        <div class="seek-block" @touchstart.stop @pointerdown.stop>
                            <input type="range" class="lg-range np-range" aria-label="Seek audio position" :min="0"
                                :max="sliderMax > 0 ? sliderMax : 1" :step="0.1" :value="displayTime"
                                :disabled="sliderMax <= 0" :style="{ '--pct': `${displayPercent}%` }"
                                @input="onSeekInput" @change="onSeekCommit" @pointerup="commitIfSeeking"
                                @touchend="commitIfSeeking" @pointercancel="cancelSeeking" @blur="cancelSeeking" />
                            <div class="time-row">
                                <span>{{ formatTime(displayTime) }}</span>
                                <span>{{ formatTime(sliderMax) }}</span>
                            </div>
                        </div>

                        <div class="transport-row">
                            <button type="button" class="icon-btn" :class="{ 'icon-btn--active': player.isShuffle }"
                                aria-label="Toggle shuffle" @click="player.toggleShuffle()">
                                <ion-icon :icon="shuffle" />
                            </button>

                            <button type="button" class="icon-btn skip-btn" aria-label="Previous song"
                                @click="player.prev()">
                                <ion-icon :icon="playSkipBack" />
                            </button>

                            <button type="button" class="main-play-btn" aria-label="Play or pause"
                                @click="player.togglePlay()">
                                <ion-icon :icon="player.isPlaying ? pause : play" />
                            </button>

                            <button type="button" class="icon-btn skip-btn" aria-label="Next song"
                                @click="player.next()">
                                <ion-icon :icon="playSkipForward" />
                            </button>

                            <button type="button" class="icon-btn repeat-btn"
                                :class="{ 'icon-btn--active': player.repeatMode !== 'off' }"
                                :aria-label="`Repeat mode: ${player.repeatMode}`" @click="player.cycleRepeat()">
                                <ion-icon :icon="repeat" />
                                <span v-if="player.repeatMode === 'one'" class="repeat-one">1</span>
                            </button>
                        </div>

                        <div class="utility-row">
                            <button type="button" class="util-pill" :class="{ active: player.playbackRate !== 1 }"
                                @click="openSpeedPicker">
                                <ion-icon :icon="speedometerOutline" />
                                <span>{{ player.playbackRate }}x</span>
                            </button>

                            <button type="button" class="util-pill" :class="{ active: player.sleepTimerMode !== 'off' }"
                                @click="openSleepTimerPicker">
                                <ion-icon :icon="moonOutline" />
                                <span>{{ sleepTimerLabel }}</span>
                            </button>

                            <button type="button" class="util-pill" @click="isQueueOpen = true">
                                <ion-icon :icon="listOutline" />
                                <span>Queue</span>
                            </button>

                            <button type="button" class="util-pill" @click="openAddToPlaylist">
                                <ion-icon :icon="addCircleOutline" />
                                <span>Save</span>
                            </button>

                            <button type="button" class="util-pill" @click="handleShareSong">
                                <ion-icon :icon="shareSocialOutline" />
                                <span>Share</span>
                            </button>
                        </div>

                        <div class="desktop-volume desktop-only-flex">
                            <button type="button" class="icon-btn"
                                :aria-label="player.isMuted || player.volume === 0 ? 'Unmute' : 'Mute'"
                                @click="player.toggleMute()">
                                <ion-icon :icon="volumeIcon" />
                            </button>
                            <input type="range" class="lg-range np-range" aria-label="Volume" :min="0" :max="1"
                                :step="0.01" :value="effectiveVolume"
                                :style="{ '--pct': `${Math.round(effectiveVolume * 100)}%` }" @input="onVolumeInput" />
                        </div>
                    </template>

                    <template v-else>
                        <div class="lyrics-head">
                            <div class="track-text">
                                <h2 class="lyrics-title">{{ player.currentSong.title }}</h2>
                                <p class="lyrics-artist">{{ player.currentSong.artist }}</p>
                            </div>

                            <button type="button" class="icon-btn icon-btn--tinted"
                                :class="{ 'icon-btn--danger': isCurrentLiked }"
                                :aria-label="isCurrentLiked ? 'Unlike song' : 'Like song'"
                                @click="handleToggleCurrentLike">
                                <ion-icon :icon="isCurrentLiked ? heart : heartOutline" />
                            </button>
                        </div>

                        <div class="lyrics-body">
                            <LyricsView :song-id="player.currentSong.id" :lyrics="currentSavedLyrics"
                                :preview-lyrics="previewLyrics" :current-time="displayTime"
                                :is-loading="isLoadingLyrics" :is-fetching-online="isFetchingOnline"
                                :is-saving="isSavingLyrics" :error-message="lyricsError" :info-message="lyricsInfo"
                                :can-edit="canEditLyrics" :offset-ms="localOffsetMs" @seek="player.seek"
                                @fetch-online="handleFetchOnlineLyrics" @open-editor="isLyricsEditorOpen = true"
                                @adjust-offset="handleAdjustOffset" @save-preview="handleSavePreview"
                                @discard-preview="discardPreview" />
                        </div>

                        <div class="lyrics-footer">
                            <input type="range" class="lg-range np-range" aria-label="Seek audio position" :min="0"
                                :max="sliderMax > 0 ? sliderMax : 1" :step="0.1" :value="displayTime"
                                :disabled="sliderMax <= 0" :style="{ '--pct': `${displayPercent}%` }"
                                @input="onSeekInput" @change="onSeekCommit" @pointerup="commitIfSeeking"
                                @touchend="commitIfSeeking" @pointercancel="cancelSeeking" @blur="cancelSeeking" />
                            <div class="time-row">
                                <span>{{ formatTime(displayTime) }}</span>
                                <span>{{ formatTime(sliderMax) }}</span>
                            </div>
                            <div class="lyrics-transport">
                                <button type="button" class="icon-btn skip-btn" aria-label="Previous song"
                                    @click="player.prev()">
                                    <ion-icon :icon="playSkipBack" />
                                </button>
                                <button type="button" class="main-play-btn main-play-btn--sm" aria-label="Play or pause"
                                    @click="player.togglePlay()">
                                    <ion-icon :icon="player.isPlaying ? pause : play" />
                                </button>
                                <button type="button" class="icon-btn skip-btn" aria-label="Next song"
                                    @click="player.next()">
                                    <ion-icon :icon="playSkipForward" />
                                </button>
                            </div>
                        </div>
                    </template>
                </section>
            </main>
        </div>
    </ion-modal>

    <QueueModal :is-open="isQueueOpen" @close="isQueueOpen = false" />

    <LyricsEditorModal v-if="player.currentSong" :is-open="isLyricsEditorOpen" :song="player.currentSong"
        :existing-lyrics="currentSavedLyrics" :initial-text="editorInitialText" @close="isLyricsEditorOpen = false"
        @saved="handleLyricsSaved" @deleted="handleLyricsDeleted" />

    <AddToPlaylistModal :is-open="isAddToPlaylistOpen" :song="player.currentSong"
        @close="isAddToPlaylistOpen = false" />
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
import { clampOffsetMs, parseLrc } from "../utils/lrc";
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
    initialView?: "artwork" | "lyrics";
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
    return "Sleep";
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
            "success",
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
    const buttons: ActionSheetButton[] = [
        {
            text: `Playback speed (${player.playbackRate}x)`,
            icon: speedometerOutline,
            handler: () => {
                void openSpeedPicker();
            },
        },
        {
            text:
                player.sleepTimerMode !== "off"
                    ? `Sleep timer (${sleepTimerLabel.value})`
                    : "Sleep timer",
            icon: moonOutline,
            handler: () => {
                void openSleepTimerPicker();
            },
        },
        {
            text: "Open queue",
            icon: listOutline,
            handler: () => {
                isQueueOpen.value = true;
            },
        },
        {
            text: "Add to playlist",
            icon: addCircleOutline,
            handler: () => {
                void openAddToPlaylist();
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
    ];

    const sheet = await actionSheetController.create({
        header: player.currentSong?.title ?? "Options",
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
    () => [props.isOpen, props.initialView] as const,
    ([open, initialView]) => {
        if (!open) return;
        showLyrics.value = initialView === "lyrics";
        const id = player.currentSong?.id;
        if (showLyrics.value && id) {
            void ensureLyricsLoaded(id);
        }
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
            isAddToPlaylistOpen.value = false;
            showLyrics.value = false;
            return;
        }
        if (props.isOpen && showLyrics.value) {
            void ensureLyricsLoaded(id);
        }
    },
);

watch(showLyrics, (visible) => {
    const id = player.currentSong?.id;
    if (props.isOpen && visible && id) {
        void ensureLyricsLoaded(id);
    }
});

onBeforeUnmount(() => {
    clearOffsetSaveTimer();
});
</script>

<style scoped>
.np-root {
    position: relative;
    height: 100%;
    width: 100%;
    display: flex;
    flex-direction: column;
    background: var(--musify-bg);
    color: var(--musify-text);
    overflow: hidden;
}

/* Soft single neutral cover wash (no heavy neon orbs) */
.ambient-wash {
    position: absolute;
    inset: 0;
    background:
        radial-gradient(ellipse 80% 60% at 50% 0%, var(--np-tint, transparent) 0%, transparent 72%),
        radial-gradient(ellipse 65% 50% at 50% 100%, var(--np-tint, transparent) 0%, transparent 70%);
    opacity: var(--lg-wash-opacity);
    pointer-events: none;
    z-index: 0;
    transition: background 0.6s ease;
}

.np-topbar {
    position: relative;
    z-index: 2;
    flex-shrink: 0;
    padding: calc(12px + env(safe-area-inset-top)) 16px 8px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
}

/* Liquid Glass Segmented Capsule */
.mode-capsule {
    display: inline-flex;
    align-items: center;
    padding: 3px;
    border-radius: 999px;
    background: var(--lg-card);
    border: 1px solid var(--musify-border);
    box-shadow:
        inset 0 1px 0 var(--lg-rim-top),
        inset 0 -0.5px 0 var(--lg-rim-bottom);
    backdrop-filter: var(--lg-blur);
    -webkit-backdrop-filter: var(--lg-blur);
}

.mode-btn {
    height: 30px;
    padding: 0 16px;
    border: none;
    border-radius: 999px;
    background: transparent;
    color: var(--musify-text-muted);
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    transition: background 0.2s ease, color 0.2s ease, box-shadow 0.2s ease;
}

.mode-btn.active {
    background: var(--lg-pill);
    color: var(--musify-text);
    box-shadow:
        0 2px 8px rgba(0, 0, 0, 0.1),
        inset 0 1px 0 var(--lg-rim-top);
}

.np-stage {
    position: relative;
    z-index: 1;
    flex: 1;
    min-height: 0;
    width: 100%;
    max-width: 1060px;
    margin: 0 auto;
    padding: 12px 16px calc(20px + env(safe-area-inset-bottom));
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 18px;
    overflow-y: auto;
}

.np-stage.lyrics-open {
    overflow: hidden;
}

.artwork-col {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 14px;
    margin-top: auto;
}

.mobile-hide {
    display: none;
}

.art-frame {
    width: min(304px, 80vw);
    aspect-ratio: 1 / 1;
    border-radius: 22px;
    overflow: hidden;
    background: var(--musify-surface-hover);
    box-shadow: var(--lg-shadow);
}

.art-frame img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
}

.art-fallback {
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--musify-text-muted);
    font-size: 72px;
}

.meta-line {
    gap: 6px;
    align-items: center;
    font-size: 12.5px;
    color: var(--musify-text-muted);
}

/* Liquid Glass Control & Lyrics Panel */
.glass-panel {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 16px;
    padding: 20px 18px 16px;
    border-radius: 28px;
    background: var(--lg-bg);
    border: 1px solid var(--musify-border);
    box-shadow:
        var(--lg-shadow),
        inset 0 1px 0.5px var(--lg-rim-top),
        inset 0 -0.5px 0 var(--lg-rim-bottom);
    backdrop-filter: var(--lg-blur);
    -webkit-backdrop-filter: var(--lg-blur);
    margin-top: auto;
    overflow: hidden;
}

.panel-sheen {
    position: absolute;
    inset: 0;
    background: var(--lg-sheen);
    pointer-events: none;
    z-index: 0;
}

.glass-panel>*:not(.panel-sheen) {
    position: relative;
    z-index: 1;
}

.glass-panel.is-lyrics {
    flex: 1;
    min-height: 0;
    margin-top: 0;
    padding: 16px;
    gap: 10px;
}

.track-header,
.lyrics-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
}

.track-text {
    min-width: 0;
    flex: 1;
}

.track-title {
    margin: 0;
    font-size: 20px;
    font-weight: 700;
    letter-spacing: -0.02em;
    line-height: 1.25;
    color: var(--musify-text);
}

.track-artist {
    margin: 4px 0 0;
    font-size: 14px;
    color: var(--musify-text-muted);
}

.np-error {
    margin: 0;
    font-size: 12.5px;
    color: var(--musify-danger);
}

.seek-block {
    width: 100%;
}

/* Liquid Glass Droplet Slider */
.lg-range {
    width: 100%;
    height: 20px;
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

.np-range::-webkit-slider-runnable-track {
    height: 4px;
    border-radius: 999px;
    background: linear-gradient(to right,
            var(--lg-fill) var(--pct, 0%),
            var(--lg-track) var(--pct, 0%));
}

.np-range::-webkit-slider-thumb {
    -webkit-appearance: none;
    appearance: none;
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.94);
    border: 0.5px solid rgba(0, 0, 0, 0.14);
    box-shadow:
        0 2px 7px rgba(0, 0, 0, 0.25),
        inset 0 1px 1px #ffffff;
    margin-top: -5px;
    transition: transform 0.18s cubic-bezier(0.22, 1, 0.36, 1), background 0.18s ease;
}

.np-range:active::-webkit-slider-thumb {
    transform: scale(1.38);
    background: rgba(255, 255, 255, 0.34);
    backdrop-filter: blur(8px);
}

.np-range::-moz-range-track {
    height: 4px;
    border-radius: 999px;
    background: var(--lg-track);
}

.np-range::-moz-range-progress {
    height: 4px;
    border-radius: 999px;
    background: var(--lg-fill);
}

.np-range::-moz-range-thumb {
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.94);
    border: 0.5px solid rgba(0, 0, 0, 0.14);
    box-shadow: 0 2px 7px rgba(0, 0, 0, 0.25);
}

.time-row {
    display: flex;
    justify-content: space-between;
    margin-top: 2px;
    font-size: 11.5px;
    color: var(--musify-text-muted);
    font-variant-numeric: tabular-nums;
}

.transport-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 6px;
}

.skip-btn ion-icon {
    font-size: 24px;
    color: var(--musify-text);
}

.main-play-btn {
    width: 58px;
    height: 58px;
    padding: 0;
    border: none;
    border-radius: 50%;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: var(--musify-text);
    color: var(--musify-contrast-ink);
    cursor: pointer;
    box-shadow: 0 8px 22px rgba(0, 0, 0, 0.2);
    transition: transform 0.16s cubic-bezier(0.22, 1, 0.36, 1);
}

.main-play-btn ion-icon {
    font-size: 26px;
}

.main-play-btn:hover {
    transform: scale(1.04);
}

.main-play-btn:active {
    transform: scale(0.92);
}

.main-play-btn--sm {
    width: 46px;
    height: 46px;
}

.main-play-btn--sm ion-icon {
    font-size: 21px;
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

.utility-row {
    display: flex;
    align-items: center;
    gap: 8px;
    overflow-x: auto;
    scrollbar-width: none;
    padding-top: 2px;
}

.utility-row::-webkit-scrollbar {
    display: none;
}

.util-pill {
    height: 31px;
    padding: 0 12px;
    border-radius: 999px;
    border: 1px solid var(--musify-border);
    background: var(--musify-surface-hover);
    color: var(--musify-text-muted);
    font-size: 12px;
    font-weight: 500;
    display: inline-flex;
    align-items: center;
    gap: 5px;
    white-space: nowrap;
    flex-shrink: 0;
    cursor: pointer;
    font-variant-numeric: tabular-nums;
    transition: background 0.16s ease, color 0.16s ease;
}

.util-pill ion-icon {
    font-size: 14px;
}

.util-pill:hover {
    color: var(--musify-text);
}

.util-pill.active {
    color: var(--musify-text);
    background: var(--musify-accent-soft);
    border-color: var(--musify-border-strong);
}

/* Remove nested box background inside LyricsView */
.lyrics-body {
    --ion-color-step-50: transparent;
    --ion-background-color: transparent;
    --ion-border-color: var(--musify-border);
    flex: 1;
    min-height: 0;
}

.lyrics-head {
    flex-shrink: 0;
}

.lyrics-title {
    margin: 0;
    font-size: 16.5px;
    font-weight: 700;
    color: var(--musify-text);
}

.lyrics-artist {
    margin: 2px 0 0;
    font-size: 12.5px;
    color: var(--musify-text-muted);
}

.lyrics-footer {
    flex-shrink: 0;
    padding-top: 4px;
}

.lyrics-transport {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 24px;
    margin-top: 4px;
}

.desktop-only-flex {
    display: none;
}

/* Desktop Minimal Split Stage */
@media (min-width: 960px) {
    .mobile-album {
        display: none;
    }

    .desktop-only-flex {
        display: flex;
    }

    .np-topbar {
        padding: 18px 28px 8px;
    }

    .np-stage {
        padding: 16px 36px 36px;
        display: grid;
        grid-template-columns: minmax(300px, 410px) minmax(380px, 1fr);
        align-items: center;
        gap: 36px;
        overflow: hidden;
    }

    .artwork-col {
        display: flex !important;
        margin-top: 0;
        justify-content: center;
    }

    .art-frame {
        width: 100%;
        max-width: 390px;
        border-radius: 24px;
    }

    .glass-panel {
        margin-top: 0;
        padding: 32px;
        border-radius: 30px;
        gap: 22px;
    }

    .glass-panel.is-lyrics {
        height: min(610px, calc(100vh - 140px));
        padding: 24px 28px;
    }

    .track-title {
        font-size: 26px;
    }

    .track-artist {
        font-size: 15px;
    }

    .utility-row {
        flex-wrap: wrap;
        overflow-x: visible;
    }

    .desktop-volume {
        align-items: center;
        gap: 10px;
        padding-top: 2px;
        max-width: 240px;
    }
}
</style>