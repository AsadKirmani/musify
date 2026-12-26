<template>
    <ion-modal :is-open="isOpen" @didDismiss="emit('close')">
        <ion-header>
            <ion-toolbar>
                <ion-title>Up Next</ion-title>
                <ion-buttons slot="end">
                    <ion-button @click="emit('close')">Done</ion-button>
                </ion-buttons>
            </ion-toolbar>
        </ion-header>

        <ion-content>
            <template v-if="player.currentSong">
                <ion-list-header>
                    <ion-label>Now Playing</ion-label>
                </ion-list-header>

                <ion-list>
                    <ion-item lines="full">
                        <ion-thumbnail slot="start" class="queue-thumb">
                            <img v-if="hasValidCover(player.currentSong.coverUrl)" :src="player.currentSong.coverUrl"
                                :alt="player.currentSong.title" @error="markCoverFailed(player.currentSong.coverUrl)" />
                            <div v-else class="cover-fallback" aria-hidden="true">
                                <ion-icon :icon="musicalNotes" />
                            </div>
                        </ion-thumbnail>

                        <ion-label>
                            <h2 class="active-title">{{ player.currentSong.title }}</h2>
                            <p>{{ player.currentSong.artist }}</p>
                        </ion-label>

                        <ion-icon slot="end" :icon="volumeHigh" color="primary" aria-label="Currently playing" />
                    </ion-item>
                </ion-list>
            </template>

            <ion-list-header>
                <ion-label>Next in Queue ({{ upcomingItems.length }})</ion-label>
                <ion-button v-if="upcomingItems.length > 0" size="small" fill="clear" color="danger"
                    @click="player.clearUpcoming()">
                    Clear
                </ion-button>
            </ion-list-header>

            <ion-list v-if="upcomingItems.length > 0">
                <ion-item v-for="(item, pos) in upcomingItems" :key="item.song.id" button :detail="false"
                    @click="player.jumpToQueueIndex(item.index)">
                    <ion-thumbnail slot="start" class="queue-thumb">
                        <img v-if="hasValidCover(item.song.coverUrl)" :src="item.song.coverUrl" :alt="item.song.title"
                            @error="markCoverFailed(item.song.coverUrl)" />
                        <div v-else class="cover-fallback" aria-hidden="true">
                            <ion-icon :icon="musicalNotes" />
                        </div>
                    </ion-thumbnail>

                    <ion-label>
                        <h3>{{ item.song.title }}</h3>
                        <p>{{ item.song.artist }}</p>
                    </ion-label>

                    <div slot="end" class="row-actions" @click.stop>
                        <ion-button fill="clear" size="small" color="medium" :disabled="pos === 0" aria-label="Move up"
                            @click="player.moveQueueItem(item.index, item.index - 1)">
                            <ion-icon slot="icon-only" :icon="arrowUpOutline" />
                        </ion-button>

                        <ion-button fill="clear" size="small" color="medium"
                            :disabled="pos === upcomingItems.length - 1" aria-label="Move down"
                            @click="player.moveQueueItem(item.index, item.index + 1)">
                            <ion-icon slot="icon-only" :icon="arrowDownOutline" />
                        </ion-button>

                        <ion-button fill="clear" size="small" color="medium" aria-label="Remove from queue"
                            @click="player.removeSongFromQueue(item.song.id)">
                            <ion-icon slot="icon-only" :icon="closeOutline" />
                        </ion-button>
                    </div>
                </ion-item>
            </ion-list>

            <div v-else class="empty-queue">
                <p>No upcoming songs in queue.</p>
            </div>
        </ion-content>
    </ion-modal>
</template>

<script setup lang="ts">
import { ref, computed } from "vue";
import {
    IonModal,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonButton,
    IonContent,
    IonList,
    IonListHeader,
    IonItem,
    IonThumbnail,
    IonLabel,
    IonIcon,
} from "@ionic/vue";
import {
    musicalNotes,
    volumeHigh,
    arrowUpOutline,
    arrowDownOutline,
    closeOutline,
} from "ionicons/icons";
import { usePlayerStore } from "../stores/player";

defineProps<{
    isOpen: boolean;
}>();

const emit = defineEmits<{
    (e: "close"): void;
}>();

const player = usePlayerStore();
const failedCovers = ref<Record<string, boolean>>({});

const upcomingItems = computed(() =>
    player.queue
        .map((song, index) => ({ song, index }))
        .filter((item) => item.index > player.currentIndex),
);

function hasValidCover(url?: string): url is string {
    return Boolean(url && !failedCovers.value[url]);
}

function markCoverFailed(url?: string) {
    if (url) {
        failedCovers.value[url] = true;
    }
}
</script>

<style scoped>
.queue-thumb {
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

.active-title {
    color: var(--ion-color-primary);
    font-weight: 600;
}

.row-actions {
    display: flex;
    align-items: center;
    flex-shrink: 0;
}

.empty-queue {
    padding: 32px 24px;
    text-align: center;
    color: var(--ion-color-medium);
    font-size: 14px;
}
</style>