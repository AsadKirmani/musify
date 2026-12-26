<template>
    <ion-page>
        <ion-header>
            <ion-toolbar>
                <ion-buttons slot="start">
                    <ion-back-button default-href="/library" />
                </ion-buttons>
                <ion-title>{{ pageTitle }}</ion-title>
                <ion-buttons v-if="!isLikedView && playlist" slot="end">
                    <ion-button v-if="resolvedItems.length > 1" :color="isReordering ? 'primary' : undefined"
                        :aria-label="isReordering ? 'Finish reordering' : 'Reorder songs'"
                        @click="isReordering = !isReordering">
                        <ion-icon slot="icon-only" :icon="swapVerticalOutline" />
                    </ion-button>
                    <ion-button aria-label="Playlist options" @click="openPlaylistMenu">
                        <ion-icon slot="icon-only" :icon="ellipsisVertical" />
                    </ion-button>
                </ion-buttons>
            </ion-toolbar>
        </ion-header>

        <ion-content :class="{ 'has-player': !!player.currentSong }">
            <ion-refresher slot="fixed" @ionRefresh="handleRefresh">
                <ion-refresher-content />
            </ion-refresher>

            <div v-if="isLoading" class="state-box">
                <ion-spinner name="crescent" />
                <p>Loading songs...</p>
            </div>

            <div v-else-if="loadError" class="state-box">
                <ion-text color="danger">
                    <p>{{ loadError }}</p>
                </ion-text>
                <ion-button fill="outline" size="small" @click="loadData(false)">
                    Retry
                </ion-button>
            </div>

            <div v-else-if="!isLikedView && !playlist" class="state-box">
                <p>Playlist not found.</p>
                <ion-button router-link="/library" size="small">
                    Back to Library
                </ion-button>
            </div>

            <template v-else>
                <div class="hero-section">
                    <div class="hero-art" :class="{ liked: isLikedView }" aria-hidden="true">
                        <ion-icon :icon="isLikedView ? heart : musicalNotes" />
                    </div>
                    <h1 class="hero-title">{{ pageTitle }}</h1>
                    <p v-if="!isLikedView && playlist?.description" class="hero-desc">
                        {{ playlist.description }}
                    </p>
                    <p class="hero-meta">
                        {{ resolvedSongs.length }}
                        {{ resolvedSongs.length === 1 ? "song" : "songs" }}
                        <span v-if="totalDurationSeconds > 0">
                            • {{ formatTotalDuration(totalDurationSeconds) }}
                        </span>
                    </p>

                    <div v-if="resolvedSongs.length > 0" class="hero-actions">
                        <ion-button size="small" @click="playAll(false)">
                            <ion-icon slot="start" :icon="play" />
                            Play All
                        </ion-button>
                        <ion-button size="small" fill="outline" @click="playAll(true)">
                            <ion-icon slot="start" :icon="shuffle" />
                            Shuffle
                        </ion-button>
                    </div>
                </div>

                <div v-if="missingCount > 0 && !isLikedView" class="missing-banner">
                    <span>
                        {{ missingCount }}
                        {{ missingCount === 1 ? "song is" : "songs are" }} no longer available.
                    </span>
                    <ion-button size="small" fill="clear" @click="pruneMissingSongs">
                        Clean up
                    </ion-button>
                </div>

                <ion-list v-if="isReordering && !isLikedView">
                    <ion-item v-for="(item, idx) in resolvedItems" :key="`${item.song.id}-${item.rawIndex}`">
                        <ion-thumbnail slot="start" class="reorder-thumb">
                            <img v-if="item.song.coverUrl && !failedCovers[item.song.id]" :src="item.song.coverUrl"
                                :alt="item.song.title" @error="failedCovers[item.song.id] = true" />
                            <div v-else class="cover-fallback" aria-hidden="true">
                                <ion-icon :icon="musicalNotes" />
                            </div>
                        </ion-thumbnail>

                        <ion-label>
                            <h3>{{ item.song.title }}</h3>
                            <p>{{ item.song.artist }}</p>
                        </ion-label>

                        <div slot="end" class="reorder-actions">
                            <ion-button fill="clear" size="small" color="medium" :disabled="idx === 0"
                                aria-label="Move up" @click="moveItem(idx, idx - 1)">
                                <ion-icon slot="icon-only" :icon="arrowUpOutline" />
                            </ion-button>
                            <ion-button fill="clear" size="small" color="medium"
                                :disabled="idx === resolvedItems.length - 1" aria-label="Move down"
                                @click="moveItem(idx, idx + 1)">
                                <ion-icon slot="icon-only" :icon="arrowDownOutline" />
                            </ion-button>
                        </div>
                    </ion-item>
                </ion-list>

                <ion-list v-else-if="resolvedSongs.length > 0">
                    <SongItem v-for="song in resolvedSongs" :key="song.id" :song="song"
                        :is-active="player.currentSong?.id === song.id" :is-playing="player.isPlaying"
                        :is-liked="libraryStore.isLiked(song.id)" :show-like="true" @select="handleSelect"
                        @toggle-like="handleToggleLike" @manage="openSongActions" />
                </ion-list>

                <div v-else class="state-box">
                    <p>
                        {{
                            isLikedView
                                ? "Tap the heart icon on any song to save it here."
                                : "No songs in this playlist yet."
                        }}
                    </p>
                    <ion-button router-link="/" size="small" fill="outline">
                        Browse Songs
                    </ion-button>
                </div>
            </template>

            <PlaylistFormModal :is-open="isEditModalOpen" :playlist="playlist" @close="isEditModalOpen = false"
                @saved="handlePlaylistUpdated" />

            <AddToPlaylistModal :is-open="playlistTargetSong !== null" :song="playlistTargetSong"
                @close="playlistTargetSong = null" />
        </ion-content>
    </ion-page>
