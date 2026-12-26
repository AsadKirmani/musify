<template>
    <ion-modal :is-open="isOpen" @didDismiss="emit('close')">
        <ion-header>
            <ion-toolbar>
                <ion-title>Edit Song</ion-title>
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
                        <ion-input v-model="title" label="Title *" label-placement="stacked" placeholder="Song title"
                            :maxlength="150" :disabled="isSaving" />
                    </ion-item>

                    <ion-item>
                        <ion-input v-model="artist" label="Artist" label-placement="stacked"
                            placeholder="Unknown Artist" :maxlength="150" :disabled="isSaving" />
                    </ion-item>

                    <ion-item>
                        <ion-input v-model="album" label="Album" label-placement="stacked" placeholder="Album or Single"
                            :maxlength="150" :disabled="isSaving" />
                    </ion-item>

                    <ion-item>
                        <ion-input v-model="year" label="Year" label-placement="stacked" placeholder="2026"
                            :maxlength="10" :disabled="isSaving" />
                    </ion-item>

                    <ion-item>
                        <ion-input v-model="trackInput" type="number" label="Track No." label-placement="stacked"
                            placeholder="1" min="0" max="9999" :disabled="isSaving" />
                    </ion-item>
                </ion-list>

                <ion-text v-if="errorMessage" color="danger">
                    <p class="error-text">{{ errorMessage }}</p>
                </ion-text>

                <ion-button type="submit" expand="block" class="ion-margin-top" :disabled="isSaving || !title.trim()">
                    <ion-spinner v-if="isSaving" name="crescent" />
                    <span v-else>Save Changes</span>
                </ion-button>
            </form>
        </ion-content>
    </ion-modal>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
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
    IonText,
    IonSpinner,
} from '@ionic/vue'
import { updateSong } from '../services/songs'
import type { Song } from '../types/song'

const props = defineProps<{
    isOpen: boolean
    song: Song | null
}>()

const emit = defineEmits<{
    (e: 'close'): void
    (e: 'saved', song: Song): void
}>()

const title = ref('')
const artist = ref('')
const album = ref('')
const year = ref('')
const trackInput = ref('')
const isSaving = ref(false)
const errorMessage = ref('')

watch(
    () => [props.isOpen, props.song] as const,
    ([open, song]) => {
        if (!open || !song) return
        title.value = song.title
        artist.value = song.artist
        album.value = song.album
        year.value = song.year ?? ''
        trackInput.value =
            song.trackNumber !== undefined ? String(song.trackNumber) : ''
        errorMessage.value = ''
    },
    { immediate: true }
)

async function handleSave() {
    if (!props.song) return
    errorMessage.value = ''

    const cleanTitle = title.value.trim()
    const cleanArtist = artist.value.trim() || 'Unknown Artist'
    const cleanAlbum = album.value.trim()
    const cleanYear = year.value.trim().slice(0, 10)

    if (!cleanTitle) {
        errorMessage.value = 'Song title required hai.'
        return
    }

    let parsedTrack: number | undefined
    const trimmedTrack = String(trackInput.value ?? '').trim()
    if (trimmedTrack !== '') {
        const num = Number(trimmedTrack)
        if (!Number.isInteger(num) || num < 0 || num > 9999) {
            errorMessage.value = 'Track number 0 se 9999 ke beech integer hona chahiye.'
            return
        }
        parsedTrack = num
    }

    isSaving.value = true
    try {
        await updateSong(props.song.id, {
            title: cleanTitle,
            artist: cleanArtist,
            album: cleanAlbum,
            year: cleanYear,
            trackNumber: parsedTrack,
        })

        const updatedSong: Song = {
            id: props.song.id,
            title: cleanTitle,
            artist: cleanArtist,
            album: cleanAlbum,
            durationSeconds: props.song.durationSeconds,
            audioUrl: props.song.audioUrl,
            audioPublicId: props.song.audioPublicId,
            ownerId: props.song.ownerId,
            createdAt: props.song.createdAt,
        }
        if (cleanYear) updatedSong.year = cleanYear
        if (parsedTrack !== undefined) updatedSong.trackNumber = parsedTrack
        if (props.song.coverUrl) updatedSong.coverUrl = props.song.coverUrl
        if (props.song.coverPublicId) {
            updatedSong.coverPublicId = props.song.coverPublicId
        }

        emit('saved', updatedSong)
    } catch (err) {
        errorMessage.value =
            err instanceof Error ? err.message : 'Song update nahi ho paya.'
    } finally {
        isSaving.value = false
    }
}
</script>

<style scoped>
.error-text {
    font-size: 13px;
    margin: 12px 4px 0;
}
</style>