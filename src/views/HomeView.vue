<template>
  <ion-page>
    <ion-header>
      <ion-toolbar>
        <ion-title>Musify</ion-title>
        <ion-buttons slot="end">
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
        <p>Abhi koi song upload nahi hua hai.</p>
        <ion-button router-link="/upload" size="small">
          Upload First Song
        </ion-button>
      </div>

      <ion-list v-else-if="filteredSongs.length > 0">
        <SongItem v-for="song in filteredSongs" :key="song.id" :song="song"
          :is-active="player.currentSong?.id === song.id" :is-playing="player.isPlaying" @select="handleSelect" />
      </ion-list>

      <ion-item v-else lines="none">
        <ion-label class="ion-text-center">
          Koi song match nahi hua.
        </ion-label>
      </ion-item>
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
  onIonViewWillEnter,
} from '@ionic/vue'
import { useAuthStore } from '../stores/auth'
import { usePlayerStore } from '../stores/player'
import { fetchSongs } from '../services/songs'
import type { Song } from '../types/song'
import SongItem from '../components/SongItem.vue'

const authStore = useAuthStore()
const player = usePlayerStore()

const songs = ref<Song[]>([])
const searchQuery = ref('')
const isLoading = ref(false)
const loadError = ref('')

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

async function loadSongs(silent = false) {
  if (!silent) {
    isLoading.value = true
  }
  loadError.value = ''

  try {
    songs.value = await fetchSongs()
  } catch (err) {
    loadError.value =
      err instanceof Error ? err.message : 'Songs load nahi ho paye.'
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