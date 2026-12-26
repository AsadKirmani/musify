<template>
    <ion-page>
        <ion-header>
            <ion-toolbar>
                <ion-buttons slot="start">
                    <ion-back-button default-href="/" />
                </ion-buttons>
                <ion-title>Library</ion-title>
                <ion-buttons slot="end">
                    <ion-button aria-label="Create playlist" @click="openCreateModal">
                        <ion-icon slot="icon-only" :icon="addOutline" />
                    </ion-button>
                </ion-buttons>
            </ion-toolbar>
        </ion-header>

        <ion-content :class="{ 'has-player': !!player.currentSong }">
            <ion-refresher slot="fixed" @ionRefresh="handleRefresh">
                <ion-refresher-content />
            </ion-refresher>

            <ion-list>
                <ion-item button router-link="/liked" :detail="true">
                    <div slot="start" class="liked-badge" aria-hidden="true">
                        <ion-icon :icon="heart" />
                    </div>
                    <ion-label>
                        <h2>Liked Songs</h2>
                        <p>
                            {{ libraryStore.likedCount }}
                            {{ libraryStore.likedCount === 1 ? "song" : "songs" }}
                        </p>
                    </ion-label>
                </ion-item>
            </ion-list>

            <ion-list-header>
                <ion-label>Playlists ({{ libraryStore.playlists.length }})</ion-label>
                <ion-button fill="clear" size="small" @click="openCreateModal">
                    New
                </ion-button>
            </ion-list-header>

            <div v-if="libraryStore.isLoading && libraryStore.playlists.length === 0" class="state-box">
                <ion-spinner name="crescent" />
                <p>Loading library...</p>
            </div>

            <div v-else-if="libraryStore.errorMessage" class="state-box">
                <ion-text color="danger">
                    <p>{{ libraryStore.errorMessage }}</p>
                </ion-text>
                <ion-button fill="outline" size="small" @click="reloadLibrary">
                    Retry
                </ion-button>
            </div>

            <ion-list v-else-if="libraryStore.playlists.length > 0">
                <ion-item v-for="playlist in libraryStore.playlists" :key="playlist.id" button :detail="false"
                    :router-link="`/playlists/${playlist.id}`">
                    <div slot="start" class="playlist-badge" aria-hidden="true">
                        <ion-icon :icon="musicalNotesOutline" />
                    </div>
                    <ion-label>
                        <h2>{{ playlist.name }}</h2>
                        <p>
                            {{ playlist.songIds.length }}
                            {{ playlist.songIds.length === 1 ? "song" : "songs" }}
                            <span v-if="playlist.description"> • {{ playlist.description }}</span>
                        </p>
                    </ion-label>
                    <ion-button slot="end" fill="clear" size="small" color="medium" aria-label="Playlist options"
                        @click.stop.prevent="openPlaylistActions(playlist)">
                        <ion-icon slot="icon-only" :icon="ellipsisVertical" />
                    </ion-button>
                </ion-item>
            </ion-list>

            <div v-else class="state-box">
                <p>No playlists created yet.</p>
                <ion-button size="small" @click="openCreateModal">
                    Create First Playlist
                </ion-button>
            </div>

            <PlaylistFormModal :is-open="isFormOpen" :playlist="editingPlaylist" @close="closeFormModal"
                @saved="handlePlaylistSaved" />
        </ion-content>
    </ion-page>
</template>

<script setup lang="ts">
import { ref } from "vue";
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
    IonListHeader,
    IonItem,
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
} from "@ionic/vue";
import {
    heart,
    addOutline,
    musicalNotesOutline,
    ellipsisVertical,
    createOutline,
    trashOutline,
    closeOutline,
} from "ionicons/icons";
import { useAuthStore } from "../stores/auth";
import { useLibraryStore } from "../stores/library";
import { usePlayerStore } from "../stores/player";
import type { Playlist } from "../types/library";
import PlaylistFormModal from "../components/PlaylistFormModal.vue";

const authStore = useAuthStore();
const libraryStore = useLibraryStore();
const player = usePlayerStore();

const isFormOpen = ref(false);
const editingPlaylist = ref<Playlist | null>(null);

async function showToast(message: string, color: "success" | "danger") {
    const toast = await toastController.create({
        message,
        duration: 2200,
        color,
    });
    await toast.present();
}

function openCreateModal() {
    editingPlaylist.value = null;
    isFormOpen.value = true;
}

function closeFormModal() {
    isFormOpen.value = false;
    editingPlaylist.value = null;
}

async function handlePlaylistSaved(playlist: Playlist) {
    const wasEditing = Boolean(editingPlaylist.value);
    closeFormModal();
    await showToast(
        wasEditing ? `"${playlist.name}" updated.` : `"${playlist.name}" created.`,
        "success",
    );
}

async function reloadLibrary() {
    if (authStore.user?.uid) {
        await libraryStore.loadLibrary(authStore.user.uid, true);
    }
}

async function handleRefresh(event: CustomEvent) {
    await reloadLibrary();
    const target = event.target as { complete?: () => Promise<void> } | null;
    await target?.complete?.();
}

async function openPlaylistActions(playlist: Playlist) {
    const sheet = await actionSheetController.create({
        header: playlist.name,
        buttons: [
            {
                text: "Edit playlist",
                icon: createOutline,
                handler: () => {
                    editingPlaylist.value = playlist;
                    isFormOpen.value = true;
                },
            },
            {
                text: "Delete playlist",
                role: "destructive",
                icon: trashOutline,
                handler: () => {
                    void confirmDelete(playlist);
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

async function confirmDelete(playlist: Playlist) {
    const alert = await alertController.create({
        header: "Delete playlist?",
        message: `"${playlist.name}" will be deleted. The songs will stay in your library.`,
        buttons: [
            { text: "Cancel", role: "cancel" },
            {
                text: "Delete",
                role: "destructive",
                handler: () => {
                    void performDelete(playlist);
                },
            },
        ],
    });
    await alert.present();
}

async function performDelete(playlist: Playlist) {
    try {
        await libraryStore.deletePlaylist(playlist.id);
        await showToast(`"${playlist.name}" deleted.`, "success");
    } catch (err) {
        const msg =
            err instanceof Error ? err.message : "Failed to delete playlist.";
        await showToast(msg, "danger");
    }
}

onIonViewWillEnter(() => {
    if (authStore.user?.uid) {
        void libraryStore.loadLibrary(authStore.user.uid);
    }
});
</script>

<style scoped>
.liked-badge,
.playlist-badge {
    width: 44px;
    height: 44px;
    border-radius: 8px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 22px;
    flex-shrink: 0;
}

.liked-badge {
    background: linear-gradient(135deg, #6366f1, #ec4899);
    color: #fff;
}

.playlist-badge {
    background: var(--ion-color-step-100, rgba(128, 128, 128, 0.16));
    color: var(--ion-color-primary);
}

.state-box {
    min-height: 180px;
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