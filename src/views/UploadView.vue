<template>
    <ion-page>
        <ion-header>
            <ion-toolbar>
                <ion-buttons slot="start">
                    <ion-back-button default-href="/" />
                </ion-buttons>
                <ion-title>Upload Song</ion-title>
            </ion-toolbar>
        </ion-header>

        <ion-content class="ion-padding" :class="{ 'has-player': !!player.currentSong }">
            <input ref="audioInputRef" type="file" accept="audio/*" class="hidden-input" @change="onAudioSelected" />
            <input ref="coverInputRef" type="file" accept="image/*" class="hidden-input" @change="onCoverSelected" />

            <ion-button expand="block" fill="outline" :disabled="isUploading || isReadingMetadata"
                @click="audioInputRef?.click()">
                <ion-icon slot="start" :icon="cloudUpload" />
                {{ selectedAudio ? 'Change Audio File' : 'Select Audio File' }}
            </ion-button>

            <ion-item v-if="selectedAudio" lines="none" class="file-meta">
                <ion-label class="ion-text-wrap">
                    <h3>{{ selectedAudio.name }}</h3>
                    <p>
                        {{ formatFileSize(selectedAudio.size) }}
                        <span v-if="durationSeconds > 0">
                            • {{ formatTime(durationSeconds) }}
                        </span>
                    </p>
                </ion-label>
            </ion-item>

            <p v-if="isReadingMetadata" class="status-text">
                Reading song details...
            </p>

            <template v-if="selectedAudio && !isReadingMetadata">
                <div class="cover-row">
                    <ion-thumbnail class="cover-preview">
                        <img v-if="coverPreviewUrl" :src="coverPreviewUrl" alt="Cover art preview" />
                        <div v-else class="cover-fallback" aria-hidden="true">
                            <ion-icon :icon="musicalNotes" />
                        </div>
                    </ion-thumbnail>

                    <div class="cover-actions">
                        <ion-button size="small" fill="outline" :disabled="isUploading" @click="coverInputRef?.click()">
                            <ion-icon slot="start" :icon="imageOutline" />
                            {{ coverPreviewUrl ? 'Change Cover' : 'Add Cover' }}
                        </ion-button>

                        <ion-button v-if="coverPreviewUrl" size="small" fill="clear" color="medium"
                            :disabled="isUploading" @click="removeCover">
                            <ion-icon slot="start" :icon="closeCircle" />
                            Remove
                        </ion-button>
                    </div>
                </div>

                <ion-list class="form-list">
                    <ion-item>
                        <ion-input v-model="title" label="Title *" label-placement="stacked" placeholder="Song title"
                            :maxlength="150" :disabled="isUploading" />
                    </ion-item>

                    <ion-item>
                        <ion-input v-model="artist" label="Artist" label-placement="stacked"
                            placeholder="Unknown Artist" :maxlength="150" :disabled="isUploading" />
                    </ion-item>

                    <ion-item>
                        <ion-input v-model="album" label="Album" label-placement="stacked" placeholder="Album or Single"
                            :maxlength="150" :disabled="isUploading" />
                    </ion-item>

                    <ion-item>
                        <ion-input v-model="year" label="Year" label-placement="stacked" placeholder="2026"
                            :maxlength="10" :disabled="isUploading" />
                    </ion-item>

                    <ion-item>
                        <ion-input v-model="trackInput" type="number" label="Track No." label-placement="stacked"
                            placeholder="1" min="0" max="9999" :disabled="isUploading" />
                    </ion-item>
                </ion-list>

                <div v-if="isUploading" class="progress-block">
                    <ion-progress-bar :value="uploadProgress / 100" />
                    <p class="status-text">{{ uploadStatus }}</p>
                </div>

                <ion-text v-if="errorMessage" color="danger">
                    <p class="error-text">{{ errorMessage }}</p>
                </ion-text>

                <ion-button expand="block" class="ion-margin-top" :disabled="isUploading || !title.trim()"
                    @click="handleUpload">
                    {{ isUploading ? 'Uploading...' : 'Upload Song' }}
                </ion-button>
            </template>

            <ion-text v-else-if="errorMessage" color="danger">
                <p class="error-text">{{ errorMessage }}</p>
            </ion-text>
        </ion-content>
    </ion-page>
</template>

