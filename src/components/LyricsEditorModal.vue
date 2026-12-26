<template>
    <ion-modal :is-open="isOpen" @didDismiss="emit('close')">
        <ion-header>
            <ion-toolbar>
                <ion-title>Edit Lyrics</ion-title>
                <ion-buttons slot="end">
                    <ion-button :disabled="isSaving" @click="emit('close')">
                        Cancel
                    </ion-button>
                </ion-buttons>
            </ion-toolbar>
        </ion-header>

        <ion-content class="ion-padding">
            <input ref="fileInputRef" type="file" accept=".lrc,.txt,text/plain" class="hidden-input"
                @change="onFileSelected" />

            <div class="top-row">
                <ion-button size="small" fill="outline" :disabled="isSaving" @click="fileInputRef?.click()">
                    <ion-icon slot="start" :icon="cloudUploadOutline" />
                    Upload .lrc / .txt
                </ion-button>

                <ion-badge v-if="draftText.trim()" :color="detectionColor">
                    {{ detectionLabel }}
                </ion-badge>
            </div>

            <p class="helper-text">
                Paste timestamped LRC lines like <code>[00:12.50]Your lyric line</code>
                for synced scrolling, or plain text for unsynced lyrics.
            </p>

            <div class="editor-box">
                <ion-textarea v-model="draftText" class="lyrics-textarea"
                    placeholder="[00:10.00]First line&#10;[00:15.25]Second line" :rows="14" :auto-grow="false"
                    :disabled="isSaving" />
            </div>

            <ion-text v-if="errorMessage" color="danger">
                <p class="error-text">{{ errorMessage }}</p>
            </ion-text>

            <div class="actions-row">
                <ion-button expand="block" :disabled="isSaving || !draftText.trim()" @click="handleSave">
                    <ion-spinner v-if="isSaving" name="crescent" />
                    <template v-else>
                        <ion-icon slot="start" :icon="saveOutline" />
                        Save Lyrics
                    </template>
                </ion-button>

                <ion-button v-if="existingLyrics" expand="block" fill="clear" color="danger" :disabled="isSaving"
                    @click="confirmDelete">
                    <ion-icon slot="start" :icon="trashOutline" />
                    Remove Saved Lyrics
                </ion-button>
            </div>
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
    IonTextarea,
    IonText,
    IonSpinner,
    IonBadge,
    IonIcon,
    alertController,
} from "@ionic/vue";
import {
    cloudUploadOutline,
    trashOutline,
    saveOutline,
} from "ionicons/icons";
import type { Song } from "../types/song";
import type { SongLyrics } from "../types/lyrics";
import {
    MAX_LYRICS_CHARS,
    deleteSongLyrics,
    saveSongLyrics,
} from "../services/lyrics";
import { looksLikeLrc, parseLrc } from "../utils/lrc";

const props = defineProps<{
    isOpen: boolean;
    song: Song;
    existingLyrics: SongLyrics | null;
    initialText?: string;
}>();

const emit = defineEmits<{
    (e: "close"): void;
    (e: "saved", lyrics: SongLyrics): void;
    (e: "deleted", songId: string): void;
}>();

const fileInputRef = ref<HTMLInputElement | null>(null);
const draftText = ref("");
const draftOffsetMs = ref(0);
const isSaving = ref(false);
const errorMessage = ref("");

const parsedPreview = computed(() => parseLrc(draftText.value));

const detectionLabel = computed(() => {
    if (parsedPreview.value.lines.length > 0) {
        return `${parsedPreview.value.lines.length} synced lines`;
    }
    return "Plain text (unsynced)";
});

const detectionColor = computed(() =>
    parsedPreview.value.lines.length > 0 ? "success" : "medium",
);

