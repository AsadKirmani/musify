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
          <ion-button v-else router-link="/login">
            Login
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
      <ion-toolbar>
        <ion-searchbar v-model="searchQuery" placeholder="Search song, artist, or album" />
      </ion-toolbar>
    </ion-header>

    <ion-content :class="{ 'has-player': !!player.currentSong }">
      <ion-list v-if="filteredSongs.length > 0">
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
} from '@ionic/vue'
import { usePlayerStore } from '../stores/player'
import { mockSongs } from '../data/mockSongs'
import type { Song } from '../types/song'
import SongItem from '../components/SongItem.vue'
import { useAuthStore } from '../stores/auth'

const authStore = useAuthStore()

const player = usePlayerStore()
const searchQuery = ref('')

const filteredSongs = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  if (!q) return mockSongs

  return mockSongs.filter(
    (song) =>
      song.title.toLowerCase().includes(q) ||
      song.artist.toLowerCase().includes(q) ||
      song.album.toLowerCase().includes(q)
  )
})

function handleSelect(song: Song) {
  player.playSong(song, filteredSongs.value)
}
</script>

<style scoped>
.has-player {
  --padding-bottom: 140px;
}
</style>
