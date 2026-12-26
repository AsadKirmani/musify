<template>
    <ion-modal :is-open="isOpen" @didDismiss="emit('close')">
        <ion-header>
            <ion-toolbar>
                <ion-title>Add to Playlist</ion-title>
                <ion-buttons slot="end">
                    <ion-button @click="emit('close')">Done</ion-button>
                </ion-buttons>
            </ion-toolbar>
        </ion-header>

        <ion-content>
            <ion-item button :detail="false" lines="full" @click="isCreateOpen = true">
                <ion-icon slot="start" :icon="addOutline" color="primary" />
                <ion-label color="primary">
                    <h3>Create New Playlist</h3>
                </ion-label>
            </ion-item>

            <div v-if="libraryStore.isLoading && libraryStore.playlists.length === 0" class="state-box">
                <ion-spinner name="crescent" />
            </div>

            <ion-list v-else-if="libraryStore.playlists.length > 0">
                <ion-item v-for="playlist in libraryStore.playlists" :key="playlist.id" button :detail="false"
                    :disabled="busyPlaylistId === playlist.id" @click="toggleMembership(playlist)">
                    <ion-icon slot="start" :icon="musicalNotes" color="medium" />
                    <ion-label>
                        <h3>{{ playlist.name }}</h3>
                        <p>
                            {{ playlist.songIds.length }}
                            {{ playlist.songIds.length === 1 ? "song" : "songs" }}
                        </p>
                    </ion-label>

                    <ion-spinner v-if="busyPlaylistId === playlist.id" slot="end" name="crescent" />
                    <ion-icon v-else slot="end" :icon="hasSong(playlist) ? checkmarkCircle : ellipseOutline"
                        :color="hasSong(playlist) ? 'primary' : 'medium'" />
                </ion-item>
            </ion-list>

            <div v-else class="state-box">
                <p>You don't have any playlists yet. Create one above to save this song.</p>
            </div>
        </ion-content>
    </ion-modal>

    <PlaylistFormModal :is-open="isCreateOpen" @close="isCreateOpen = false" @saved="handlePlaylistCreated" />
</template>

<script setup lang="ts">
import { ref } from "vue";
import {
    IonModal,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonButton,
    IonContent,
    IonList,
    IonItem,
    IonLabel,
    IonIcon,
    IonSpinner,
    toastController,
} from "@ionic/vue";
import {
    addOutline,
    musicalNotes,
    checkmarkCircle,
    ellipseOutline,
} from "ionicons/icons";
import { useLibraryStore } from "../stores/library";
import type { Song } from "../types/song";
import type { Playlist } from "../types/library";
import PlaylistFormModal from "./PlaylistFormModal.vue";

const props = defineProps<{
    isOpen: boolean;
    song: Song | null;
}>();

const emit = defineEmits<{
    (e: "close"): void;
}>();

const libraryStore = useLibraryStore();
const busyPlaylistId = ref<string | null>(null);
const isCreateOpen = ref(false);

function hasSong(playlist: Playlist): boolean {
    return Boolean(props.song && playlist.songIds.includes(props.song.id));
}

async function showToast(message: string, color: "success" | "danger") {
    const toast = await toastController.create({
        message,
        duration: 2000,
        color,
    });
    await toast.present();
}

async function toggleMembership(playlist: Playlist) {
    if (!props.song) return;
    busyPlaylistId.value = playlist.id;

    try {
        if (hasSong(playlist)) {
            await libraryStore.removeSongFromPlaylist(playlist.id, props.song.id);
            await showToast(`Removed from "${playlist.name}".`, "success");
        } else {
            await libraryStore.addSongToPlaylist(playlist.id, props.song.id);
            await showToast(`Added to "${playlist.name}".`, "success");
        }
    } catch (err) {
        const msg =
            err instanceof Error ? err.message : "Failed to update playlist.";
        await showToast(msg, "danger");
    } finally {
        busyPlaylistId.value = null;
    }
}

async function handlePlaylistCreated(created: Playlist) {
    isCreateOpen.value = false;
    if (!props.song) return;

    busyPlaylistId.value = created.id;
    try {
        await libraryStore.addSongToPlaylist(created.id, props.song.id);
        await showToast(`Added to "${created.name}".`, "success");
    } catch (err) {
        const msg =
            err instanceof Error ? err.message : "Playlist created, but failed to add song.";
        await showToast(msg, "danger");
    } finally {
        busyPlaylistId.value = null;
    }
}
</script>

<style scoped>
.state-box {
    padding: 36px 24px;
    text-align: center;
    color: var(--ion-color-medium);
    font-size: 14px;
}
</style>