<script setup lang="ts">
import { ref, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import {
    IonPage,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonBackButton,
    IonContent,
    IonList,
    IonItem,
    IonInput,
    IonButton,
    IonIcon,
    IonThumbnail,
    IonLabel,
    IonText,
    IonProgressBar,
    toastController,
} from '@ionic/vue'
import {
    cloudUpload,
    imageOutline,
    musicalNotes,
    closeCircle,
} from 'ionicons/icons'
import { useAuthStore } from '../stores/auth'
import { usePlayerStore } from '../stores/player'
import {
    isSupportedAudioFile,
    readAudioMetadata,
} from '../services/metadata'
import {
    MAX_AUDIO_BYTES,
    MAX_COVER_BYTES,
    uploadSong,
} from '../services/songs'
import { formatTime } from '../utils/format'

const router = useRouter()
const authStore = useAuthStore()
const player = usePlayerStore()

const audioInputRef = ref<HTMLInputElement | null>(null)
const coverInputRef = ref<HTMLInputElement | null>(null)

const selectedAudio = ref<File | null>(null)
const coverFile = ref<Blob | File | null>(null)
const coverPreviewUrl = ref('')

const title = ref('')
const artist = ref('')
const album = ref('')
const year = ref('')
const trackInput = ref('')
const durationSeconds = ref(0)

const isReadingMetadata = ref(false)
const isUploading = ref(false)
const uploadProgress = ref(0)
const uploadStatus = ref('')
const errorMessage = ref('')

function formatFileSize(bytes: number): string {
    const mb = bytes / (1024 * 1024)
    return `${mb.toFixed(mb < 10 ? 1 : 0)} MB`
}

function setCoverPreview(blob: Blob | null) {
    if (coverPreviewUrl.value) {
        URL.revokeObjectURL(coverPreviewUrl.value)
        coverPreviewUrl.value = ''
    }
    coverFile.value = blob
    if (blob) {
        coverPreviewUrl.value = URL.createObjectURL(blob)
    }
}

function removeCover() {
    setCoverPreview(null)
    if (coverInputRef.value) {
        coverInputRef.value.value = ''
    }
}

function resetForm() {
    selectedAudio.value = null
    removeCover()
    title.value = ''
    artist.value = ''
    album.value = ''
    year.value = ''
    trackInput.value = ''
    durationSeconds.value = 0
    uploadProgress.value = 0
    uploadStatus.value = ''
    errorMessage.value = ''
    if (audioInputRef.value) {
        audioInputRef.value.value = ''
    }
}

async function onAudioSelected(event: Event) {
    const input = event.target as HTMLInputElement
    const file = input.files?.[0]
    if (!file) return

    errorMessage.value = ''

    if (!isSupportedAudioFile(file)) {
        errorMessage.value = 'Please select a valid audio file (MP3, M4A, WAV, OGG, etc.).'
        input.value = ''
        return
    }

    if (file.size > MAX_AUDIO_BYTES) {
        errorMessage.value = 'Audio file must be 20 MB or smaller.'
        input.value = ''
        return
    }

    selectedAudio.value = file
    isReadingMetadata.value = true

    try {
        const metadata = await readAudioMetadata(file)
        title.value = metadata.title
        artist.value = metadata.artist
        album.value = metadata.album
        year.value = metadata.year
        trackInput.value =
            metadata.trackNumber !== undefined ? String(metadata.trackNumber) : ''
        durationSeconds.value = metadata.durationSeconds
        setCoverPreview(metadata.coverBlob)
    } catch {
        errorMessage.value = 'Could not read audio metadata. Please fill in the fields manually.'
    } finally {
        isReadingMetadata.value = false
    }
}

function onCoverSelected(event: Event) {
    const input = event.target as HTMLInputElement
    const file = input.files?.[0]
    if (!file) return

    errorMessage.value = ''

    if (!file.type.startsWith('image/')) {
        errorMessage.value = 'Please select a valid image file for the cover.'
        input.value = ''
        return
    }

    if (file.size > MAX_COVER_BYTES) {
        errorMessage.value = 'Cover image must be 5 MB or smaller.'
        input.value = ''
        return
    }

    setCoverPreview(file)
}

async function handleUpload() {
    errorMessage.value = ''

    const uid = authStore.user?.uid
    if (!uid) {
        await router.replace({ name: 'login', query: { redirect: '/upload' } })
        return
    }

    if (!selectedAudio.value) {
        errorMessage.value = 'Please select an audio file first.'
        return
    }

    if (!title.value.trim()) {
        errorMessage.value = 'Song title is required.'
        return
    }

    let parsedTrack: number | undefined
    const trimmedTrack = String(trackInput.value ?? '').trim()
    if (trimmedTrack) {
        const num = Number(trimmedTrack)
        if (!Number.isInteger(num) || num < 0 || num > 9999) {
            errorMessage.value = 'Track number must be an integer between 0 and 9999.'
            return
        }
        parsedTrack = num
    }

    isUploading.value = true
    uploadProgress.value = 0
    uploadStatus.value = 'Starting upload...'

    try {
        await uploadSong(
            {
                audioFile: selectedAudio.value,
                coverFile: coverFile.value,
                title: title.value,
                artist: artist.value,
                album: album.value,
                year: year.value,
                trackNumber: parsedTrack,
                durationSeconds: durationSeconds.value,
                ownerId: uid,
            },
            (status, percent) => {
                uploadStatus.value = status
                uploadProgress.value = percent
            }
        )

        const toast = await toastController.create({
            message: `"${title.value.trim()}" uploaded!`,
            duration: 2500,
            color: 'success',
        })
        await toast.present()

        resetForm()
        await router.replace('/')
    } catch (err) {
        errorMessage.value =
            err instanceof Error ? err.message : 'Upload failed. Please try again.'
    } finally {
        isUploading.value = false
    }
}

onBeforeUnmount(() => {
    if (coverPreviewUrl.value) {
        URL.revokeObjectURL(coverPreviewUrl.value)
    }
})
</script>

<style scoped>
.hidden-input {
    display: none;
}

.file-meta {
    margin-top: 8px;
}

.cover-row {
    display: flex;
    align-items: center;
    gap: 14px;
    margin: 12px 0;
}

.cover-preview {
    width: 72px;
    height: 72px;
    flex-shrink: 0;
    --border-radius: 10px;
}

.cover-fallback {
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 10px;
    background: var(--ion-color-step-100, rgba(128, 128, 128, 0.16));
    color: var(--ion-color-medium);
    font-size: 28px;
}

.cover-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
}

.form-list {
    margin-top: 6px;
}

.progress-block {
    margin-top: 16px;
}

.status-text {
    font-size: 13px;
    color: var(--ion-color-medium);
    margin: 8px 0 0;
}

.error-text {
    font-size: 13px;
    margin: 12px 4px 0;
}

.has-player {
    --padding-bottom: 140px;
}
</style>