</template>

<script setup lang="ts">
import { ref, computed, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import {
    IonPage,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonBackButton,
    IonButton,
    IonContent,
    IonList,
    IonItem,
    IonThumbnail,
    IonLabel,
    IonIcon,
    IonSpinner,
    IonRefresher,
    IonRefresherContent,
    IonText,
    actionSheetController,
    alertController,
    toastController,
    onIonViewWillEnter,
    type ActionSheetButton,
} from "@ionic/vue";
import {
    heart,
    musicalNotes,
    play,
    shuffle,
    ellipsisVertical,
    createOutline,
    trashOutline,
    closeOutline,
    arrowUpOutline,
    arrowDownOutline,
    swapVerticalOutline,
    removeCircleOutline,
    heartDislikeOutline,
    addCircleOutline,
    playForwardOutline,
} from "ionicons/icons";
import { useAuthStore } from "../stores/auth";
import { useLibraryStore } from "../stores/library";
import { usePlayerStore } from "../stores/player";
import { fetchSongs } from "../services/songs";
import type { Song } from "../types/song";
import type { Playlist } from "../types/library";
import SongItem from "../components/SongItem.vue";
import PlaylistFormModal from "../components/PlaylistFormModal.vue";
import AddToPlaylistModal from "../components/AddToPlaylistModal.vue";

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const libraryStore = useLibraryStore();
const player = usePlayerStore();

const allSongs = ref<Song[]>([]);
const isLoading = ref(false);
const loadError = ref("");
const isReordering = ref(false);
const isEditModalOpen = ref(false);
const playlistTargetSong = ref<Song | null>(null);
const failedCovers = ref<Record<string, boolean>>({});

const isLikedView = computed(() => route.name === "liked");

const playlistId = computed(() =>
    typeof route.params.id === "string" ? route.params.id : "",
);

const playlist = computed<Playlist | null>(() => {
    if (isLikedView.value || !playlistId.value) return null;
    return libraryStore.getPlaylistById(playlistId.value);
});

const pageTitle = computed(() =>
    isLikedView.value ? "Liked Songs" : playlist.value?.name ?? "Playlist",
);

const songMap = computed(() => new Map(allSongs.value.map((s) => [s.id, s])));

const resolvedItems = computed(() => {
    const sourceIds = isLikedView.value
        ? libraryStore.likedIds
        : playlist.value?.songIds ?? [];

    const items: Array<{ song: Song; rawIndex: number }> = [];
    for (let i = 0; i < sourceIds.length; i++) {
        const id = sourceIds[i];
        if (!id) continue;
        const song = songMap.value.get(id);
        if (song) {
            items.push({ song, rawIndex: i });
        }
    }
    return items;
});

const resolvedSongs = computed(() => resolvedItems.value.map((item) => item.song));

const missingCount = computed(() => {
    if (isLikedView.value || !playlist.value) return 0;
    return Math.max(0, playlist.value.songIds.length - resolvedItems.value.length);
});

const totalDurationSeconds = computed(() =>
    resolvedSongs.value.reduce((sum, song) => sum + (song.durationSeconds || 0), 0),
);

function formatTotalDuration(totalSec: number): string {
    const hours = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    if (hours > 0) {
        return `${hours} hr ${mins} min`;
    }
    return `${Math.max(1, mins)} min`;
}

async function showToast(
    message: string,
    color: "success" | "danger" | "medium",
) {
    const toast = await toastController.create({
        message,
        duration: 2200,
        color,
    });
    await toast.present();
}

async function loadData(silent = false) {
    if (!silent) {
        isLoading.value = true;
    }
    loadError.value = "";

    try {
        const tasks: Promise<unknown>[] = [
            fetchSongs().then((fetched) => {
                allSongs.value = fetched;
            }),
        ];
        if (authStore.user?.uid) {
            tasks.push(libraryStore.loadLibrary(authStore.user.uid, silent));
        }
        await Promise.all(tasks);
    } catch (err) {
        loadError.value =
            err instanceof Error ? err.message : "Failed to load songs.";
    } finally {
        isLoading.value = false;
    }
}

async function handleRefresh(event: CustomEvent) {
    await loadData(true);
    const target = event.target as { complete?: () => Promise<void> } | null;
    await target?.complete?.();
}

function handleSelect(song: Song) {
    player.playSong(song, resolvedSongs.value);
}

async function playAll(shuffled: boolean) {
    if (resolvedSongs.value.length === 0) return;

    if (!shuffled) {
        if (!player.isShuffle) {
            await player.playSong(resolvedSongs.value[0]!, resolvedSongs.value);
        } else {
            player.toggleShuffle();
            await player.playSong(resolvedSongs.value[0]!, resolvedSongs.value);
        }
        return;
    }

    if (!player.isShuffle) {
        player.toggleShuffle();
    }
    const randomIdx = Math.floor(Math.random() * resolvedSongs.value.length);
    await player.playSong(resolvedSongs.value[randomIdx]!, resolvedSongs.value);
}

async function handleToggleLike(song: Song) {
    try {
        const nowLiked = await libraryStore.toggleLike(song.id);
        await showToast(
            nowLiked ? "Added to Liked Songs." : "Removed from Liked Songs.",
            "medium",
        );
    } catch (err) {
        const msg =
            err instanceof Error ? err.message : "Failed to update like status.";
        await showToast(msg, "danger");
    }
}

async function moveItem(fromPos: number, toPos: number) {
    if (!playlist.value) return;
    const fromItem = resolvedItems.value[fromPos];
    const toItem = resolvedItems.value[toPos];
    if (!fromItem || !toItem) return;

    try {
        await libraryStore.moveSongInPlaylist(
            playlist.value.id,
            fromItem.rawIndex,
            toItem.rawIndex,
        );
    } catch (err) {
        const msg =
            err instanceof Error ? err.message : "Failed to reorder songs.";
        await showToast(msg, "danger");
    }
}

async function pruneMissingSongs() {
    if (!playlist.value) return;
    const validIds = resolvedSongs.value.map((song) => song.id);
    try {
        await libraryStore.replacePlaylistSongs(playlist.value.id, validIds);
        await showToast("Missing songs removed.", "success");
    } catch (err) {
        const msg =
            err instanceof Error ? err.message : "Failed to clean up playlist.";
        await showToast(msg, "danger");
    }
}

async function openSongActions(song: Song) {
    const buttons: ActionSheetButton[] = [
        {
            text: "Play next",
            icon: playForwardOutline,
            handler: () => {
                const result = player.playNext(song);
                if (result === "current") {
                    void showToast("This song is already playing.", "medium");
                } else if (result === "playing") {
                    void showToast(`Playing "${song.title}".`, "success");
                } else {
                    void showToast(`"${song.title}" will play next.`, "success");
                }
            },
        },
        {
            text: "Add to queue",
            icon: addCircleOutline,
            handler: () => {
                const result = player.addToQueue(song);
                if (result === "exists") {
                    void showToast("This song is already in the queue.", "medium");
                } else if (result === "playing") {
                    void showToast(`Playing "${song.title}".`, "success");
                } else {
                    void showToast(`Added "${song.title}" to queue.`, "success");
                }
            },
        },
        {
            text: "Add to playlist",
            icon: musicalNotes,
            handler: () => {
                playlistTargetSong.value = song;
            },
        },
    ];

    if (isLikedView.value) {
        buttons.push({
            text: "Remove from Liked Songs",
            role: "destructive",
            icon: heartDislikeOutline,
            handler: () => {
                void handleToggleLike(song);
            },
        });
    } else if (playlist.value) {
        const activePlaylistId = playlist.value.id;
        buttons.push({
            text: "Remove from playlist",
            role: "destructive",
            icon: removeCircleOutline,
            handler: () => {
                void (async () => {
                    try {
                        await libraryStore.removeSongFromPlaylist(activePlaylistId, song.id);
                        await showToast(`Removed "${song.title}".`, "success");
                    } catch (err) {
                        const msg =
                            err instanceof Error ? err.message : "Failed to remove song.";
                        await showToast(msg, "danger");
                    }
                })();
            },
        });
    }

    buttons.push({
        text: "Cancel",
        role: "cancel",
        icon: closeOutline,
    });

    const sheet = await actionSheetController.create({
        header: song.title,
        buttons,
    });
    await sheet.present();
}

async function openPlaylistMenu() {
    if (!playlist.value) return;
    const active = playlist.value;
    const sheet = await actionSheetController.create({
        header: active.name,
        buttons: [
            {
                text: "Edit playlist",
                icon: createOutline,
                handler: () => {
                    isEditModalOpen.value = true;
                },
            },
            {
                text: "Delete playlist",
                role: "destructive",
                icon: trashOutline,
                handler: () => {
                    void confirmDeletePlaylist(active);
                },
            },
            {
                text: "Cancel",
                role: "cancel",
                icon: closeOutline,
            },
        ],
    });
    await sheet.present();
}

async function confirmDeletePlaylist(target: Playlist) {
    const alert = await alertController.create({
        header: "Delete playlist?",
        message: `"${target.name}" will be deleted. The songs will stay in your library.`,
        buttons: [
            { text: "Cancel", role: "cancel" },
            {
                text: "Delete",
                role: "destructive",
                handler: () => {
                    void (async () => {
                        try {
                            await libraryStore.deletePlaylist(target.id);
                            await showToast(`"${target.name}" deleted.`, "success");
                            await router.replace("/library");
                        } catch (err) {
                            const msg =
                                err instanceof Error ? err.message : "Failed to delete playlist.";
                            await showToast(msg, "danger");
                        }
                    })();
                },
            },
        ],
    });
    await alert.present();
}

async function handlePlaylistUpdated(updated: Playlist) {
    isEditModalOpen.value = false;
    await showToast(`"${updated.name}" updated.`, "success");
}

watch(
    () => [route.name, route.params.id] as const,
    () => {
        isReordering.value = false;
    },
);

onIonViewWillEnter(() => {
    void loadData(allSongs.value.length > 0);
});
</script>

<style scoped>
.hero-section {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    padding: 20px 20px 14px;
}

.hero-art {
    width: 112px;
    height: 112px;
    border-radius: 16px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 48px;
    background: var(--ion-color-step-100, rgba(128, 128, 128, 0.16));
    color: var(--ion-color-primary);
    box-shadow: 0 12px 28px rgba(0, 0, 0, 0.22);
}

.hero-art.liked {
    background: linear-gradient(135deg, #6366f1, #ec4899);
    color: #fff;
}

.hero-title {
    margin: 14px 0 0;
    font-size: 22px;
    font-weight: 700;
}

.hero-desc {
    margin: 6px 0 0;
    font-size: 13px;
    color: var(--ion-color-medium);
    max-width: 340px;
}

.hero-meta {
    margin: 6px 0 0;
    font-size: 12px;
    color: var(--ion-color-medium);
}

.hero-actions {
    display: flex;
    gap: 10px;
    margin-top: 14px;
}

.missing-banner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin: 0 16px 8px;
    padding: 6px 12px;
    border-radius: 10px;
    background: var(--ion-color-step-100, rgba(128, 128, 128, 0.14));
    font-size: 12px;
    color: var(--ion-color-medium);
}

.reorder-thumb {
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

.reorder-actions {
    display: flex;
    align-items: center;
}

.state-box {
    min-height: 200px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 24px;
    text-align: center;
    color: var(--ion-color-medium);
}

.has-player {
    --padding-bottom: 140px;
}
</style>