<template>
  <ion-page>
    <ion-header>
      <ion-toolbar>
        <ion-title>Musify</ion-title>
        <ion-buttons slot="end">
          <ion-button v-if="canInstall" @click="installApp">Install</ion-button>
          <ion-button router-link="/upload">Upload</ion-button>
          <ion-button v-if="authStore.isAuthenticated" @click="authStore.logout()">
            Logout
          </ion-button>
          <ion-button v-else router-link="/login">Login</ion-button>
        </ion-buttons>
      </ion-toolbar>
      <ion-toolbar>
        <ion-searchbar v-model="searchQuery" placeholder="Search song, artist, or album" />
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
        <ion-button fill="outline" size="small" @click="loadSongs()">
          Retry
        </ion-button>
      </div>

      <div v-else-if="songs.length === 0" class="state-box">
        <p>No songs have been uploaded yet.</p>
        <ion-button router-link="/upload" size="small">
          Upload First Song
        </ion-button>
      </div>

      <ion-list v-else-if="filteredSongs.length > 0">
        <SongItem v-for="song in filteredSongs" :key="song.id" :song="song"
          :is-active="player.currentSong?.id === song.id" :is-playing="player.isPlaying" @select="handleSelect"
          @manage="openSongActions" />
      </ion-list>

      <ion-item v-else lines="none">
        <ion-label class="ion-text-center">
          No matching songs found.
        </ion-label>
      </ion-item>

      <EditSongModal :is-open="editingSong !== null" :song="editingSong" @close="editingSong = null"
        @saved="handleSongSaved" />
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import {
  IonPage,
  IonHeader,
  IonToolbar,
  IonTitle,
  IonButtons,
  IonButton,
  IonContent,
  IonList,
  IonItem,
  IonLabel,
  IonSearchbar,
  IonSpinner,
  IonRefresher,
  IonRefresherContent,
  IonText,
  actionSheetController,
  alertController,
  toastController,
  onIonViewWillEnter,
  type ActionSheetButton
} from '@ionic/vue'
import {
  createOutline,
  trashOutline,
  closeOutline,
  playForwardOutline,
  addCircleOutline,
} from "ionicons/icons";
import { useAuthStore } from '../stores/auth'
import { usePlayerStore } from '../stores/player'
import { usePwaInstall } from '../composables/usePwaInstall'
import { deleteSong, fetchSongs } from '../services/songs'
import type { Song } from '../types/song'
import SongItem from '../components/SongItem.vue'
import EditSongModal from '../components/EditSongModal.vue'

const { canInstall, installApp } = usePwaInstall()
const authStore = useAuthStore()
const player = usePlayerStore()

const songs = ref<Song[]>([])
const searchQuery = ref('')
const isLoading = ref(false)
const loadError = ref('')
const editingSong = ref<Song | null>(null)

const filteredSongs = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  if (!q) return songs.value

  return songs.value.filter(
    (song) =>
      song.title.toLowerCase().includes(q) ||
      song.artist.toLowerCase().includes(q) ||
      song.album.toLowerCase().includes(q)
  )
})

function canManageSong(song: Song): boolean {
  return Boolean(
    authStore.isAuthenticated &&
    authStore.user?.uid &&
    song.ownerId === authStore.user.uid
  )
}

async function showToast(message: string, color: 'success' | 'danger' | 'medium') {
  const toast = await toastController.create({
    message,
    duration: 2400,
    color,
  })
  await toast.present()
}

async function loadSongs(silent = false) {
  if (!silent) {
    isLoading.value = true
  }
  loadError.value = ''

  try {
    songs.value = await fetchSongs()
  } catch (err) {
    loadError.value =
      err instanceof Error ? err.message : 'Failed to load songs.'
  } finally {
    isLoading.value = false
  }
}

async function handleRefresh(event: CustomEvent) {
  await loadSongs(true)
  const target = event.target as { complete?: () => Promise<void> } | null
  await target?.complete?.()
}

function handleSelect(song: Song) {
  player.playSong(song, filteredSongs.value)
}

async function openSongActions(song: Song) {
  const buttons: ActionSheetButton[] = [
    {
      text: 'Play next',
      icon: playForwardOutline,
      handler: () => {
        const result = player.playNext(song)
        if (result === 'current') {
          void showToast('This song is already playing.', 'medium')
        } else if (result === 'playing') {
          void showToast(`Playing "${song.title}".`, 'success')
        } else {
          void showToast(`"${song.title}" will play next.`, 'success')
        }
      },
    },
    {
      text: 'Add to queue',
      icon: addCircleOutline,
      handler: () => {
        const result = player.addToQueue(song)
        if (result === 'exists') {
          void showToast('This song is already in the queue.', 'medium')
        } else if (result === 'playing') {
          void showToast(`Playing "${song.title}".`, 'success')
        } else {
          void showToast(`Added "${song.title}" to queue.`, 'success')
        }
      },
    },
  ]

  if (canManageSong(song)) {
    buttons.push(
      {
        text: 'Edit details',
        icon: createOutline,
        handler: () => {
          editingSong.value = song
        },
      },
      {
        text: 'Delete song',
        role: 'destructive',
        icon: trashOutline,
        handler: () => {
          void confirmDelete(song)
        },
      }
    )
  }

  buttons.push({
    text: 'Cancel',
    role: 'cancel',
    icon: closeOutline,
  })

  const sheet = await actionSheetController.create({
    header: song.title,
    buttons,
  })
  await sheet.present()
}

async function confirmDelete(song: Song) {
  const alert = await alertController.create({
    header: 'Delete song?',
    message: `"${song.title}" will be removed from your Musify library.`,
    buttons: [
      { text: 'Cancel', role: 'cancel' },
      {
        text: 'Delete',
        role: 'destructive',
        handler: () => {
          void performDelete(song)
        },
      },
    ],
  })
  await alert.present()
}

async function performDelete(song: Song) {
  try {
    await deleteSong(song.id)
    songs.value = songs.value.filter((item) => item.id !== song.id)
    await player.removeSongFromQueue(song.id)
    await showToast(`"${song.title}" deleted.`, 'success')
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : 'Failed to delete song.'
    await showToast(msg, 'danger')
  }
}

async function handleSongSaved(updated: Song) {
  const idx = songs.value.findIndex((item) => item.id === updated.id)
  if (idx !== -1) {
    songs.value[idx] = updated
  }
  player.updateSongInQueue(updated)
  editingSong.value = null
  await showToast(`"${updated.title}" updated.`, 'success')
}

onIonViewWillEnter(() => {
  void loadSongs(songs.value.length > 0)
})
</script>

<style scoped>
.state-box {
  min-height: 220px;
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