watch(
    () => [props.isOpen, props.song.id, props.initialText, props.existingLyrics] as const,
    ([open]) => {
        if (!open) return;
        const fallbackText =
            props.existingLyrics?.syncedLyrics ||
            props.existingLyrics?.plainLyrics ||
            "";
        draftText.value = props.initialText ?? fallbackText;
        draftOffsetMs.value = props.existingLyrics?.offsetMs ?? 0;
        errorMessage.value = "";
    },
    { immediate: true },
);

async function onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    errorMessage.value = "";

    if (file.size > MAX_LYRICS_CHARS * 2) {
        errorMessage.value = "Lyrics file is too large (max ~200 KB).";
        input.value = "";
        return;
    }

    try {
        const content = await file.text();
        if (content.length > MAX_LYRICS_CHARS) {
            errorMessage.value = `Lyrics must be ${MAX_LYRICS_CHARS.toLocaleString()} characters or fewer.`;
            return;
        }
        draftText.value = content;
        const parsed = parseLrc(content);
        if (parsed.offsetMs !== 0) {
            draftOffsetMs.value = parsed.offsetMs;
        }
    } catch {
        errorMessage.value = "Could not read the selected file.";
    } finally {
        input.value = "";
    }
}

async function handleSave() {
    const trimmed = draftText.value.trim();
    errorMessage.value = "";

    if (!trimmed) {
        errorMessage.value = "Please enter or upload lyrics first.";
        return;
    }
    if (trimmed.length > MAX_LYRICS_CHARS) {
        errorMessage.value = `Lyrics must be ${MAX_LYRICS_CHARS.toLocaleString()} characters or fewer.`;
        return;
    }

    const hasSyncedTags = looksLikeLrc(trimmed) && parseLrc(trimmed).isSynced;
    const embeddedOffset = hasSyncedTags ? parseLrc(trimmed).offsetMs : 0;
    const offsetToSave =
        embeddedOffset !== 0 && draftOffsetMs.value === 0
            ? embeddedOffset
            : draftOffsetMs.value;

    isSaving.value = true;
    try {
        const saved = await saveSongLyrics({
            songId: props.song.id,
            ownerId: props.song.ownerId,
            syncedLyrics: hasSyncedTags ? trimmed : undefined,
            plainLyrics: hasSyncedTags ? undefined : trimmed,
            source: "manual",
            offsetMs: offsetToSave,
        });
        emit("saved", saved);
    } catch (err) {
        errorMessage.value =
            err instanceof Error ? err.message : "Failed to save lyrics.";
    } finally {
        isSaving.value = false;
    }
}

async function confirmDelete() {
    const alert = await alertController.create({
        header: "Remove lyrics?",
        message: `Saved lyrics for "${props.song.title}" will be deleted.`,
        buttons: [
            { text: "Cancel", role: "cancel" },
            {
                text: "Remove",
                role: "destructive",
                handler: () => {
                    void performDelete();
                },
            },
        ],
    });
    await alert.present();
}

async function performDelete() {
    isSaving.value = true;
    errorMessage.value = "";
    try {
        await deleteSongLyrics(props.song.id);
        emit("deleted", props.song.id);
    } catch (err) {
        errorMessage.value =
            err instanceof Error ? err.message : "Failed to remove lyrics.";
    } finally {
        isSaving.value = false;
    }
}
</script>

<style scoped>
.hidden-input {
    display: none;
}

.top-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: wrap;
}

.helper-text {
    margin: 10px 0 12px;
    font-size: 13px;
    line-height: 1.45;
    color: var(--ion-color-medium);
}

.editor-box {
    border: 1px solid var(--ion-border-color, rgba(128, 128, 128, 0.3));
    border-radius: 12px;
    padding: 4px 12px;
    background: var(--ion-color-step-50, rgba(128, 128, 128, 0.06));
}

.lyrics-textarea {
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 13px;
    line-height: 1.5;
}

.error-text {
    margin: 10px 2px 0;
    font-size: 13px;
}

.actions-row {
    margin-top: 16px;
    display: flex;
    flex-direction: column;
    gap: 6px;
}
</style>