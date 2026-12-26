<template>
    <ion-modal :is-open="isOpen" @didDismiss="emit('close')">
        <ion-header>
            <ion-toolbar>
                <ion-title>{{ isEditing ? "Edit Playlist" : "New Playlist" }}</ion-title>
                <ion-buttons slot="end">
                    <ion-button :disabled="isSaving" @click="emit('close')">
                        Cancel
                    </ion-button>
                </ion-buttons>
            </ion-toolbar>
        </ion-header>

        <ion-content class="ion-padding">
            <form @submit.prevent="handleSave">
                <ion-list>
                    <ion-item>
                        <ion-input v-model="name" label="Name *" label-placement="stacked"
                            placeholder="e.g., Late Night Drives" :maxlength="MAX_PLAYLIST_NAME_LENGTH"
                            :disabled="isSaving" />
                    </ion-item>

                    <ion-item>
                        <ion-textarea v-model="description" label="Description" label-placement="stacked"
                            placeholder="Optional description" :rows="3" :maxlength="MAX_PLAYLIST_DESCRIPTION_LENGTH"
                            :disabled="isSaving" />
                    </ion-item>
                </ion-list>

                <ion-text v-if="errorMessage" color="danger">
                    <p class="error-text">{{ errorMessage }}</p>
                </ion-text>

                <ion-button type="submit" expand="block" class="ion-margin-top" :disabled="isSaving || !name.trim()">
                    <ion-spinner v-if="isSaving" name="crescent" />
                    <span v-else>{{ isEditing ? "Save Changes" : "Create Playlist" }}</span>
                </ion-button>
            </form>
        </ion-content>
    </ion-modal>
</template>

<script setup lang="ts">
import { ref, computed, watch } from "vue";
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
    IonInput,
    IonTextarea,
    IonText,
    IonSpinner,
} from "@ionic/vue";
import { useLibraryStore } from "../stores/library";
import {
    MAX_PLAYLIST_DESCRIPTION_LENGTH,
    MAX_PLAYLIST_NAME_LENGTH,
} from "../services/library";
import type { Playlist } from "../types/library";

const props = defineProps<{
    isOpen: boolean;
    playlist?: Playlist | null;
}>();

const emit = defineEmits<{
    (e: "close"): void;
    (e: "saved", playlist: Playlist): void;
}>();

const libraryStore = useLibraryStore();

const name = ref("");
const description = ref("");
const isSaving = ref(false);
const errorMessage = ref("");

const isEditing = computed(() => Boolean(props.playlist));

watch(
    () => [props.isOpen, props.playlist] as const,
    ([open, playlist]) => {
        if (!open) return;
        name.value = playlist?.name ?? "";
        description.value = playlist?.description ?? "";
        errorMessage.value = "";
    },
    { immediate: true },
);

async function handleSave() {
    errorMessage.value = "";
    const cleanName = name.value.trim();

    if (!cleanName) {
        errorMessage.value = "Playlist name is required.";
        return;
    }

    isSaving.value = true;
    try {
        const saved = props.playlist
            ? await libraryStore.updatePlaylist(props.playlist.id, {
                name: cleanName,
                description: description.value,
            })
            : await libraryStore.createPlaylist({
                name: cleanName,
                description: description.value,
            });

        emit("saved", saved);
    } catch (err) {
        errorMessage.value =
            err instanceof Error ? err.message : "Failed to save playlist.";
    } finally {
        isSaving.value = false;
    }
}
</script>

<style scoped>
.error-text {
    font-size: 13px;
    margin: 12px 4px 0;
}
</style>